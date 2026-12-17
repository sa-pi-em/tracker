import postgres from 'npm:postgres@3.4.7';
import { buildPushPayload, type PushSubscription } from 'npm:@block65/webcrypto-web-push@2.0.0';
import './rules.js';

type Notice = { id:string; date:string; title:string; timing:string; when:string; body:string; due:number; until:number };
type Channel = { user_id:string; target:string; subscription:PushSubscription|null; email:string; events:unknown };
type Vapid = { publicKey:string; privateKey:string; subject:string };
const { reminders } = (globalThis as unknown as {
  FieldnoteCalendar:{reminders:(events:unknown,now:number)=>Notice[]}
}).FieldnoteCalendar;
const site = 'https://sa-pi-em.github.io/tracker/';
const env = (key:string) => Deno.env.get(key)?.trim() || '';
const sql = postgres(env('SUPABASE_DB_URL'),{prepare:false,max:2,idle_timeout:5,connect_timeout:8});
const cors = { 'Access-Control-Allow-Origin':new URL(site).origin, 'Access-Control-Allow-Headers':'authorization,apikey,content-type',
  'Access-Control-Allow-Methods':'POST,OPTIONS', 'Cache-Control':'no-store' };
const reply = (data:unknown,status=200) => Response.json(data,{status,headers:cors});
const mailReady = Boolean(env('BREVO_API_KEY') && env('BREVO_SENDER'));
const b64 = (data:ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(data))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const hash = async (value:string) => b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));

// A stable application key is generated once in the server runtime and encrypted in Vault.
async function vapid():Promise<Vapid> {
  const [saved] = await sql`select decrypted_secret from vault.decrypted_secrets where name='fieldnote_vapid'`;
  if (saved) return JSON.parse(saved.decrypted_secret);
  const pair = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const publicKey = b64(await crypto.subtle.exportKey('raw',pair.publicKey));
  const privateKey = (await crypto.subtle.exportKey('jwk',pair.privateKey)).d!;
  const keys = {subject:site,publicKey,privateKey};
  try {
    await sql`select vault.create_secret(${JSON.stringify(keys)},'fieldnote_vapid')`;
  } catch(error) {
    if (error instanceof postgres.PostgresError && error.code === '23505') return vapid();
    throw error;
  }
  return keys;
}

