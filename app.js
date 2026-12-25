(() => {
  'use strict';
  const STORE_KEY = 'fieldnote-engineering-prep-v1';
  const CLOUD_AUTH_KEY = 'fieldnote-supabase-session-v1';
  const RETIRED_FIELDS = ['sessions', 'dailyRatings', 'timer', 'examDates'];
  const { EXAMS, types: CALENDAR_EVENT_TYPES, dayKey, officialEvents, reminders } = window.FieldnoteCalendar;
  const examIds = Object.keys(EXAMS);
  for (const exam of Object.values(EXAMS)) {
    const at = time => Date.parse(exam.date+'T'+time+':00+05:30');
    for (const slot of exam.slots) slot.startsAt = at(slot.start);
    exam.endsAt = at(exam.slots[exam.slots.length-1].end);
  }
  const DEFAULT_WHEEL = [
    'Kirchhoff’s laws', 'Fourier transforms', 'MOSFET circuits', 'Control-system stability',
    'Digital modulation', 'Maxwell equations', 'Engineering aptitude', 'Past-paper revision'
  ];
  const content = document.getElementById('content');
  let state = loadState();
  const TOTAL_SYLLABUS_TOPICS = Object.values(window.SYLLABI).reduce((sum,course)=>sum+course.chapters.reduce((count,chapter)=>count+chapter.topics.length,0),0);
  const cloudConfig = window.SUPABASE_CONFIG || {};
  const cloudBase = String(cloudConfig.url || '').trim().replace(/\/+$/, '');
  const cloudKey = String(cloudConfig.publishableKey || '').trim();
  let cloudAuth = loadCloudAuth();
  let cloudUser = null;
  let cloudSyncTimer = null;
  let cloudSyncChain = Promise.resolve();
  let cloudSaveVersion = 0;
  let cloudSyncReadyUserId = '';
  let pendingCloudChoice = null;
  let confirmingCloudReplace = false;
  let authMode = 'signin';
  let activePage = 'overview';
  let activeCourse = 'gate';
  let calendarSelectedDate = dayKey();
  let calendarMonth = dateFromKey(calendarSelectedDate);
  let currentDay = calendarSelectedDate;
  let clockTimer;
  let syllabusFilter = 'All sections';
  let wheelRotation = 0;
  let spinLocked = false;
  let spinTimeout;
  let toastTimer;

  function loadState() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); }
    catch (_) { saved = {}; }
    // A local migration is not an edit. Preserve sync flags so a stale device
    // never wins over a newer account copy just because it needed cleanup.
    if (saved && needsCleanup(saved)) {
      saved=removeRetiredData(saved);
      try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); }
      catch (_) { document.getElementById('save-status-text').textContent='Storage is unavailable'; }
    }
    return {
      ...cloudSnapshot(saved || {}),
      cloudUserId: typeof saved?.cloudUserId === 'string' ? saved.cloudUserId : '',
      cloudDirty: saved?.cloudDirty === true
    };
  }
  function isValidDateKey(date) {
    return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&localKey(dateFromKey(date))===date;
  }
  function sanitizeCalendarEvents(source) {
    if(!Array.isArray(source))return [];
    const events=new Map();
    source.forEach((event,index)=>{
      if(!event||typeof event!=='object')return;
      const title=String(event.title||'').trim().replace(/\s+/g,' ').slice(0,80),date=String(event.date||'');
      if(!title||!isValidDateKey(date))return;
      const timeValue=String(event.time||''),time=/^\d{2}:\d{2}$/.test(timeValue)&&Number(timeValue.slice(0,2))<24&&Number(timeValue.slice(3,5))<60?timeValue:'';
      const id=typeof event.id==='string'&&event.id.trim()?event.id.trim().slice(0,120):`calendar-${date}-${Number(event.createdAt)||index}-${title}`;
      events.set(id,{id,title,date,time,type:CALENDAR_EVENT_TYPES.includes(event.type)?event.type:'Other',note:String(event.note||'').trim().slice(0,200),createdAt:Number.isFinite(Number(event.createdAt))?Number(event.createdAt):0});
    });
    return [...events.values()];
  }
  function loadCloudAuth() {
    try { return JSON.parse(localStorage.getItem(CLOUD_AUTH_KEY) || 'null'); }
    catch (_) { return null; }
  }
  function storeCloudAuth() {
    try {
      if (cloudAuth) localStorage.setItem(CLOUD_AUTH_KEY, JSON.stringify(cloudAuth));
      else localStorage.removeItem(CLOUD_AUTH_KEY);
    } catch (_) {}
  }
  function cloudConfigured() { return !!(cloudBase && cloudKey); }
  function cloudAutoSyncReady() { return !!cloudUser&&(state.cloudUserId===cloudUser.id||cloudSyncReadyUserId===cloudUser.id); }
  function setCloudStatus(text, mode='') {
    const label=document.getElementById('cloud-status-text');if(label)label.textContent=text;
    const trigger=document.getElementById('cloud-trigger');if(trigger)trigger.className=`cloud-trigger ${mode}`.trim();
    document.getElementById('profile').textContent=(cloudUser?.email?.charAt(0)||'S').toUpperCase();
    document.querySelector('#cloud-trigger use').setAttribute('href','#'+(mode==='connected'?'cloud-check':mode==='syncing'?'refresh-cw':'cloud'));
    const action=document.getElementById('cloud-trigger-action');if(action)action.textContent=cloudUser?'Account':'Connect';
  }
  function setCloudMessage(text, error=false) {
    const el=document.getElementById('cloud-message');if(!el)return;
    el.textContent=text;el.classList.toggle('error',!!error);
  }
  function updateCloudModal() {
    const choosingData=!!pendingCloudChoice;
    const switchingAccounts=choosingData&&pendingCloudChoice.switchingAccounts;
    const emptyTarget=switchingAccounts&&!pendingCloudChoice.remoteHasData;
    document.getElementById('cloud-setup-panel').hidden=cloudConfigured();
    document.getElementById('cloud-auth-panel').hidden=!cloudConfigured()||!!cloudUser||choosingData;
    document.getElementById('cloud-account-panel').hidden=!cloudUser||choosingData;
    document.getElementById('cloud-data-choice-panel').hidden=!choosingData||confirmingCloudReplace;
    document.getElementById('cloud-replace-confirm-panel').hidden=!choosingData||!confirmingCloudReplace;
    document.getElementById('cloud-dialog-title').textContent=choosingData?(switchingAccounts?'Switch tracker account?':'Choose which study data to keep.'):'Your progress, wherever you study.';
    document.querySelector('.cloud-intro').textContent=choosingData?(switchingAccounts?`This browser is linked to a different account. Choose how to use its saved copy with ${cloudUser?.email||'the account you just signed into'}.`:'Saved tracker data exists in this browser and in your account. Choose how to continue.'):'Sign in to sync this tracker across your devices. Your current browser data stays saved locally too.';
    if(choosingData){
      document.getElementById('cloud-choice-lead').textContent=emptyTarget?'This browser has saved data, but the account you signed into has no study data yet. Choose whether to start that account empty or copy this browser’s data into it.':switchingAccounts?'This browser’s tracker data belongs to a different account. Choose what to keep in the account you just signed into.':'Both copies contain saved tracker data. Choose how you want to continue.';
      document.getElementById('cloud-choice-note').textContent=emptyTarget?'The previous account’s cloud data stays unchanged. Download the browser copy below before starting this account empty if you may need it later.':switchingAccounts?'Merge or replace copies this browser’s data into the new account. The previous account’s cloud record stays unchanged. “Use account data” replaces this browser’s copy.':'Merge keeps completed checkmarks, wheel topics and calendar events from both copies. “Use account data” replaces this browser’s tracker copy.';
      document.getElementById('cloud-replace-note').textContent=emptyTarget?'This will copy this browser’s tracker data into the account you just signed into. That account has no saved study data yet; the previous account’s cloud record stays unchanged.':switchingAccounts?'This overwrites the account you just signed into with this browser’s copy. The previous account’s cloud data stays unchanged.':'This will overwrite the signed-in account’s tracker data with this browser’s copy, and cannot be undone in the tracker. Choose “Merge both” to keep data from both copies.';
      document.getElementById('cloud-choice-merge').hidden=emptyTarget;
      document.getElementById('cloud-choice-account').textContent=emptyTarget?'Start with empty account':'Use account data';
      document.getElementById('cloud-choice-replace').textContent=emptyTarget?'Copy browser data into account':'Replace account data with this browser';
      document.getElementById('cloud-replace-confirm-heading').textContent=emptyTarget?'Copy browser data?':'Replace the account copy?';
      document.getElementById('cloud-choice-confirm-replace').textContent=emptyTarget?'Confirm and copy':'Confirm replacement';
    }
    document.getElementById('export-account-choice').hidden=!choosingData||!pendingCloudChoice.remoteExists;
    if(cloudUser)document.getElementById('cloud-account-email').textContent=cloudUser.email||'Signed-in account';
    setCloudMessage('');
  }
  function openCloudModal() {
    updateCloudModal();document.getElementById('cloud-modal').hidden=false;
    const focus=document.querySelector('#cloud-data-choice-panel:not([hidden]) [data-cloud-choice]:not([hidden]), #cloud-replace-confirm-panel:not([hidden]) [data-cloud-choice]:not([hidden]), #cloud-auth-panel:not([hidden]) input[name="email"]')||document.getElementById('cloud-close');focus.focus();
  }
  function closeCloudModal() {
    const modal = document.getElementById('cloud-modal');
    modal.hidden = true;
    if (modal.hasAttribute('data-return-to-reminders')) {
      modal.removeAttribute('data-return-to-reminders');
      if (reminderUser()) openReminders();
    }
  }
  async function responseData(response) {
    const text=await response.text();let data=null;
    if(text){try{data=JSON.parse(text);}catch(_){data={message:text};}}
    if(!response.ok){const detail=data?.msg||data?.message||data?.error_description||data?.error||`Request failed (${response.status})`;throw new Error(detail);}
    return data;
  }
  async function authRequest(path, body) {
    const response=await fetch(`${cloudBase}/auth/v1${path}`,{
      method:'POST',headers:{apikey:cloudKey,'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(15000)
    });
    return responseData(response);
  }
  async function refreshCloudAuth() {
    if(!cloudAuth?.refresh_token)throw new Error('Your session expired. Please sign in again.');
    const refreshed=await authRequest('/token?grant_type=refresh_token',{refresh_token:cloudAuth.refresh_token});
    cloudAuth={...refreshed,expiresAt:Date.now()+Number(refreshed.expires_in||3600)*1000};storeCloudAuth();
    if(refreshed.user)cloudUser=refreshed.user;
    return cloudAuth.access_token;
  }
  async function validAccessToken() {
    if(!cloudAuth?.access_token)throw new Error('Sign in to sync your data.');
    if(!cloudAuth.expiresAt||cloudAuth.expiresAt<Date.now()+60000)await refreshCloudAuth();
    return cloudAuth.access_token;
  }
  async function cloudRequest(path, options={}, retry=true) {
    const token=await validAccessToken();
    const headers={apikey:cloudKey,Authorization:`Bearer ${token}`,...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})};
    const response=await fetch(`${cloudBase}${path}`,{signal:AbortSignal.timeout(15000),...options,headers});
    if(response.status===401&&retry){await refreshCloudAuth();return cloudRequest(path,options,false);}
    return responseData(response);
  }
  function isEmptyTopic(bits) {
    return Array.isArray(bits) && !bits.some(Boolean);
  }
  function needsCleanup(source) {
    return RETIRED_FIELDS.some(key=>Object.hasOwn(source,key)) ||
      Object.values(source.progress||{}).some(isEmptyTopic);
  }
  function compactProgress(progress) {
    if(!progress || typeof progress!=='object' || Array.isArray(progress))return {};
    return Object.fromEntries(Object.entries(progress).filter(([,bits])=>!isEmptyTopic(bits)));
  }
  function removeRetiredData(source) {
    const current={...source};
    for(const key of RETIRED_FIELDS)delete current[key];
    if(current.progress)current.progress=compactProgress(current.progress);
    return current;
  }
  function cloudSnapshot(source=state) {
    return {
      progress: compactProgress(source.progress),
      wheelTopics: Array.isArray(source.wheelTopics) ? source.wheelTopics.filter(topic=>typeof topic==='string') : DEFAULT_WHEEL.slice(),
      calendarEvents: sanitizeCalendarEvents(source.calendarEvents)
    };
  }
  function hasStudyData(source) {
    const hasCompletedLevels=Object.values(source.progress||{}).some(bits=>Array.isArray(bits)&&bits.some(Boolean));
    return hasCompletedLevels || !!source.calendarEvents?.length ||
      JSON.stringify(source.wheelTopics||DEFAULT_WHEEL)!==JSON.stringify(DEFAULT_WHEEL);
  }
  function hasLocalStudyData() { return hasStudyData(state); }
  function copyStudyData(source) { return JSON.parse(JSON.stringify(cloudSnapshot(source))); }
  function emptyStudyData() { return cloudSnapshot({}); }
  function requestCloudDataChoice(remote, switchingAccounts=false, remoteExists=true, cleanupVersion=null) {
    pendingCloudChoice={local:copyStudyData(state),remote:copyStudyData(remote),userId:cloudUser.id,switchingAccounts,remoteExists,remoteHasData:hasStudyData(remote),cleanupVersion};
    confirmingCloudReplace=false;setCloudStatus('Choose data','');updateCloudModal();document.getElementById('cloud-modal').hidden=false;
    document.querySelector(pendingCloudChoice.remoteHasData?'#cloud-data-choice-panel [data-cloud-choice="merge"]':'#cloud-data-choice-panel [data-cloud-choice="account"]')?.focus();return false;
  }
  function mergeStudyData(local, remote) {
    const progress={...(local.progress||{}),...(remote.progress||{})};
    for(const [key,remoteBits] of Object.entries(remote.progress||{})){
      if(Array.isArray(local.progress?.[key])&&Array.isArray(remoteBits)){
        progress[key]=[0,1,2].map(i=>!!local.progress[key][i]||!!remoteBits[i]);
      }
    }
    const wheelTopics=[...new Map([...local.wheelTopics,...remote.wheelTopics].map(topic=>[topic.toLowerCase(),topic])).values()];
    const calendarEvents=sanitizeCalendarEvents([...local.calendarEvents,...remote.calendarEvents]);
    return {progress,wheelTopics,calendarEvents};
  }
  function applyCloudSnapshot(snapshot, userId, dirty=false) {
    state = {...cloudSnapshot(snapshot), cloudUserId:userId, cloudDirty:dirty};
    persistState();
  }
  function persistState() {
    try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}
    catch(_){document.getElementById('save-status-text').textContent='Storage is unavailable';}
  }
  // Only update the account row that was read. A concurrent save must win.
  async function cleanCloudCopy(userId, data, updatedAt) {
    const filter=new URLSearchParams({user_id:'eq.'+userId,updated_at:'eq.'+updatedAt,select:'updated_at'});
    const result=await cloudRequest('/rest/v1/study_data?'+filter,{
      method:'PATCH', headers:{Prefer:'return=representation'},
      body:JSON.stringify({data:removeRetiredData(data),updated_at:new Date().toISOString()})
    });
    return result?.length===1;
  }
  function uploadCloudSnapshot(version=cloudSaveVersion) {
    const userId = cloudUser?.id;
    const upload = cloudSyncChain.then(() => writeCloudSnapshot(userId,version));
    cloudSyncChain = upload.catch(() => {});
    return upload;
  }
  async function writeCloudSnapshot(userId,version) {
    if (!userId || cloudUser?.id !== userId || !cloudConfigured() || version !== cloudSaveVersion) return;
    setCloudStatus('Syncing…','syncing');
    await cloudRequest(`/rest/v1/study_data?on_conflict=user_id`,{
      method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
      body:JSON.stringify({user_id:userId,data:cloudSnapshot(),updated_at:new Date().toISOString()})
    });
    if (version !== cloudSaveVersion || cloudUser?.id !== userId) return;
    state.cloudUserId = userId;
    state.cloudDirty = false;
    persistState();
    setCloudStatus('Cloud synced','connected');
  }
  function scheduleCloudSave() {
    if(!cloudUser||!cloudAutoSyncReady()||pendingCloudChoice)return;
    cloudSaveVersion++;const version=cloudSaveVersion;clearTimeout(cloudSyncTimer);setCloudStatus('Saving…','syncing');
    const userId = cloudUser.id;
    cloudSyncTimer=setTimeout(()=>{
      uploadCloudSnapshot(version).catch(error=>{
        if (cloudSaveVersion !== version || cloudUser?.id !== userId) return;
        setCloudStatus('Local copy saved','');
        setCloudMessage(error.message,true);
      });
    },800);
  }
  async function synchronizeCloud(retryCleanup=true) {
    if(!cloudUser||!cloudConfigured())return true;
    if(pendingCloudChoice)return false;
    clearTimeout(cloudSyncTimer);
    const userId=cloudUser.id;
    setCloudStatus('Syncing…','syncing');
    // Let a write already in progress finish before comparing the two copies.
    const pendingVersion = cloudSaveVersion;
    await cloudSyncChain;
    if (pendingVersion !== cloudSaveVersion || cloudUser?.id !== userId) return false;
    const syncVersion = ++cloudSaveVersion;
    const path=`/rest/v1/study_data?select=data,updated_at&user_id=eq.${encodeURIComponent(userId)}&limit=1`;
    const rows=await cloudRequest(path);
    if(syncVersion!==cloudSaveVersion || cloudUser?.id!==userId)return false;
    const switchingAccounts=!!state.cloudUserId&&state.cloudUserId!==cloudUser.id;
    cloudSyncReadyUserId=cloudUser.id;
    const remote=Array.isArray(rows)&&rows.length?rows[0].data:null;
    if(!remote){
      if(switchingAccounts&&hasLocalStudyData())return requestCloudDataChoice(emptyStudyData(),true,false);
      applyCloudSnapshot(state,cloudUser.id,true);
      await uploadCloudSnapshot(cloudSaveVersion);
      render();return true;
    }
    const cleanupVersion=needsCleanup(remote)?rows[0].updated_at:null;
    if(switchingAccounts&&hasLocalStudyData())return requestCloudDataChoice(remote,true,true,cleanupVersion);
    if(state.cloudUserId===cloudUser.id&&state.cloudDirty){
      applyCloudSnapshot(state,cloudUser.id,true);
      await uploadCloudSnapshot(cloudSaveVersion);
    }else if(hasLocalStudyData()&&state.cloudUserId!==cloudUser.id){
      if(hasStudyData(remote)){
        return requestCloudDataChoice(remote,false,true,cleanupVersion);
      }
      applyCloudSnapshot(state,cloudUser.id,true);
      await uploadCloudSnapshot(cloudSaveVersion);
    }else{
      if(cleanupVersion){
        const cleaned=await cleanCloudCopy(userId,remote,cleanupVersion);
        if(syncVersion!==cloudSaveVersion || cloudUser?.id!==userId)return false;
        if(!cleaned){
          if(retryCleanup)return synchronizeCloud(false);
          throw new Error('The account changed during sync. Sync again to load the latest copy.');
        }
      }
      const snapshot = cloudSnapshot(remote);
      const changed = JSON.stringify(cloudSnapshot()) !== JSON.stringify(snapshot);
      if (changed || state.cloudUserId !== userId || state.cloudDirty) {
        state = {...snapshot,cloudUserId:userId,cloudDirty:false};
        persistState();
      }
      setCloudStatus('Cloud synced','connected');
      if (!changed) return true;
    }
    render();
    return true;
  }
  async function resolveCloudChoice(choice) {
    if(!pendingCloudChoice||!cloudUser||pendingCloudChoice.userId!==cloudUser.id)return;
    if(choice==='replace'){
      confirmingCloudReplace=true;updateCloudModal();document.querySelector('#cloud-replace-confirm-panel [data-cloud-choice="confirm-replace"]')?.focus();return;
    }
    if(choice==='cancel-replace'){
      confirmingCloudReplace=false;updateCloudModal();document.querySelector('#cloud-data-choice-panel [data-cloud-choice="replace"]')?.focus();return;
    }
    if(choice==='cancel-switch'){
      pendingCloudChoice=null;confirmingCloudReplace=false;await signOutCloud();closeCloudModal();toast('Switch cancelled. This browser copy is unchanged.');return;
    }
    const pending=pendingCloudChoice;
    try{
      if(choice==='account'){
        if(pending.cleanupVersion){
          const cleaned=await cleanCloudCopy(pending.userId,pending.remote,pending.cleanupVersion);
          if(pendingCloudChoice!==pending || cloudUser?.id!==pending.userId)return;
          if(!cleaned){
            pendingCloudChoice=null;
            await synchronizeCloud();
            if(!pendingCloudChoice)closeCloudModal();
            return;
          }
        }
        applyCloudSnapshot(pending.remote,cloudUser.id,false);
        setCloudStatus(pending.remoteExists?'Cloud synced':'Cloud connected','connected');
        render();
      }else if(choice==='merge'){
        applyCloudSnapshot(mergeStudyData(pending.local,pending.remote),cloudUser.id,true);await uploadCloudSnapshot(cloudSaveVersion);render();
      }else if(choice==='confirm-replace'){
        applyCloudSnapshot(pending.local,cloudUser.id,true);await uploadCloudSnapshot(cloudSaveVersion);render();
      }else return;
      pendingCloudChoice=null;confirmingCloudReplace=false;updateCloudModal();closeCloudModal();
      toast(choice==='account'?'Using your account data.':choice==='merge'?'Local and account data merged.':'Account data replaced with this browser copy.');
    }catch(error){setCloudMessage(`Could not finish syncing. Your browser data is still saved. ${error.message}`,true);}
  }
  async function initializeCloudSession() {
    if(!cloudConfigured()){setCloudStatus('Local only','');return;}
    if(!cloudAuth?.access_token){setCloudStatus('Sign in to sync','');return;}
    try{
      await validAccessToken();
      cloudUser=await cloudRequest('/auth/v1/user');
      if(activePage==='practice')render();
      await checkPushOwner(cloudUser?.id);
      if(!cloudUser?.id)throw new Error('Could not restore your account session.');
      setCloudStatus('Cloud connected','connected');
      await synchronizeCloud();
    }catch(error){
      if(String(error.message).includes('linked to a different account')){cloudUser=null;cloudAuth=null;storeCloudAuth();setCloudStatus('Sign in to sync','');}
      else setCloudStatus(cloudUser?'Sync needs attention':'Sign in to sync',cloudUser?'':'');
      if(activePage==='overview')toast(`Cloud sync needs attention: ${error.message}`);
    }
  }
  function setAuthMode(mode) {
    authMode=mode;
    document.querySelectorAll('[data-cloud-mode]').forEach(button=>button.classList.toggle('active',button.dataset.cloudMode===mode));
    const submit=document.getElementById('cloud-auth-submit');
    submit.textContent=mode==='signup'?'Create account':'Sign in';
    document.querySelector('#cloud-auth-form input[name="password"]').autocomplete=mode==='signup'?'new-password':'current-password';
    setCloudMessage('');
  }
  async function submitCloudAuth(form) {
    if(!cloudConfigured()){setCloudMessage('Add your Supabase URL and publishable key to backend-config.js first.',true);return;}
    const formData=new FormData(form);const email=String(formData.get('email')||'').trim();const password=String(formData.get('password')||'');
    const submit=document.getElementById('cloud-auth-submit');submit.disabled=true;submit.textContent=authMode==='signup'?'Creating…':'Signing in…';
    try{
      const data=authMode==='signup'
        ? await authRequest('/signup',{email,password})
        : await authRequest('/token?grant_type=password',{email,password});
      if(!data.access_token){
        setAuthMode('signin');setCloudMessage('Account created. Check your email to confirm, then sign in here.');return;
      }
      const user=data.user;
      await checkPushOwner(user.id);
      cloudAuth={...data,expiresAt:Date.now()+Number(data.expires_in||3600)*1000};cloudUser=user;storeCloudAuth();
      if(activePage==='practice')render();
      form.reset();
      updateCloudModal();setCloudStatus('Cloud connected','connected');setCloudMessage('Signed in. Syncing your study data…');
      const synced=await synchronizeCloud();if(synced){closeCloudModal();toast('Cloud sync is connected.');}
    }catch(error){setCloudMessage(error.message||'Sign-in failed. Please try again.',true);}
    finally{submit.disabled=false;submit.textContent=authMode==='signup'?'Create account':'Sign in';}
  }
  async function signOutCloud() {
    await detachDevice();
    try{if(cloudAuth?.access_token&&cloudConfigured())await cloudRequest('/auth/v1/logout',{method:'POST'});}catch(_){}
    clearTimeout(cloudSyncTimer);
    cloudSaveVersion++;
    cloudAuth=null;cloudUser=null;cloudSyncReadyUserId='';pendingCloudChoice=null;confirmingCloudReplace=false;storeCloudAuth();setCloudStatus(cloudConfigured()?'Sign in to sync':'Local only','');
    if(activePage==='practice')render();
    updateCloudModal();setCloudMessage('Signed out. This browser copy remains saved locally.');
  }
  async function manualCloudSync() {
    const button=document.getElementById('cloud-sync-now');button.disabled=true;button.textContent='Syncing…';
    try{const synced=await synchronizeCloud();if(synced)setCloudMessage('Your tracker is up to date.');}
    catch(error){setCloudStatus('Sync needs attention','');setCloudMessage(error.message||'Sync failed. Your local copy is still saved.',true);}
    finally{button.disabled=false;button.textContent='↻ Sync now';}
  }
  function saveState() {
    if (pendingCloudChoice) pendingCloudChoice.local=copyStudyData(state);
    if (state.cloudUserId || cloudAutoSyncReady()) {
      state.cloudDirty = true;
    }
    if (cloudUser && !pendingCloudChoice && cloudAutoSyncReady()) state.cloudUserId = cloudUser.id;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      const status = document.getElementById('save-status-text');
      if (status) status.textContent = 'Saved in this browser';
    } catch (_) {
      const status = document.getElementById('save-status-text');
      if (status) status.textContent = 'Storage is unavailable';
    }
    if (cloudUser && !pendingCloudChoice && cloudAutoSyncReady()) scheduleCloudSave();
  }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  }
  function localKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function dateFromKey(key) { const [y,m,d] = key.split('-').map(Number); return new Date(y,m-1,d,12); }
  function dateOrdinal(key) { const [year,month,day]=key.split('-').map(Number);return Math.floor(Date.UTC(year,month-1,day)/86400000); }
  function prettyDate(date, options={weekday:'short', month:'short', day:'numeric'}) {
    return new Intl.DateTimeFormat('en-IN', options).format(date);
  }
  function bitsFor(topic) {
    const bits = state.progress[topic.key];
    return Array.isArray(bits) ? [!!bits[0],!!bits[1],!!bits[2]] : [false,false,false];
  }
  function progressPercent(done,total) {
    if(!total || !done)return 0;
    const percent=done/total*100;
    return (percent<1 || percent>99) ? Math.round(percent*10)/10 : Math.round(percent);
  }
  function getStats(courseId) {
    const chapters = window.SYLLABI[courseId].chapters;
    let count = 0;
    const levelDone = [0,0,0];
    const chapter = {};
    chapters.forEach(ch => {
      const nums = [0,0,0];
      ch.topics.forEach((label,index) => {
        const bits = bitsFor({key:`${courseId}:${ch.id}:${index}`});
        count++;
        bits.forEach((done,level) => { if (done) { levelDone[level]++; nums[level]++; } });
      });
      chapter[ch.id] = { total:ch.topics.length, done:nums, pct:nums.map(n => progressPercent(n,ch.topics.length)) };
    });
    return { count, levelDone, levelPct:levelDone.map(n => progressPercent(n,count)), totalPct:progressPercent(levelDone.reduce((a,b)=>a+b,0),count*3), chapter };
  }
  function levelBars(stats) {
    return `<span class="level-bars">${stats.levelPct.map((pct,i)=>`
      <span class="level-item"><span class="level-bar-label"><span>L${i+1}</span><b>${pct}%</b></span>
        <span class="bar-track"><span class="bar-fill" style="width:${pct}%"></span></span>
      </span>`).join('')}</span>`;
  }

  function icon(name) {
    return `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
  }
  function todayLabel() {
    return prettyDate(dateFromKey(dayKey()),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  }
  function countdown(exam, now) {
    const next = exam.slots.find(slot=>slot.startsAt>now);
    if(!next) return now<exam.endsAt ? 'Exam in progress' : 'Exam ended';
    const left = Math.ceil((next.startsAt-now)/1000);
    return [Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60]
      .map(part=>String(part).padStart(2,'0'));
  }
  function clockMarkup(value) {
    if(typeof value==='string')return `<strong>${value}</strong>`;
    return value.map((n,i)=>`<span class="unit"><b>${n}</b><small>${['Days','Hours','Min','Sec'][i]}</small></span>`).join('');
  }
  const rail = document.querySelector('.side-exams');
  const examName = id => id==='ese' ? 'UPSC ESE' : window.SYLLABI[id].short;
  rail.innerHTML=examIds.map(id=>`
    <button class="rail-course kind-${id}" data-rail="${id}">
      <span>${esc(examName(id))}</span><b></b>
      <span class="bar-track"><span class="bar-fill"></span></span>
    </button>`).join('');
  rail.addEventListener('click',event=>{
    const item=event.target.closest('[data-rail]');
    if(item)openCourse(item.dataset.rail);
  });
  function refreshExamRail(changed) {
    for(const button of rail.children){
      const id=button.dataset.rail;
      if(changed && changed!==id)continue;
      const pct=getStats(id).totalPct+'%';
      button.querySelector('b').textContent=pct;
      button.querySelector('.bar-fill').style.width=pct;
      button.setAttribute('aria-label',`Open ${examName(id)} syllabus, ${pct} complete`);
      button.setAttribute('aria-current',activePage==='syllabus' && activeCourse===id ? 'page' : 'false');
    }
  }
  function examCard(id) {
    const exam=EXAMS[id],course=window.SYLLABI[id],stats=getStats(id);
    const date=prettyDate(dateFromKey(exam.date),{weekday:'short',month:'short',day:'numeric',year:'numeric'});
    const next=exam.slots.find(slot=>slot.startsAt>Date.now());
    return `<article class="exam-card kind-${id}">
      <div class="exam-cap">
        <div>
          <div class="countdown-tag">${id==='ese'?'E&amp;T · Prelims':'Tentative'}</div>
          <h3>${esc(examName(id))}</h3>
          <div class="date-row">
            <a href="${exam.url}" target="_blank" rel="noopener" title="Official timetable" aria-label="${esc(course.short)} · ${date} · Official timetable"><time datetime="${exam.date}">${date}</time> ${icon('arrow-up-right')}</a>
          </div>
        </div>
        <img src="assets/pixel-${id}.png" alt="">
      </div>
      <div class="exam-body">
        <div class="countdown-clock" role="timer" data-countdown="${id}">${clockMarkup(countdown(exam,Date.now()))}</div>
        <div class="exam-slots">${exam.slots.map(slot=>`<span data-slot="${slot.label}" class="${next===slot?'next':''}"><b>${slot.label}</b> ${slot.start}–${slot.end}</span>`).join('')}</div>
      </div>
      <button type="button" class="course-progress" data-open-course="${id}" aria-label="Open ${esc(course.short)} syllabus, ${stats.totalPct}% complete">
        <span class="course-progress-top"><b>Syllabus <span>· ${stats.count} topics</span></b><span class="course-total">${stats.totalPct}% ${icon('arrow-right')}</span></span>
        ${levelBars(stats)}
      </button>
    </article>`;
  }
  // A small surprise hidden in the desk illustration.
  const deskNotes = [
    'High hopes. Low noise.',
    'You have potential. I checked the voltage.',
    'One more topic? I’ll supervise.',
    'Rest is part of the cycle.',
    'Keep going. You’re on my wavelength.',
    'You study. I’ll guard the keyboard.'
  ];
  let noteIndex=0, noteTimeout;
  function petCat(){
    const note=document.getElementById('cat-note');
    clearTimeout(noteTimeout);
    note.textContent=deskNotes[noteIndex++ % deskNotes.length];
    note.hidden=false;
    noteTimeout=setTimeout(()=>{note.hidden=true;},4200);
  }
  function renderOverview() {
    content.innerHTML=`
      <div id="overview-reminders" aria-live="polite">${overviewNotices()}</div>
      <section class="desk">
        <button class="desk-cat" aria-label="Pet the sleeping cat" title="Pet the cat"><span aria-hidden="true">♥</span></button>
        <span class="cat-note" id="cat-note" role="status" hidden></span>
        <div class="desk-copy">
          <div class="dateline">${icon('calendar-days')}<span id="today-label">${todayLabel()}</span></div>
          <h1>Study desk<span aria-hidden="true" class="cursor"></span></h1>
          <div class="desk-launch">
            <button class="btn" data-go="syllabus">Open syllabus ${icon('arrow-right')}</button>
            <button class="btn" data-mocks><span class="play-mark" aria-hidden="true"></span>Timed mocks</button>
          </div>
        </div>
      </section>
      <section class="countdown-section">
        <div class="countdown-heading">
          <h2><img src="assets/pixel-hourglass.png" alt="">Exam countdowns</h2>
          <span title="Indian Standard Time">${icon('clock-3')} All times in IST</span>
        </div>
        <div class="countdown-grid">${examIds.map(examCard).join('')}</div>
        <p class="time-note">Countdowns show the next start time. Check your admit card for your GATE shift.</p>
      </section>
      <section class="quick-grid" aria-label="Shortcuts">
        <button class="quick-card" data-open-course="common"><img src="assets/pixel-common.png" alt=""><span><strong>Common topics</strong><span>Find overlaps across exams</span></span>${icon('arrow-up-right')}</button>
        <button class="quick-card" data-go="wheel"><img src="assets/pixel-wheel.png" alt=""><span><strong>Topic roulette</strong><span>Spin for a study topic</span></span>${icon('arrow-up-right')}</button>
        <button class="quick-card" data-go="calendar"><img src="assets/pixel-calendar.png" alt=""><span><strong>Calendar</strong><span>Events and reminders</span></span>${icon('arrow-up-right')}</button>
      </section>`;
  }
  function renderSummaryLevels(courseId, stats) {
    return `<div class="summary-levels">${['Level 1','Level 2','Level 3'].map((name,i)=>`<article class="summary-level" data-summary-course="${courseId}" data-level="${i}"><div class="summary-level-top"><span class="level-pill"><span class="level-dot"></span>${name.toUpperCase()}</span><span class="summary-value">${stats.levelPct[i]}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${stats.levelPct[i]}%"></div></div><div class="summary-caption">${stats.levelDone[i]} of ${stats.count} topics</div></article>`).join('')}</div>`;
  }
  function chapterPct(chapter, stats, level) { return stats.chapter[chapter.id].pct[level]; }
  const relatedExams = new Map();
  for (const area of window.COMMON_TOPICS) {
    for (const {key,course} of area.rows) {
      const others = relatedExams.get(key) || new Set();
      for (const id of area.courses) if (id!==course) others.add(id);
      relatedExams.set(key,others);
    }
  }
  function topicChecks(courseId,chapter,i) {
    const topic=chapter.topics[i];
    const bits=bitsFor({key:`${courseId}:${chapter.id}:${i}`});
    return `<div class="topic-checks">${bits.map((checked,level)=>`<label class="level-check" title="Mark ${esc(topic)} at Level ${level+1}"><input type="checkbox" data-check data-course="${courseId}" data-chapter="${chapter.id}" data-topic="${i}" data-level="${level}" ${checked?'checked':''} aria-label="${esc(window.SYLLABI[courseId].short)} · ${esc(topic)} — Level ${level+1}"><span>L${level+1}</span></label>`).join('')}</div>`;
  }
  function renderChapter(chapter, courseId, stats, idx, openFirst) {
    const rows=chapter.topics.map((topic,i)=>{
      const exams=relatedExams.get(`${courseId}:${chapter.id}:${i}`);
      const compare=exams ? `<button type="button" class="compare-topic" data-compare-topic="${courseId}:${chapter.id}:${i}">Compare with ${[...exams].map(id=>id==='ese'?'ESE':window.SYLLABI[id].sigil).join(' · ')}<span class="sr-only"> for ${esc(topic)}</span> ${icon('arrow-up-right')}</button>` : '';
      return `<div class="topic-row" data-topic-row data-topic-text="${esc(topic.toLowerCase())}"><div class="topic-label"><span class="topic-code">${String(i+1).padStart(2,'0')}</span><div>${esc(topic)}${compare}</div></div>${topicChecks(courseId,chapter,i)}</div>`;
    }).join('');
    return `<details class="chapter-card" data-chapter-card data-group="${esc(chapter.group)}" data-chapter="${chapter.id}" ${openFirst?'open':''}><summary class="chapter-summary"><div class="chapter-name"><span class="chapter-index">${String(idx+1).padStart(2,'0')}</span><span><h3>${esc(chapter.title)}</h3><p>${chapter.topics.length} syllabus topics · ${esc(chapter.group)}</p></span></div><div class="chapter-levels">${[0,1,2].map(level=>`<div class="chapter-level" data-chapter-progress="${courseId}:${chapter.id}:${level}"><div class="chapter-level-head"><span>L${level+1}</span><b>${chapterPct(chapter,stats,level)}%</b></div><div class="bar-track"><div class="bar-fill" style="width:${chapterPct(chapter,stats,level)}%"></div></div></div>`).join('')}</div><span class="chapter-chevron">${icon("chevron-down")}</span></summary><div class="topic-header"><span>CHECK OFF EACH TOPIC AS YOU REVISIT IT</span><span class="topic-level-heads"><span>LEVEL 1</span><span>LEVEL 2</span><span>LEVEL 3</span></span></div><div class="topic-list">${rows}</div></details>`;
  }
  function renderSyllabus() {
    const tools=`
      <div class="syllabus-tools">
        <nav class="course-tabs" aria-label="Choose syllabus">${Object.entries(window.SYLLABI).map(([id,item])=>`<button type="button" data-open-course="${id}" aria-pressed="${id===activeCourse}">${esc(item.short)}</button>`).join('')}
          <button type="button" data-open-course="common" aria-pressed="${activeCourse==='common'}">Common topics</button>
        </nav>
        <div class="head-actions">
          <button class="btn btn-secondary" data-export>${icon('download')}Export backup</button>
          <button class="btn btn-secondary" data-import>${icon('upload')}Import</button>
          <input id="backup-file" type="file" accept="application/json,.json" hidden>
        </div>
      </div>`;
    if (activeCourse==='common') {
      renderCommonTopics(tools);
      return;
    }
    const course=window.SYLLABI[activeCourse], stats=getStats(activeCourse);
    syllabusFilter='All sections';
    const [paper,subject]=course.name.split(' · ');
    content.innerHTML=`${tools}
      <section class="page-head kind-${activeCourse}">
        <div class="eyebrow">Syllabus tracker · ${esc(paper)}</div>
        <h1>${esc(subject)}</h1><p>${esc(course.subtitle)}. Every topic has three separate revision passes.</p>
        <div class="syllabus-source">
          <button class="text-link" data-ese>Past paper priorities &amp; mocks ${icon('arrow-right')}</button>
          <a href="${esc(course.sourceFile)}" target="_blank" rel="noopener">${icon('file-text')} Official PDF ${icon('arrow-up-right')}</a>
          ${activeCourse!=='ese'?'<a href="GA_GATE2027_Syllabus.pdf" target="_blank" rel="noopener">General Aptitude PDF '+icon('arrow-up-right')+'</a>':''}
          <span>${esc(course.sourcePages)}</span>
        </div>
      </section>
      <div class="course-layout"><aside class="revision"><h2>Revision passes</h2>${renderSummaryLevels(activeCourse,stats)}</aside>
      <section class="chapters">
        <div class="panel-heading"><div><h2>Chapter progress</h2><p>Each bar shows the percentage of topics checked at that level.</p></div>
          <label class="search-box">${icon('search')}<input id="syllabus-search" placeholder="Search topics…" aria-label="Search topics"></label>
        </div>
        <div class="filters"><div class="section-switcher" id="syllabus-filters"><button class="active" data-filter="All sections">All sections</button>${course.groups.map(g=>`<button data-filter="${esc(g)}">${esc(g)}</button>`).join('')}</div><span>${stats.count} topics · 3 levels</span></div>
        <div class="chapter-list" id="chapter-list">${course.chapters.map((chapter,i)=>renderChapter(chapter,activeCourse,stats,i,i===0)).join('')}</div>
        <div class="no-results" id="no-results" hidden>No topics match that search.</div>
      </section></div>`;
  }
  const comparisons = [
    ['All overlaps', []], ['All three', ['gate','da','ese']],
    ['EC + DA', ['gate','da']], ['EC + ESE', ['gate','ese']], ['DA + ESE', ['da','ese']]
  ];
  let mapPair=0, mapSearch='', mapOrigin=null;
  function renderCommonTopics(toolbar) {
    content.innerHTML=`${toolbar}
      <section class="page-head common-head">
        <div class="eyebrow">Syllabus tracker · GATE &amp; UPSC ESE</div>
        <h1>Common topics</h1>
        <p>Compare the same subject across papers. Expand an area to see what differs and mark each exam separately.</p>
      </section>
      <section aria-label="Compare syllabi">
        ${mapOrigin?`<button class="text-link map-back" data-map-back>${icon('chevron-left')} Back to ${esc(window.SYLLABI[mapOrigin.course].short)} · ${esc(mapOrigin.chapter.title)}</button>`:''}
        <div class="panel-heading">
          <div><h2 id="map-count" aria-live="polite"></h2><p>Direct matches cover the same material. Partial overlaps share only part of the syllabus.</p></div>
          <label class="search-box">${icon('search')}<input id="map-search" type="search" value="${esc(mapSearch)}" placeholder="Search topics or chapters…" aria-label="Search common topics"></label>
        </div>
        <div class="filters"><div class="section-switcher" role="group" aria-label="Compare exams">
          ${comparisons.map(([name],i)=>`<button type="button" data-map-pair="${i}" aria-pressed="${mapPair===i}" class="${mapPair===i?'active':''}">${name}</button>`).join('')}
        </div></div>
        <div id="map-list" class="chapter-list"></div>
      </section>`;
    renderMatches();
  }
  function matchProgress(area) {
    const done=area.rows.reduce((sum,row)=>sum+bitsFor(row).filter(Boolean).length,0);
    return `${done} / ${area.rows.length*3} checks`;
  }
  function renderMatches() {
    const selected=comparisons[mapPair][1];
    const normalize=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const query=normalize(mapSearch);
    const matches=[];
    const exactKey=mapOrigin && mapSearch===mapOrigin.title ? mapOrigin.key : null;
    window.COMMON_TOPICS.forEach((area,index)=>{
      if (!selected.every(id=>area.courses.includes(id))) return;
      if (exactKey && !area.rows.some(row=>row.key===exactKey)) return;
      if (query && !exactKey && ![area.title,area.note,...area.rows.flatMap(r=>[r.title,r.chapter.title])].some(s=>normalize(s).includes(query))) return;
      const badges=area.courses.map(id=>`<span class="kind-${id}">${esc(window.SYLLABI[id].short)}</span>`).join('');
      matches.push(`<details class="chapter-card map-card" data-area="${index}">
        <summary class="chapter-summary">
          <div class="chapter-name"><span><h3>${esc(area.title)}</h3>
            <p>${area.note?'Partial overlap':'Direct match'} · <span data-map-progress>${matchProgress(area)}</span></p></span></div>
          <div class="map-badges">${badges}</div><span class="chapter-chevron">${icon('chevron-down')}</span>
        </summary>
      </details>`);
    });
    document.getElementById('map-count').textContent=`${matches.length} shared ${matches.length===1?'area':'areas'}`;
    const list=document.getElementById('map-list');
    list.innerHTML=matches.join('') || '<div class="no-results">No matches. Try another topic or exam pair.</div>';
    if (exactKey) {
      for (const card of list.querySelectorAll('[data-area]')) card.open=true;
    } else if (matches.length===1) list.firstElementChild.open=true;
  }
  // Build checkboxes only for comparisons the student opens.
  content.addEventListener('toggle',event=>{
    const card=event.target;
    if (!card.open || !card.matches('[data-area]') || card.children.length>1) return;
    const area=window.COMMON_TOPICS[card.dataset.area];
    let previous, previousCourse;
    const rows=area.rows.map(row=>{
      const {course,chapter,index,title}=row;
      const heading=previous===chapter && previousCourse===course ? '' :
        `<div class="topic-header kind-${course}"><span><b>${esc(window.SYLLABI[course].short)}</b> · ${esc(chapter.title)}</span>
         <span class="topic-level-heads"><span>L1</span><span>L2</span><span>L3</span></span></div>`;
      previous=chapter;
      previousCourse=course;
      return `${heading}<div class="topic-row"><div class="topic-label">${esc(title)}</div>${topicChecks(course,chapter,index)}</div>`;
    });
    card.insertAdjacentHTML('beforeend', (area.note?`<p class="map-note">${esc(area.note)}</p>`:'')+rows.join(''));
  },true);
  function compareTopic(key) {
    const area=window.COMMON_TOPICS.find(a=>a.rows.some(row=>row.key===key));
    mapOrigin=area.rows.find(row=>row.key===key);
    mapPair=0;
    mapSearch=mapOrigin.title;
    openCourse('common');
  }
  function returnToTopic() {
    const {course,key,chapter}=mapOrigin;
    openCourse(course);
    for (const card of content.querySelectorAll('[data-chapter-card]')) card.open=card.dataset.chapter===chapter.id;
    const button=content.querySelector(`[data-compare-topic="${key}"]`);
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'center'});
  }
  function wheelOptions() {
    return Object.entries(window.SYLLABI).map(([id,c])=>c.chapters.map(ch=>`<optgroup label="${esc(c.short)} · ${esc(ch.title)}">${ch.topics.map((t,i)=>`<option value="${esc(id+':'+ch.id+':'+i)}">${esc(t)}</option>`).join('')}</optgroup>`).join('')).join('');
  }
  function renderWheel() {
    clearTimeout(spinTimeout);spinLocked=false;wheelRotation=0;
    const count=state.wheelTopics.length;
    content.innerHTML=`<section class="page-head"><div><div class="eyebrow">Pick a focus</div><h1>Topic roulette</h1><p>Choose topics from any of the three syllabi or add your own, then spin to pick one.</p></div></section>
      <section class="roulette-layout"><article class="panel wheel-panel"><div class="panel-heading" style="width:100%"><div><h2>Your topic wheel</h2><p>${count} ${count===1?'topic':'topics'} in the current pool</p></div>${icon("aperture")}</div><div class="wheel-frame"><span class="wheel-pointer"></span><canvas class="wheel" id="wheel-canvas" width="640" height="640" aria-label="Topic roulette wheel"></canvas><button class="wheel-center" type="button" aria-label="Spin the wheel" ${count<2?'disabled':''}>SPIN</button></div><div class="wheel-result" aria-live="polite" id="wheel-result"><small>YOUR NEXT FOCUS</small><strong>${count<2?'Add topics, then spin the wheel':'Spin the wheel to pick a topic'}</strong></div><button class="btn btn-primary spin-button" id="spin-wheel" ${count<2?'disabled':''}>${icon("rotate-cw")}Spin for a topic</button><p class="wheel-instructions">One result, one focused block. Spin again whenever you finish.</p></article>
      <article class="panel"><div class="panel-heading"><div><h2>Build the pool</h2><p>Mix custom topics with syllabus topics.</p></div></div><div class="topic-pool"><form class="pool-input-row" id="add-topic-form"><input class="input" id="new-wheel-topic" maxlength="70" placeholder="Type a topic to add…" aria-label="Custom topic"><button class="btn btn-secondary" type="submit">${icon("plus")}Add</button></form><div class="divider-label">OR PICK FROM YOUR SYLLABUS</div><div class="pool-select-row"><select class="select-control full" id="syllabus-topic-select"><option value="">Choose a topic…</option>${wheelOptions()}</select><button class="btn btn-secondary" id="add-syllabus-topic">Add topic</button></div><p class="pool-note">Your pool is saved automatically. Remove a chip with ×. Keep a few active topics in the wheel for a clearer spin.</p><div class="divider-label">IN THE WHEEL · ${count}</div><div class="pool-chip-list" id="wheel-chip-list">${wheelChips()}</div></div></article></section>`;
    drawWheel();
  }
  function wheelChips() {
    if(!state.wheelTopics.length) return '<div class="empty-state" style="width:100%">Your wheel is empty. Add a topic above.</div>';
    return state.wheelTopics.map((t,i)=>`<span class="topic-chip">${esc(t)}<button type="button" data-remove-wheel="${i}" aria-label="Remove ${esc(t)}">×</button></span>`).join('');
  }
  const wheelColors=['#8551c9','#ba455e','#276c68','#3a4898','#af5221','#814678','#1e6b99','#4b7351'];
  function drawWheel() {
    const canvas=document.getElementById('wheel-canvas'); if(!canvas)return;
    const ctx=canvas.getContext('2d'); const {width:w,height:h}=canvas; const cx=w/2,cy=h/2,r=w/2;
    ctx.clearRect(0,0,w,h);
    const names=state.wheelTopics.length?state.wheelTopics:['Add topics to spin']; const n=names.length; const arc=2*Math.PI/n;
    if(n===1){
      for(let i=0;i<16;i++){
        ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r-4,i*Math.PI/8,(i+1)*Math.PI/8);
        ctx.fillStyle=['#276961','#1d4e4d','#235c5a','#173e43'][i%4];ctx.fill();
      }
      ctx.save();ctx.beginPath();ctx.arc(cx,cy,r-20,0,Math.PI*2);ctx.strokeStyle='#f7ca82';ctx.setLineDash([3,10]);ctx.lineWidth=6;ctx.stroke();ctx.restore();
      ctx.fillStyle='white';ctx.textAlign='center';ctx.font='600 25px Arial';ctx.fillText(names[0],cx,cy-r*.46,r*1.52);
      return;
    }
    names.forEach((name,i)=>{
      const start=-Math.PI/2+i*arc, end=start+arc;
      ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r-4,start,end);ctx.closePath();ctx.fillStyle=wheelColors[i%wheelColors.length];ctx.fill();ctx.strokeStyle='#fff2c3';ctx.lineWidth=3;ctx.stroke();
      const mid=start+arc/2;ctx.save();ctx.translate(cx+Math.cos(mid)*r*.65,cy+Math.sin(mid)*r*.65);ctx.rotate(mid);ctx.fillStyle='#fffaf0';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`600 ${Math.max(12,Math.min(20,210/n))}px Arial`;
      const maxLen=n>18?11:n>12?15:20;let label=String(name);if(label.length>maxLen)label=label.slice(0,maxLen-1)+'…';ctx.fillText(label,0,0,r*.58);ctx.restore();
    });
    ctx.beginPath();ctx.arc(cx,cy,r-4,0,2*Math.PI);ctx.strokeStyle='#fffefa';ctx.lineWidth=6;ctx.stroke();
  }
  const reminderDialog = document.getElementById('reminder-dialog');
  const reminderChannels = document.getElementById('reminder-channels');
  const reminderStatus = document.getElementById('reminder-status');
  const inAppKey = 'fieldnote-in-app';
  const pushOwnerKey = 'fieldnote-push-owner';
  const pushSupported = window.isSecureContext && 'serviceWorker' in navigator &&
    'Notification' in window && 'PushManager' in window;
  let inAppEnabled = true, prefs = null, busy = false;
  try { inAppEnabled = localStorage.getItem(inAppKey) !== 'off'; } catch {}

  function openCalendarDay(date) {
    calendarSelectedDate = date;
    calendarMonth = dateFromKey(date);
    nav('calendar');
  }
  function calendarLink() {
    if (location.hash==='#ese' || location.hash==='#ese/mocks') {
      window.ESEPractice.tab(location.hash.endsWith('mocks')?'mocks':'priorities');
      nav('practice');
      history.replaceState(history.state,'',location.pathname+location.search);
      return true;
    }
    const match = location.hash.match(/^#calendar(?:\/(\d{4}-\d{2}-\d{2}|reminders))?$/);
    if (!match) return false;
    openCalendarDay(isValidDateKey(match[1]) ? match[1] : dayKey());
    if (match[1] === 'reminders') openReminders();
    if (location.protocol === 'https:' || location.protocol === 'http:') {
      history.replaceState(history.state,'',location.pathname+location.search);
    }
    return true;
  }
  function overviewNotices() {
    if (!inAppEnabled) return '';
    return reminders(state.calendarEvents).sort((a,b)=>a.date.localeCompare(b.date)||a.until-b.until).map(item => `
      <button class="notice" data-notice-day="${item.date}" data-until="${item.until}">
        <span class="notice-icon">${icon('bell')}</span>
        <span><strong>${item.when} · ${esc(item.title)}${item.timing ? ' · ' + item.timing : ''}</strong>
          <small>${esc(item.body)}</small></span>${icon('chevron-right')}
      </button>`).join('');
  }
  function eventMessage(event, notices) {
    const item = notices.find(n => n.eventId === event.id && n.official === !!event.url);
    return item ? `<span class="encouragement" data-until="${item.until}">${esc(item.body)}</span>` : '';
  }
  function refreshNotices() {
    const home = document.getElementById('overview-reminders');
    if (home) home.innerHTML = overviewNotices();
    if (activePage !== 'calendar') return;
    const notices = inAppEnabled ? reminders(state.calendarEvents) : [];
    const today = dayKey(), lastDay = dateOrdinal(today) + 7;
    const items = calendarItems().filter(e => e.date >= today && dateOrdinal(e.date) <= lastDay);
    document.querySelectorAll('.upcoming-event-main').forEach((el,i) => {
      el.querySelector('.encouragement')?.remove();
      if (items[i]) el.insertAdjacentHTML('beforeend',eventMessage(items[i],notices));
    });
  }
  function reminderUser() {
    return !pendingCloudChoice && cloudAutoSyncReady() && cloudUser?.id === state.cloudUserId ? cloudUser.id : '';
  }
  function renderChannels() {
    const userId = reminderUser(), signedIn = !!userId, ready = signedIn && prefs?.userId === userId;
    function channel(id, glyph, label, description, on, disabled) {
      return `<button type="button" class="channel" data-channel="${id}" role="switch" aria-checked="${!!on}" aria-label="${label}" ${disabled ? 'disabled' : ''}>
        ${icon(glyph)}<span><strong>${label}</strong><small>${esc(description)}</small></span><span class="slider"></span></button>`;
    }
    const pushNote = !pushSupported ? 'Use a supported browser. On iPhone, add Fieldnote to your Home Screen and open it there.'
      : Notification.permission === 'denied' ? 'Notifications are blocked in site settings.'
      : 'On this device, even with the tracker closed. Titles may appear on your lock screen.';
    const emailNote = ready && !prefs.mailReady ? 'Email delivery is unavailable.' :
      signedIn ? 'To ' + cloudUser.email + ' via Brevo. Event notes stay private.' : 'To your verified account address.';
    reminderChannels.innerHTML =
      channel('app','layout-grid','In the tracker','On Overview and Calendar in this browser.',inAppEnabled,false) +
      channel('push','bell','Push notifications',pushNote,ready && prefs.push,!ready || !pushSupported || busy) +
      channel('email','mail','Email',emailNote,ready && prefs.email,!ready || busy || (!prefs.mailReady && !prefs.email)) +
      (signedIn ? '' : '<button class="btn btn-primary" data-connect>Sign in for push and email</button>');
  }
  async function requestReminders(userId, body) {
    if (!userId || userId !== cloudUser?.id) throw Error('Account changed. Reopen reminders.');
    const result = await cloudRequest('/functions/v1/fieldnote-reminders', {
      method:'POST', body:JSON.stringify(body), signal:AbortSignal.timeout(12000)
    });
    if (userId !== cloudUser?.id || result?.userId !== userId) throw Error('Account changed. Reopen reminders.');
    return result;
  }
  async function subscription() {
    if (!pushSupported) return null;
    const reg = await navigator.serviceWorker.getRegistration('./');
    return reg?.scope === new URL('./',location.href).href ? reg.pushManager.getSubscription() : null;
  }
  async function forgetPush(sub) {
    if (sub) await sub.unsubscribe();
    localStorage.removeItem(pushOwnerKey);
    const reg = await navigator.serviceWorker?.getRegistration('./');
    if (reg?.scope === new URL('./',location.href).href) {
      (await reg.getNotifications()).filter(n=>n.tag.startsWith('fieldnote-')).forEach(n=>n.close());
    }
  }
  async function detachDevice() {
    if (!pushSupported) return;
    try {
      const sub = await subscription();
      if (sub && cloudUser) {
        await requestReminders(cloudUser.id,{action:'unsubscribe',endpoint:sub.endpoint}).catch(()=>{});
      }
      await forgetPush(sub);
    } catch { toast('Check this browser’s notification permission before sharing the device.'); }
    prefs = null;
  }
  async function openReminders() {
    if (!reminderDialog.open) reminderDialog.showModal();
    if (busy) return;
    const userId = reminderUser();
    prefs = null;
    reminderStatus.textContent = userId ? 'Checking settings…' : '';
    renderChannels();
    if (!userId) return;
    try {
      const sub = await subscription().catch(()=>null);
      prefs = await requestReminders(userId,{action:'status',endpoint:sub?.endpoint || ''});
      reminderStatus.textContent = state.cloudDirty ? 'Push and email use your last synced calendar.' : '';
    } catch { reminderStatus.textContent = 'Couldn’t load online reminders. Check your connection and reopen this panel.'; }
    renderChannels();
  }
  async function enablePush(userId, publicKey) {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw Error('Allow notifications in your browser’s site settings to enable push.');
    await navigator.serviceWorker.register('./sw.js',{scope:'./'});
    const reg = await navigator.serviceWorker.ready;
    const old = await reg.pushManager.getSubscription();
    if (old) await forgetPush(old);
    const bytes = Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
    try {
      localStorage.setItem(pushOwnerKey,userId);
      return await requestReminders(userId,{action:'subscribe',subscription:sub.toJSON()});
    } catch (error) { await forgetPush(sub); throw error; }
  }
  reminderChannels.addEventListener('click',async event => {
    if (event.target.closest('[data-connect]')) {
      reminderDialog.close();
      document.getElementById('cloud-modal').setAttribute('data-return-to-reminders','');
      openCloudModal();
      return;
    }
    const id = event.target.closest('[data-channel]')?.dataset.channel;
    if (id === 'app') {
      inAppEnabled = !inAppEnabled;
      try { localStorage.setItem(inAppKey,inAppEnabled ? 'on' : 'off'); }
      catch { reminderStatus.textContent = 'This setting will last until you close the page.'; }
      refreshNotices();
      renderChannels();
      reminderChannels.querySelector('[data-channel=app]').focus();
      return;
    }
    const userId = reminderUser();
    if (!id || !userId || userId !== prefs?.userId || busy) return;
    busy = true;
    const enable = !prefs[id];
    reminderStatus.textContent = 'Saving…';
    renderChannels();
    try {
      if (id === 'email') {
        await requestReminders(userId,{action:'email',enabled:enable});
      } else if (enable) {
        await enablePush(userId,prefs.publicKey);
      } else {
        const sub = await subscription();
        if (sub) await requestReminders(userId,{action:'unsubscribe',endpoint:sub.endpoint});
        await forgetPush(sub);
      }
      if (prefs?.userId === userId) prefs[id] = enable;
      reminderStatus.textContent = (id === 'email' ? 'Email reminders' : 'Push notifications') + (enable ? ' turned on.' : ' turned off.');
    } catch (error) {
      reminderStatus.textContent = error.message.startsWith('Allow notifications') ? error.message :
        id === 'push' ? 'Couldn’t update push. Check this browser’s push support and site permission, then try again.' :
        'Couldn’t update email reminders. Check your connection and try again.';
    } finally {
      busy = false;
      renderChannels();
      reminderChannels.querySelector('[data-channel="'+id+'"]')?.focus();
    }
  });

  // A new account never inherits the previous account’s device subscription.
  async function checkPushOwner(userId) {
    try {
      const owner = localStorage.getItem(pushOwnerKey);
      if (owner && owner !== userId) await forgetPush(await subscription());
    } catch {}
  }
  window.addEventListener('storage',event=>{
    if (event.key === CLOUD_AUTH_KEY) {
      const id = loadCloudAuth()?.user?.id || '';
      if (id !== (cloudUser?.id || '')) {
        reminderDialog.close();
        prefs = null;
        checkPushOwner(id);
      }
    }
  });
  function expireNotices() {
    if (document.hidden || !inAppEnabled) return;
    const now = Date.now();
    content.querySelectorAll('[data-until]').forEach(el=>{
      if (Number(el.dataset.until) <= now) el.remove();
    });
  }
  setInterval(expireNotices,60000);
  document.addEventListener('visibilitychange',expireNotices);

  function calendarItems() {
    return [...state.calendarEvents,...officialEvents()].sort((a,b)=>a.date.localeCompare(b.date) ||
      (a.order||a.time||'99:99').localeCompare(b.order||b.time||'99:99') || a.title.localeCompare(b.title));
  }
  function renderCalendar() {
    const year=calendarMonth.getFullYear(),month=calendarMonth.getMonth(),firstDay=new Date(year,month,1).getDay();
    const daysInMonth=new Date(year,month+1,0).getDate(),cellCount=Math.ceil((firstDay+daysInMonth)/7)*7,today=dayKey();
    const items=calendarItems(), eventsByDate=new Map();
    for(const event of items){
      if(!eventsByDate.has(event.date))eventsByDate.set(event.date,[]);
      eventsByDate.get(event.date).push(event);
    }
    const cells=Array.from({length:cellCount},(_,index)=>{
      const day=index-firstDay+1;
      if(day<1||day>daysInMonth)return '<span class="calendar-empty" aria-hidden="true"></span>';
      const date=new Date(year,month,day), key=localKey(date), dayEvents=eventsByDate.get(key)||[];
      const selected=key===calendarSelectedDate;
      const classes=['calendar-day',key===today?'is-today':'',selected?'is-selected':''].filter(Boolean).join(' ');
      const titles=dayEvents.map(event=>event.title).join(', ');
      const label=prettyDate(date,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
      return `<button class="${classes}" type="button" data-calendar-date="${key}" aria-pressed="${selected}" ${key===today?'aria-current="date"':''}
        aria-label="${esc(label+(titles?', '+titles:''))}" title="${esc(titles||label)}"><span>${day}</span>
        ${dayEvents.length?`<span class="calendar-event-mark" aria-hidden="true">${dayEvents.length}</span><span class="calendar-event-preview">${esc(dayEvents[0].title)}</span>`:''}
      </button>`;
    }).join('');
    const selectedEvents=eventsByDate.get(calendarSelectedDate)||[];
    const selectedLabel=prettyDate(dateFromKey(calendarSelectedDate),{weekday:'long',month:'long',day:'numeric',year:'numeric'});
    const todayOrdinal=dateOrdinal(today);
    const notices = inAppEnabled ? reminders(state.calendarEvents) : [];
    const upcoming=items.filter(event=>{const days=dateOrdinal(event.date)-todayOrdinal;return days>=0&&days<=7;});
    const upcomingMarkup=upcoming.length?upcoming.map(event=>{
      const days=dateOrdinal(event.date)-todayOrdinal,when=days===0?'Today':days===1?'Tomorrow':`In ${days} days`;
      return `<button class="upcoming-event" type="button" data-calendar-date="${event.date}"><span class="upcoming-event-date">${when}</span>
        <span class="upcoming-event-main"><strong>${esc(event.title)}</strong><small>${esc(event.type)}${event.time?` · ${esc(event.time)} IST`:''}</small>${eventMessage(event,notices)}</span>
        <span class="upcoming-event-day">${prettyDate(dateFromKey(event.date),{month:'short',day:'numeric'})} ›</span></button>`;
    }).join(''):'<p class="upcoming-empty">No events in the next seven days.</p>';
    const selectedEventsMarkup=selectedEvents.length?selectedEvents.map(event=>`
      <div class="calendar-event-row"><div class="calendar-event-copy">
        <strong>${esc(event.title)}</strong><small>${esc(event.type)}${event.time?` · ${esc(event.time)}`:''}${event.note?` · ${esc(event.note)}`:''}</small>
      </div>${event.url?`<a class="text-link" href="${event.url}" target="_blank" rel="noopener">Timetable ↗</a>`:
        `<button class="calendar-event-delete" type="button" data-delete-calendar-event="${esc(event.id)}" aria-label="Delete ${esc(event.title)}">Remove</button>`}
      </div>`).join(''):'<p class="calendar-events-empty">No events on this date yet.</p>';
    content.innerHTML=`<section class="page-head"><div><div class="eyebrow">Calendar · Exams &amp; events</div>
      <h1>Event calendar</h1><p>Select a date to see exam times or add an interview, deadline or other event.</p>
      <button class="btn btn-secondary reminder-launch" data-reminders aria-haspopup="dialog">${icon('bell')}Reminders</button></div></section>
      <section class="panel upcoming-panel"><div class="panel-heading"><div><h2>Coming up</h2><p>Today and the next 7 days</p></div><span class="upcoming-count">${upcoming.length} ${upcoming.length===1?'EVENT':'EVENTS'}</span></div><div class="upcoming-event-list">${upcomingMarkup}</div></section>
      <section class="calendar-layout"><article class="panel calendar-panel">
        <div class="calendar-month-header"><button class="calendar-month-arrow" type="button" data-calendar-month="-1" aria-label="Previous month">${icon("chevron-left")}</button>
          <h2>${prettyDate(new Date(year,month,1),{month:'long',year:'numeric'})}</h2>
          <button class="calendar-month-arrow" type="button" data-calendar-month="1" aria-label="Next month">${icon("chevron-right")}</button></div>
        <div class="calendar-weekdays">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=>`<span>${day}</span>`).join('')}</div>
        <div class="calendar-grid">${cells}</div>
        <div class="calendar-legend"><span><i class="calendar-legend-event"></i>Events</span><button class="text-link" type="button" data-calendar-date="${today}">Today</button></div>
      </article>
      <article class="panel calendar-events-panel"><div class="panel-heading"><div><h2>${selectedLabel}</h2></div></div>
      <div class="calendar-event-list">${selectedEventsMarkup}</div>
      <form id="calendar-event-form" class="calendar-event-form"><div class="calendar-form-heading">ADD AN EVENT</div><label><span class="field-label">EVENT NAME</span><input class="input" name="title" maxlength="80" placeholder="e.g. ESE interview" required></label><div class="calendar-form-row"><label><span class="field-label">DATE</span><input class="input" type="date" name="date" value="${esc(calendarSelectedDate)}" required></label><label><span class="field-label">TYPE</span><select class="select-control full" name="type">${CALENDAR_EVENT_TYPES.map(type=>`<option>${type}</option>`).join('')}</select></label></div><div class="calendar-form-row"><label><span class="field-label">TIME · OPTIONAL</span><input class="input" type="time" name="time"></label><label><span class="field-label">NOTE · OPTIONAL</span><input class="input" name="note" maxlength="200" placeholder="Location, link, or detail"></label></div><button class="btn btn-primary" type="submit">${icon("plus")}Add to calendar</button></form></article></section>`;
  }
  function render() {
    document.querySelectorAll('.nav-link').forEach(btn=>{
      const active=btn.dataset.page===activePage;
      btn.classList.toggle('active',active);
      if(active)btn.setAttribute('aria-current','page');
      else btn.removeAttribute('aria-current');
    });
    refreshExamRail();
    content.dataset.page=activePage;
    content.dataset.course=activeCourse;
    if(activePage==='practice')window.ESEPractice.open(content,cloudUser?.id || 'guest',toast);
    else window.ESEPractice.leave();
    if(activePage==='overview')renderOverview();
    if(activePage==='syllabus')renderSyllabus();
    if(activePage==='wheel')renderWheel();
    if(activePage==='calendar')renderCalendar();
    scheduleClock();
  }
  function refreshProgressIndicators() {
    const stats=getStats(activeCourse);
    document.querySelectorAll('.summary-level[data-summary-course="'+activeCourse+'"]').forEach(el=>{
      const level=Number(el.dataset.level), pct=stats.levelPct[level];
      el.querySelector('.summary-value').textContent=`${pct}%`;
      el.querySelector('.bar-fill').style.width=`${pct}%`;
      el.querySelector('.summary-caption').textContent=`${stats.levelDone[level]} of ${stats.count} topics`;
    });
    window.SYLLABI[activeCourse].chapters.forEach(ch=>[0,1,2].forEach(level=>{
      const el=document.querySelector(`[data-chapter-progress="${activeCourse}:${ch.id}:${level}"]`); if(!el)return;
      const pct=stats.chapter[ch.id].pct[level]; el.querySelector('b').textContent=`${pct}%`;el.querySelector('.bar-fill').style.width=`${pct}%`;
    }));
  }
  function applySyllabusFilters() {
    const query=(document.getElementById('syllabus-search')?.value||'').trim().toLowerCase();let visible=0;
    document.querySelectorAll('[data-chapter-card]').forEach(card=>{
      const groupOk=syllabusFilter==='All sections'||card.dataset.group===syllabusFilter;
      let chapterHas=false;
      card.querySelectorAll('[data-topic-row]').forEach(row=>{
        const matches=!query||row.dataset.topicText.includes(query);row.hidden=!matches;if(matches)chapterHas=true;
      });
      const show=groupOk&&chapterHas;card.hidden=!show;if(show)visible++;
      if(query&&show)card.open=true;
    });
    const empty=document.getElementById('no-results');if(empty)empty.hidden=visible>0;
  }
  function nav(page) {
    document.getElementById('toast').classList.remove('show');
    activePage=page;render();window.scrollTo(0,0);
  }
  function toast(message) {
    const el=document.getElementById('toast');el.replaceChildren(document.createTextNode(message));el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
  }
  function exportBackup(snapshot=state,label='') {
    const blob=new Blob([JSON.stringify({app:'Fieldnote Study Control Room',version:2,exportedAt:new Date().toISOString(),state:cloudSnapshot(snapshot)},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`fieldnote-study-backup${label?`-${label}`:''}-${localKey(new Date())}.json`;a.click();URL.revokeObjectURL(url);toast('Backup downloaded. Keep it somewhere safe.');
  }
  function importBackup(file) {
    if(!file)return;
    file.text().then(text=>{
      const parsed=JSON.parse(text);const incoming=parsed.state||parsed;
      if(!incoming.progress || typeof incoming.progress!=='object' || Array.isArray(incoming.progress) || !Array.isArray(incoming.wheelTopics)) {
        throw new Error('This file is not a Fieldnote backup.');
      }
      state={...cloudSnapshot(incoming),cloudUserId:state.cloudUserId,cloudDirty:state.cloudDirty};
      saveState();toast('Backup restored on this device.');render();
    }).catch(()=>toast('Could not read that backup file.'));
  }
  function addWheelTopic(name) {
    const clean=String(name||'').trim().replace(/\s+/g,' ');
    if(!clean){toast('Enter a topic first.');return false;}
    if(state.wheelTopics.some(t=>t.toLowerCase()===clean.toLowerCase())){toast('That topic is already on the wheel.');return false;}
    state.wheelTopics.push(clean);saveState();renderWheel();return true;
  }
  function spinWheel() {
    const n=state.wheelTopics.length;
    if(spinLocked||n<2)return;
    const winner=Math.floor(Math.random()*n),center=(winner+.5)*360/n;
    const modulo=((360-center-(wheelRotation%360))+360)%360;
    const topic=state.wheelTopics[winner];
    wheelRotation+=360*5+modulo;spinLocked=true;
    const canvas=document.getElementById('wheel-canvas'), button=document.getElementById('spin-wheel'), result=document.getElementById('wheel-result');
    document.querySelectorAll('.topic-pool input,.topic-pool button,.topic-pool select,.wheel-center').forEach(el=>el.disabled=true);
    button.disabled=true;button.textContent='Spinning…';result.innerHTML='<small>YOUR NEXT FOCUS</small><strong>The wheel is turning…</strong>';
    canvas.style.transform=`rotate(${wheelRotation}deg)`;
    spinTimeout=setTimeout(()=>{
      spinLocked=false;
      if(!canvas.isConnected)return;
      result.innerHTML=`<small>YOUR NEXT FOCUS</small><strong>${esc(topic)}</strong>`;
      document.querySelectorAll('.topic-pool input,.topic-pool button,.topic-pool select,.wheel-center').forEach(el=>el.disabled=false);
      button.disabled=false;button.innerHTML=icon('rotate-cw')+'Spin again';
    },matchMedia('(prefers-reduced-motion: reduce)').matches?50:4300);
  }
  function updateCountdownClocks(now) {
    document.querySelectorAll('[data-countdown]').forEach(clock=>{
      const exam=EXAMS[clock.dataset.countdown], value=countdown(exam,now);
      if(typeof value==='string'){
        if(clock.textContent!==value)clock.innerHTML=clockMarkup(value);
      }else{
        const digits=clock.querySelectorAll('b');
        if(digits.length!==4)clock.innerHTML=clockMarkup(value);
        else digits.forEach((el,i)=>{if(el.textContent!==value[i])el.textContent=value[i];});
      }
      const next=exam.slots.find(slot=>slot.startsAt>now);
      clock.nextElementSibling.querySelectorAll('[data-slot]').forEach(el=>el.classList.toggle('next',el.dataset.slot===next?.label));
    });
  }
  function scheduleClock() {
    clearTimeout(clockTimer);
    if (document.hidden) return;
    const now = Date.now();
    const today = dayKey(now);
    if (today !== currentDay) {
      if (calendarSelectedDate === currentDay) {
        calendarSelectedDate = today;
        calendarMonth = dateFromKey(today);
      }
      currentDay = today;
      const todayText = document.getElementById('today-label');
      if (todayText) todayText.textContent = todayLabel();
      if (activePage === 'calendar') renderCalendar();
      if (activePage === 'overview') refreshNotices();
    }
    if (activePage === 'overview') updateCountdownClocks(now);
    const hasCountdown = activePage === 'overview' && examIds.some(id => now < EXAMS[id].endsAt);
    const nextDay = Date.parse(today + 'T00:00:00+05:30') + 86400000;
    clockTimer = setTimeout(scheduleClock,hasCountdown ? 1000 : Math.max(1,nextDay-now));
  }
  function openCourse(id) {
    activeCourse=id;
    nav('syllabus');
  }

  content.addEventListener('click',e=>{
    if(e.target.closest('.desk-cat')){petCat();return;}
    if(e.target.closest('[data-mocks]')){window.ESEPractice.tab('mocks');nav('practice');return;}
    if(e.target.closest('[data-ese]')){window.ESEPractice.tab('priorities',activeCourse);nav('practice');return;}
    if(e.target.closest('[data-reminders]')){openReminders();return;}
    const notice=e.target.closest('[data-notice-day]');
    if(notice){openCalendarDay(notice.dataset.noticeDay);return;}
    const compare=e.target.closest('[data-compare-topic]');
    if(compare){compareTopic(compare.dataset.compareTopic);return;}
    if(e.target.closest('[data-map-back]')){returnToTopic();return;}
    const pair=e.target.closest('[data-map-pair]');
    if(pair){
      mapPair=Number(pair.dataset.mapPair);
      content.querySelectorAll('[data-map-pair]').forEach(button=>{
        button.classList.toggle('active',button===pair);
        button.setAttribute('aria-pressed',String(button===pair));
      });
      renderMatches();return;
    }
    const courseButton=e.target.closest('[data-open-course]');
    if(courseButton){
      mapOrigin=null;mapPair=0;mapSearch='';
      openCourse(courseButton.dataset.openCourse);return;
    }
    const navBtn=e.target.closest('[data-go]');if(navBtn){nav(navBtn.dataset.go);return;}
    const monthButton=e.target.closest('[data-calendar-month]');
    if(monthButton){
      calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+Number(monthButton.dataset.calendarMonth),1);
      const today=dateFromKey(dayKey());
      calendarSelectedDate=localKey(calendarMonth.getMonth()===today.getMonth()&&calendarMonth.getFullYear()===today.getFullYear()?today:calendarMonth);
      renderCalendar();return;
    }
    const calendarDay=e.target.closest('[data-calendar-date]');if(calendarDay){calendarSelectedDate=calendarDay.dataset.calendarDate;const selectedDate=dateFromKey(calendarSelectedDate);calendarMonth=new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1);renderCalendar();return;}
    const deleteCalendarEvent=e.target.closest('[data-delete-calendar-event]');if(deleteCalendarEvent){const id=deleteCalendarEvent.dataset.deleteCalendarEvent;state.calendarEvents=state.calendarEvents.filter(event=>event.id!==id);saveState();renderCalendar();toast('Calendar event removed.');return;}
    const filter=e.target.closest('[data-filter]');if(filter){syllabusFilter=filter.dataset.filter;document.querySelectorAll('#syllabus-filters button').forEach(b=>b.classList.toggle('active',b===filter));applySyllabusFilters();return;}
    if(e.target.closest('[data-export]')){exportBackup();return;}
    if(e.target.closest('[data-import]')){document.getElementById('backup-file')?.click();return;}
    if(e.target.closest('#spin-wheel,.wheel-center')){spinWheel();return;}
    if(e.target.closest('#add-syllabus-topic')){const value=document.getElementById('syllabus-topic-select')?.value;if(!value){toast('Choose a syllabus topic first.');return;}const [courseId,chapterId,index]=value.split(':');const label=window.SYLLABI[courseId].chapters.find(c=>c.id===chapterId).topics[Number(index)];addWheelTopic(label);return;}
    const remove=e.target.closest('[data-remove-wheel]');if(remove){state.wheelTopics.splice(Number(remove.dataset.removeWheel),1);saveState();renderWheel();return;}
  });
  content.addEventListener('change',e=>{
    if(e.target.matches('[data-check]')){
      const c=e.target,key=`${c.dataset.course}:${c.dataset.chapter}:${c.dataset.topic}`;
      const bits=bitsFor({key});
      bits[Number(c.dataset.level)]=c.checked;
      if(isEmptyTopic(bits))delete state.progress[key];
      else state.progress[key]=bits;
      saveState();
      if(activeCourse==='common'){
        // A broad ESE item may appear in multiple comparisons.
        for(const input of content.querySelectorAll(`[data-check][data-course="${c.dataset.course}"][data-chapter="${c.dataset.chapter}"][data-topic="${c.dataset.topic}"][data-level="${c.dataset.level}"]`)) input.checked=c.checked;
        for(const card of content.querySelectorAll('[data-area]')){
          const area=window.COMMON_TOPICS[card.dataset.area];
          if(area.rows.some(row=>row.key===key)) card.querySelector('[data-map-progress]').textContent=matchProgress(area);
        }
      }else refreshProgressIndicators();
      refreshExamRail(c.dataset.course);
    }
    if(e.target.id==='backup-file')importBackup(e.target.files?.[0]);
  });
  content.addEventListener('input',e=>{
    if(e.target.id==='syllabus-search')applySyllabusFilters();
    if(e.target.id==='map-search'){mapSearch=e.target.value;renderMatches();}
  });
  content.addEventListener('submit',e=>{
    if(e.target.id==='calendar-event-form'){
      e.preventDefault();const form=new FormData(e.target),title=String(form.get('title')||'').trim().replace(/\s+/g,' '),date=String(form.get('date')||'');
      if(!title){toast('Enter an event name.');return;}if(!isValidDateKey(date)){toast('Choose a valid event date.');return;}
      const event=sanitizeCalendarEvents([{id:`event-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,title,date,type:String(form.get('type')||'Other'),time:String(form.get('time')||''),note:String(form.get('note')||'').trim(),createdAt:Date.now()}])[0];
      if(!event){toast('Could not add this event. Check its date and details.');return;}
      state.calendarEvents.push(event);calendarSelectedDate=date;const selectedDate=dateFromKey(date);calendarMonth=new Date(selectedDate.getFullYear(),selectedDate.getMonth(),1);saveState();toast('Event added to your calendar.');renderCalendar();return;
    }
    if(e.target.id==='add-topic-form'){
      e.preventDefault();const input=document.getElementById('new-wheel-topic');if(addWheelTopic(input.value))input.value='';
    }
  });
  document.querySelector('.brand').addEventListener('click',event=>{event.preventDefault();nav('overview');});
  document.querySelectorAll('.nav-link').forEach(btn=>btn.addEventListener('click',()=>nav(btn.dataset.page)));
  document.getElementById('cloud-trigger').addEventListener('click',openCloudModal);
  document.getElementById('cloud-close').addEventListener('click',closeCloudModal);
  document.querySelectorAll('[data-close-cloud]').forEach(el=>el.addEventListener('click',closeCloudModal));
  document.querySelectorAll('[data-cloud-mode]').forEach(button=>button.addEventListener('click',()=>setAuthMode(button.dataset.cloudMode)));
  document.querySelectorAll('[data-cloud-choice]').forEach(button=>button.addEventListener('click',()=>resolveCloudChoice(button.dataset.cloudChoice)));
  document.querySelector('[data-export-browser-choice]').addEventListener('click',()=>{if(pendingCloudChoice)exportBackup(pendingCloudChoice.local,'browser-copy');});
  document.querySelector('[data-export-account-choice]').addEventListener('click',()=>{if(pendingCloudChoice?.remoteExists)exportBackup(pendingCloudChoice.remote,'account-copy');});
  document.getElementById('password-visibility-toggle').addEventListener('click',()=>{
    const input=document.getElementById('cloud-password');const visible=input.type==='password';
    input.type=visible?'text':'password';
    const button=document.getElementById('password-visibility-toggle');button.setAttribute('aria-label',visible?'Hide password':'Show password');button.setAttribute('aria-pressed',String(visible));
    document.getElementById('password-eye-open').hidden=visible;document.getElementById('password-eye-closed').hidden=!visible;
  });
  document.getElementById('cloud-auth-form').addEventListener('submit',e=>{e.preventDefault();submitCloudAuth(e.currentTarget);});
  document.getElementById('cloud-sync-now').addEventListener('click',manualCloudSync);
  document.getElementById('cloud-signout').addEventListener('click',signOutCloud);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCloudModal();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&cloudUser)synchronizeCloud().catch(error=>{setCloudStatus('Sync needs attention','');setCloudMessage(error.message,true);});});
  document.addEventListener('visibilitychange',scheduleClock);
  document.getElementById('total-topics').textContent=String(TOTAL_SYLLABUS_TOPICS);
  setAuthMode('signin');
  if(!calendarLink()) render();
  window.addEventListener('hashchange',calendarLink);
  initializeCloudSession().then(()=>{if(reminderDialog.open)openReminders();});
})();