function validEndpoint(endpoint:unknown):endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 2000) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash &&
      ((u.hostname === 'fcm.googleapis.com' && /^\/(fcm|wp)\/.*send\//.test(u.pathname)) ||
       (u.hostname === 'updates.push.services.mozilla.com' && u.pathname.startsWith('/wpush/')) ||
       (u.hostname === 'web.push.apple.com' && u.pathname.length > 10) ||
       (/^([a-z0-9-]+\.)*notify\.windows\.com$/.test(u.hostname) && u.pathname.startsWith('/w/')));
  } catch { return false; }
}
async function validSubscription(sub:PushSubscription) {
  if (!validEndpoint(sub?.endpoint) || !/^[\w-]{22}$/.test(sub.keys?.auth) ||
      !/^[\w-]{87}$/.test(sub.keys?.p256dh)) return false;
  try {
    const raw = Uint8Array.from(atob(sub.keys.p256dh.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    await crypto.subtle.importKey('raw',raw,{name:'ECDH',namedCurve:'P-256'},false,[]);
    return true;
  } catch { return false; }
}

function heading(item:Notice) {
  return [item.when,item.title,item.timing].filter(Boolean).join(' · ');
}
async function send(channel:Channel,item:Notice,tag:string,keys:Vapid) {
  const options = {redirect:'error' as const,signal:AbortSignal.timeout(8000)};
  if (channel.target === 'email') {
    if (!mailReady || !channel.email) return 503;
    const res = await fetch('https://api.brevo.com/v3/smtp/email',{
      ...options, method:'POST',
      headers:{'api-key':env('BREVO_API_KEY'),'content-type':'application/json'},
      body:JSON.stringify({
        sender:{name:'Fieldnote Reminders',email:env('BREVO_SENDER')}, to:[{email:channel.email}],
        subject:heading(item),headers:{IdempotencyKey:tag},
        textContent:[heading(item),item.date + ' · India time', '',item.body,'',
          'Open your calendar',site+'#calendar/'+item.date,'',
          'You turned on Fieldnote email reminders. Manage or turn them off here',site+'#calendar/reminders'].join('\n')
      })
    });
    await res.body?.cancel();
    return res.status;
  }
  const sub = channel.subscription;
  if (!sub || !validEndpoint(sub.endpoint)) return 410;
  const ttl = Math.max(1,Math.min(14400,Math.floor((item.until-Date.now())/1000)));
  const payload = await buildPushPayload({
    data:{title:heading(item),body:item.body,date:item.date,until:item.until,tag},
    options:{ttl,topic:tag,urgency:'high'}
  },sub,keys);
  const res = await fetch(sub.endpoint,{...payload,...options});
  await res.body?.cancel();
  return res.status;
}

async function dispatch() {
  const now = Date.now(), keys = await vapid();
  const accounts = await sql<Channel[]>`
    select c.user_id,c.target,c.subscription,u.email,d.data->'calendarEvents' events
    from fieldnote.channels c join auth.users u on u.id=c.user_id
    left join public.study_data d on d.user_id=c.user_id
    where u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until < now())`;
  let sent = 0, failed = 0;
  // Conditional insert provides an atomic claim, even across simultaneous runs.
  // Expired claims can be retried up to three times. Never store an event title.
  const processChannel = async (channel:Channel) => {
    const {user_id:user,target} = channel;
    for (const item of reminders(channel.events,now)) {
      if (item.due > now || item.until <= Date.now() || Date.now()-now > 40000) continue;
      const fp = await hash(JSON.stringify([user,target,item.id]));
      const claimed = await sql`
        insert into fieldnote.receipts as r (user_id,fingerprint)
        select ${user},${fp} where exists (
          select from fieldnote.channels where user_id=${user} and target=${target})
          and (select count(*) from fieldnote.receipts where user_id=${user} and
            claimed_at > now()-interval '24 hours') < 100
        on conflict(user_id,fingerprint) do update set attempts=r.attempts+1,claimed_at=now()
        where not r.finished and r.attempts < 3 and r.claimed_at < now()-interval '4 minutes'
        returning attempts`;
      if (!claimed.length) continue;
      let status = 503;
      try { status = await send(channel,item,fp.slice(0,32),keys); } catch { /* Retry on next run. */ }
      if (target !== 'email' && (status === 404 || status === 410)) {
        await sql`delete from fieldnote.channels where user_id=${user} and target=${target}`;
        break;
      }
      if (status >= 200 && status < 300) sent++;
      else { failed++; console.warn('Reminder delivery failed',target === 'email' ? 'email' : 'push',status); }
      if (status < 500 && status !== 429 && status !== 408) {
        await sql`update fieldnote.receipts set finished=true where user_id=${user} and fingerprint=${fp}`;
      }
    }
  };
  for (let i=0;i<accounts.length;i+=5) await Promise.all(accounts.slice(i,i+5).map(processChannel));
  return reply({sent,failed});
}

export async function handle(req:Request) {
  if (req.method === 'OPTIONS') return new Response(null,{headers:cors});
  if (req.method !== 'POST') return reply({error:'POST required'},405);
  try {
    const job = req.headers.get('x-fieldnote-job');
    if (job) {
      if (!/^[0-9a-f-]{72}$/.test(job)) return reply({error:'Unauthorized'},403);
      const [verified] = await sql`select 1 from vault.decrypted_secrets where name='fieldnote_dispatch' and decrypted_secret=${job}`;
      return verified ? await dispatch() : reply({error:'Unauthorized'},403);
    }
    const authorization = req.headers.get('authorization');
    if (!authorization?.startsWith('Bearer ')) return reply({error:'Sign in required'},401);
    const apikey = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default || env('SUPABASE_ANON_KEY');
    const account = await fetch(env('SUPABASE_URL')+'/auth/v1/user',{
      headers:{authorization,apikey},signal:AbortSignal.timeout(6000)
    });
    if (!account.ok) return reply({error:'Sign in required'},401);
    const {id:userId,email_confirmed_at:verified} = await account.json();
    if (!userId || !verified) return reply({error:'Verify your email first'},403);
    if (Number(req.headers.get('content-length')) > 8192) return reply({error:'Request too large'},413);
    const input = await req.json().catch(()=>null);
    const endpoint = input?.subscription?.endpoint ?? input?.endpoint;
    const target = validEndpoint(endpoint) ? await hash(endpoint) : '';
    switch (input?.action) {
      case 'status': {
        const [row] = await sql`select
          exists(select from fieldnote.channels where user_id=${userId} and target='email') as email,
          exists(select from fieldnote.channels where user_id=${userId} and target=${target}) as push`;
        return reply({userId,...row,mailReady,publicKey:(await vapid()).publicKey});
      }
      case 'email':
        if (input.enabled === true && mailReady) {
          await sql`insert into fieldnote.channels(user_id,target) values(${userId},'email') on conflict do nothing`;
        } else if (input.enabled === false) {
          await sql`delete from fieldnote.channels where user_id=${userId} and target='email'`;
        } else return reply({error:'Email unavailable'},400);
        break;
      case 'subscribe': {
        if (!target || !(await validSubscription(input.subscription))) return reply({error:'Unsupported subscription'},400);
        const {auth,p256dh} = input.subscription.keys;
        // Bind serialized JSON as text so the driver won't encode it a second time.
        const data = JSON.stringify({endpoint,keys:{auth,p256dh},expirationTime:null});
        const registered = await sql`insert into fieldnote.channels as c (user_id,target,subscription)
          select ${userId},${target},${data}::text::jsonb where
          (select count(*) from fieldnote.channels where user_id=${userId} and target<>'email') < 10
          on conflict (target) where target<>'email' do update set subscription=excluded.subscription
          where c.user_id=excluded.user_id returning target`;
        if (!registered.length) return reply({error:'Device is unavailable'},409);
        break;
      }
      case 'unsubscribe':
        if (!target) return reply({error:'Device required'},400);
        await sql`delete from fieldnote.channels where user_id=${userId} and target=${target}`;
        break;
      default: return reply({error:'Unknown action'},400);
    }
    return reply({userId});
  } catch (err) {
    console.error('Reminders unavailable',err instanceof postgres.PostgresError ? err.code : 'runtime');
    return reply({error:'Temporarily unavailable'},503);
  }
}

Deno.serve(handle);
