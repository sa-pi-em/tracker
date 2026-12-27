(() => {
  'use strict';
  const labels={ge:'GATE EC',da:'GATE DA',gs:'Paper I · General Studies & Engineering Aptitude',ec:'Paper II · Electronics & Telecommunication'};
  const lengthMs=p=>(p.sub==='gs'?120:180)*60000;
  const sortByCount=(a,b)=>b.count-a.count || b.years.size-a.years.size || a.name.localeCompare(b.name);
  function ranked(data,sub,years){
    const chapters=new Map();
    const group=(map,id,name)=>{
      if(!map.has(id))map.set(id,{id,name,count:0,years:new Set(),children:new Map()});
      return map.get(id);
    };
    for(const p of data.papers.filter(p=>p.sub===sub).slice(0,years)){
      p.tags.forEach((code,i)=>{
        const [name,topics]=data.topics[code[0]];
        const chapter=group(chapters,code[0],name);
        const topic=group(chapter.children,code,topics[code]);
        for(const item of [chapter,topic]){
          item.count++;
          item.years.add(p.year);
        }
        if(!topic.children.has(p.id))topic.children.set(p.id,[]);
        topic.children.get(p.id).push(i+1);
      });
    }
    return [...chapters.values()].sort(sortByCount);
  }
  function matches(a,item){
    if(typeof item==='string')return !!a && item.split('/').includes(a);
    const [type,key]=item;
    if(key==='MTA')return true;
    return key.split('|').some(option=>{
      if(type!=='NAT')return a===option;
      if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(a))return false;
      const [lo,hi=lo]=option.split(':').map(Number);
      return +a>=lo && +a<=hi;
    });
  }
  function grade(answers,key){
    let points=0;
    let right=0,wrong=0,skipped=0,dropped=0;
    answers.forEach((a,i)=>{
      if(key[i]==='-') dropped++;
      else if(matches(a,key[i])){right++;points+=3*(typeof key[i]==='string'?2:key[i][2]);}
      else if(!a) skipped++;
      else {wrong++;if(typeof key[i]==='string'||key[i][0]==='MCQ')points-=typeof key[i]==='string'?2:key[i][2];}
    });
    return {right,wrong,skipped,dropped,marks:Math.round(points*100/3)/100};
  }
  const scoringKey=p=>p.keys || p.key || p.made?.key || p.forum?.key;
  function solutionNumber(ref,q){
    const size=ref.key.length/ref.starts.length;
    return ref.starts[Math.floor((q-1)/size)]+(q-1)%size;
  }
  function locate(p,q){
    const page=p.pages.findIndex(([first,,...ys])=>q>=first && q<first+ys.length);
    const [first,mid,...ys]=p.pages[page];
    const y=ys[q-first];
    const next=ys[q-first+1];
    return {page:page+1,mid,right:y<0,y:Math.abs(y),otherColumn:y>0 && next<0,
      height:next && Math.sign(next)===Math.sign(y)?Math.abs(next)-Math.abs(y):0};
  }
  function locateGate(p,q,locations){
    return {page:p.pg[q-1],mid:1500,y:locations?.[p.id]?.[q-1] ?? 0};
  }
  if(typeof module!=='undefined' && module.exports){
    module.exports={comparison,ranked,grade,locate,locateGate,lengthMs,scoringKey,solutionNumber};
    return;
  }

  let root,notify,data,loading,account,interval;
  let section='priorities',sub='ec',years=10,mode='chapters';
  let paper,attempt,q=1,view='library',full=false,returnLink,other=false;
  const byId=id=>data.papers.find(p=>p.id===id);
  const storage=p=>'fieldnote-ese-v1:'+account+':'+p.id;
  function read(p){
    try{
      const a=JSON.parse(localStorage.getItem(storage(p)));
      if(a && Array.isArray(a.answers) && a.answers.length===p.tags.length &&
        a.answers.every(x=>typeof x==='string' && (p.keys?/^[A-D0-9.+-]{0,30}$/.test(x):['','A','B','C','D'].includes(x))) &&
        Array.isArray(a.flags) && Number.isFinite(a.end) && Number.isInteger(a.q) && a.q>=1 && a.q<=p.tags.length ){delete a.key;return a;}
    }catch{}
    return null;
  }
  function save(){
    try{localStorage.setItem(storage(paper),JSON.stringify(attempt));}
    catch{notify('Browser storage unavailable. Keep this mock open.');}
  }
  const finished=a=>a && (a.done || Date.now()>=a.end);
  const answered=a=>a.answers.filter(Boolean).length;
  const topicName=code=>data.topics[code[0]][1][code];
  const el=selector=>root.querySelector(selector);
  const btn=(action,text,primary=false)=>`<button class="btn btn-${primary?'primary':'secondary'}" data-do="${action}">${text}</button>`;
  const tabs=(action,options,selected)=>`<div class="section-switcher">${options.map(([id,name])=>`<button data-do="${action}" data-value="${id}" class="${selected===id?'active':''}" aria-pressed="${selected===id}">${name}</button>`).join('')}</div>`;
  const gate=()=>sub==='ge'||sub==='da';
  const count=()=>sub==='ge'?8:sub==='da'?3:10;
  function library(){
    root.dataset.exam=sub==='ge'?'gate':sub==='da'?'da':'ese';
    data=gate()?window.GATE_DATA:window.ESE_DATA;
    clearInterval(interval);
    view='library';
    paper=attempt=null;
    full=false;
    root.innerHTML=`<section class="page-head kind-${root.dataset.exam}">
      <div class="eyebrow">GATE & UPSC ESE · 2017–2026</div>
      <h1>Past papers</h1>
      <p>Explore 3,215 questions across 31 papers. Find recurring topics or sit a timed mock with the original booklet.</p>
    </section>
    <div class="ese-tools practice-picker">
      <section aria-labelledby="practice-mode"><h2 id="practice-mode">Practice mode</h2>
        ${tabs('section',[['priorities','Study priorities'],['mocks','Timed mocks']],section)}
      </section>
      <section aria-labelledby="practice-exam"><h2 id="practice-exam">Select exam</h2>
        ${tabs('paper',[['ge','GATE EC'],['da','GATE DA'],['gs','ESE GS'],['ec','ESE E&T']],sub)}
      </section>
    </div>
    ${section==='priorities'?priorities():mocks()}`;
  }
  function priorities(){
    const list=ranked(data,sub,years);
    const topics=list.flatMap(c=>[...c.children.values()]).sort(sortByCount);
    const rows=mode==='topics'?topics:list;
    const total=list.reduce((n,c)=>n+c.count,0);
    const missing=gate()?[]:list.flatMap(c=>Object.entries(data.topics[c.id][1])
      .filter(([code])=>!c.children.has(code))
      .map(([,name])=>`<li><b>${c.name}</b> · ${name}</li>`));
    return `<section class="panel ese-priorities">
      <div class="panel-heading"><div><h2>${labels[sub]}</h2><p>${total.toLocaleString('en-IN')} questions · ${2027-Math.min(years,count())}–2026 · Ranked by frequency</p></div>
        <select id="ese-years" class="select-control" aria-label="Years included">${[...new Set([count(),5,3,1].filter(y=>y<=count()))].map(y=>`<option value="${y}" ${y===Math.min(years,count())?'selected':''}>${y===1?'2026 only':'Last '+y+' years'}</option>`).join('')}</select>
      </div>
      <div class="ese-tools">${tabs('mode',[['chapters','Chapters'],['topics','Topics']],mode)}
        <details class="ese-method"><summary>How priorities work</summary><p>Each question counts once under its primary topic. Ties are sorted by years represented, then name. Past frequency cannot predict the next paper.</p>
        ${gate()?'':`<p>Fieldnote groups questions by the main skill tested using the <a target="_blank" rel="noopener" href="Notif-ESEP-2027-Engl-160926.pdf#page=${sub==='gs'?42:48}">UPSC ESE 2027 syllabus ↗</a>. Some questions span multiple topics. ${sub==='gs'?'UPSC specifies 5–15% of Paper I marks for each of the ten areas.':''}</p>`}</details>
      </div>
      <p class="ese-hint">Expand a row to see its questions. Select a question number to practise without a timer.</p>
      <div class="ese-ranking">${rows.map((item,index)=>`
        <details data-rank="${item.id}">
          <summary><span class="chapter-index">${index+1}</span>
            <span class="ese-title"><strong>${item.name}</strong>
              <small>${mode==='topics'?data.topics[item.id[0]][0]:[...item.children.values()].sort(sortByCount)[0].name}</small></span>
            <span class="ese-bar"><i style="width:${100*item.count/rows[0].count}%"></i></span>
            <span class="ese-count"><b>${item.count} Q</b><small>${(100*item.count/total).toFixed(1)}% · ${item.years.size}/${Math.min(years,count())} yr</small></span>
            <span class="ese-chevron">⌄</span></summary>
        </details>`).join('')}</div>
      ${missing.length?`<details class="ese-method"><summary>Other syllabus topics (${missing.length})</summary>
        <p>No question in the selected years was assigned primarily to these topics. They remain part of the syllabus.</p><ul>${missing.join('')}</ul></details>`:''}
    </section>`;
  }
  function expand(e){
    const card=e.target;
    if(!card.open || !card.dataset.rank || card.children.length>1)return;
    const id=card.dataset.rank;
    const chapter=ranked(data,sub,years).find(c=>c.id===id[0]);
    const rows=id.length===1?[...chapter.children.values()].sort(sortByCount):[chapter.children.get(id)];
    card.insertAdjacentHTML('beforeend',`<div class="ese-topics">${rows.map(t=>`
      <details data-code="${t.id}" ${rows.length===1?'open':''}><summary>${t.name} · ${t.count} Q</summary>
      ${[...t.children].map(([id,nums])=>`<div class="ese-references"><b>${byId(id).year}</b>
      ${nums.map(n=>`<button data-do="browse" data-value="${id}" data-number="${n}">Q${n}</button>`).join('')}</div>`).join('')}
      </details>`).join('')}</div>`);
  }
  function mockStatus(p,a){
    if(!a)return 'Ready to start';
    if(!finished(a))return `${answered(a)}/${p.tags.length} answered · In progress`;
    const score=key=>{
      const result=grade(a.answers,key);
      return `${result.marks} / ${p.keys?100:2*(key.length-result.dropped)}`;
    };
    const key=scoringKey(p);
    if(p.keys)return score(key)+' marks';
    const reference=key?'Reference '+score(key):'';
    return [reference,p.ai?'AI estimate '+score(p.ai):''].filter(Boolean).join(' · ') || 'Submitted';
  }
  function mocks(){
    const gs=sub==='gs';
    return `<section class="panel">
      <div class="panel-heading"><div><h2>${labels[sub]}</h2>
      <p>${gate()?'65 questions · 3 hours · 100 marks · MCQ −⅓ of question marks for wrong answers · No penalty for MSQ or NAT · MTA gives full marks':'Series A · '+(gs?'100 questions · 2 hours · 200':'150 questions · 3 hours · 300')+' marks · +2 correct · −⅔ incorrect · 0 blank'}</p></div></div>
      <p class="ese-hint">The timer keeps running if you leave. Your latest attempt per paper stays in this browser only. ${gate()?'Select all correct options for MSQ. Use a decimal point for NAT.':'After submission, see your AI estimate alongside the reference score where available.'}</p>
      <div class="ese-papers">${data.papers.filter(p=>p.sub===sub).map(p=>{
        const a=read(p),done=finished(a);
        const label=p.keys?'Auto-scored':p.key?'UPSC':p.made?'MADE EASY · Unofficial':p.forum?'GATEFORUM · Unofficial':'AI only';
        const status=mockStatus(p,a);
        return `<article data-id="${p.id}"><div><h3>${p.year}</h3>
          <span class="ese-status ${p.key?'keyed':''}">${label}</span></div>
          <p>${status}</p><div class="ese-row">${btn('start',!a?'Start mock':done?'Results':'Resume',true)}
          ${btn('browse','View paper')}${a?'<button class="text-link" data-do="delete">Delete</button>':''}</div></article>`;
      }).join('')}</div>
    </section>`;
  }
  function finish(){
    clearInterval(interval);
    attempt.done=true;
    save();
    results();
  }
  function tick(){
    if(view!=='exam')return;
    const left=Math.ceil((attempt.end-Date.now())/1000);
    if(left<=0){finish();return;}
    const timer=el('#ese-timer');
    timer.textContent=[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(n=>String(n).padStart(2,'0')).join(':');
    timer.classList.toggle('urgent',left<=300);
  }
  function start(p,retake=false){
    const saved=retake?null:read(p);
    if(!saved && !confirm(`${retake?'Replace this result and restart':'Start'} the ${p.year} mock? Your ${lengthMs(p)/3600000}-hour timer will keep running even if you close the page.`))return;
    paper=p;
    attempt=saved || {answers:Array(p.tags.length).fill(''),flags:[],q:1,end:Date.now()+lengthMs(p),done:false};
    q=attempt.q;
    if(finished(attempt)){finish();return;}
    save();
    view='exam';
    reader();
    tick();
    clearInterval(interval);
    interval=setInterval(tick,1000);
  }
  function comparison(answers,key,ai){
    const differences=[];
    if(key)for(let i=0;i<ai.length;i++){
      if(ai[i]!=='-' && key[i]!=='-' && !ai[i].split('/').some(choice=>matches(choice,key[i])))differences.push(i+1);
    }
    return {score:grade(answers,ai),differences};
  }
  function scorecards(key,result){
    const {score,differences}=comparison(attempt.answers,key,paper.ai);
    const source=paper.key?'UPSC':paper.made?'MADE EASY':'GATEFORUM';
    const card=(label,r)=>`<article><h3>${label}</h3>${r?`
      <h2>${r.marks} / ${2*(paper.ai.length-r.dropped)} marks</h2>
      <p>${r.right} correct · ${r.wrong} incorrect · ${r.skipped} skipped · ${r.dropped} unscored</p>`:
      '<p>No reference key available. Only the AI estimate is shown.</p>'}</article>`;
    return `<h1>Mock results</h1>
      <div class="ese-papers">${card(result?source+' score':'Reference score',result)}${card('AI score · Estimate',score)}</div>
      <p>${attempt.flags.length} flagged · AI answers may be wrong. A slash means either option earns credit. Unscored questions carry no penalty.</p>
      ${differences.length?`<details class="ese-key"><summary>Keys disagree on ${differences.length} questions</summary>
      <div class="ese-references">${differences.map(n=>`<button data-do="review" data-number="${n}">Q${n} · ${key[n-1]} vs AI ${paper.ai[n-1]}</button>`).join('')}</div></details>`:''}
      <details class="ese-key"><summary>AI answer key · Series A</summary>
      <div class="ese-references">${[...paper.ai].map((v,i)=>`<button data-do="review" data-number="${i+1}">Q${i+1} · ${v==='-'?'Unscored':v}</button>`).join('')}</div></details>`;
  }
  function results(){
    view='results';
    full=false;
    const key=scoringKey(paper,attempt);
    const ref=paper.made || paper.forum;
    const result=key?grade(attempt.answers,key):null;
    const total=paper.tags.length;
    const active=key||paper.ai;
    const wrong=active?attempt.answers.flatMap((a,i)=>a && active[i]!=='-' && !matches(a,active[i])?[i+1]:[]):[];
    root.innerHTML=`<section class="panel ese-results">
      <div class="eyebrow">${paper.year} · ${labels[sub]}${gate()?'':' · Series A'}</div>
      ${paper.ai?scorecards(key,result):`<h1>${result?result.marks+' / '+(paper.keys?100:(total-result.dropped)*2)+' marks':'Mock submitted'}</h1>
      <p>${result?`${result.right} correct · ${result.wrong} incorrect · ${result.skipped} skipped · ${result.dropped} ${ref?'unscored':'dropped'}`:`${answered(attempt)} answered · ${total-answered(attempt)} skipped · Ungraded`} · ${attempt.flags.length} flagged</p>`}
      ${ref?`<p>Unofficial reference from <a href="${ref.url}" target="_blank" rel="noopener">${ref.set?'MADE EASY Set '+ref.set:'GATEFORUM Online'} ↗</a>, matched to Series A. UPSC’s final key may differ. ${Object.values(ref.notes||{}).join(' ')}</p>`:''}
      <div class="ese-row">${btn('review','Review answers',true)}${btn('back','All mocks')}${btn('retake','Retake')}</div>
      ${paper.keys?'<p>Scored with the supplied GATE key. Marks for all count as correct.</p>':paper.key?`<p>Practice score using <a target="_blank" rel="noopener" href="${paper.source}">UPSC’s archived Series A key ↗</a>.</p>`:''}
      ${wrong.length?`<h3>Revisit these topics</h3>${[...new Set(wrong.map(n=>paper.tags[n-1]))].map(tag=>`<div class="ese-references"><b>${topicName(tag)}</b>${wrong.filter(n=>paper.tags[n-1]===tag).map(n=>`<button data-do="review" data-number="${n}">Q${n}</button>`).join('')}</div>`).join('')}`:''}
      <h3>Answer sheet${paper.ai?(key?' · Reference key':' · AI estimate'):''}</h3>${palette()}
    </section>`;
    window.scrollTo(0,0);
  }
  function palette(){
    const key=scoringKey(paper,attempt)||paper.ai;
    const review=view==='review'||view==='results';
    return `<div class="ese-grid">${paper.tags.map((_,i)=>{
      const a=attempt?.answers[i],flag=attempt?.flags.includes(i+1);
      const state=review && key && key[i]==='-'?'dropped':review && key?.[i]?.[1]==='MTA'?'correct':!a?'blank':review && key?(matches(a,key[i])?'correct':'wrong'):'answered';
      const label=state==='dropped' && !paper.key && paper.ai?'unscored':state;
      return `<button data-do="${view==='results'?'review':'jump'}" data-number="${i+1}" class="${state} ${flag?'flagged':''}" aria-label="Question ${i+1}, ${label}${flag?', flagged':''}" ${i+1===q && view!=='results'?'aria-current="true"':''}>${i+1}${review?' · '+(a||'–'):''}</button>`;
    }).join('')}</div>`;
  }
  function reader(){
    other=false;
    const exam=view==='exam',review=view==='review';
    root.innerHTML=`<section class="ese-reader">
      <div class="ese-tools ese-reader-head">
        <div><div class="eyebrow">${paper.year} · ${labels[sub]}</div>
          <h2>${exam?'Timed mock':review?'Answer review':'Question practice'}</h2></div>
        <div class="ese-row">${exam?'<b id="ese-timer" role="timer"></b>':''}
        ${btn('back',exam?'Exit':review?'Results':returnLink?'Priorities':'Papers')}${exam?btn('submit','Submit',true):''}</div>
      </div>
      <div class="ese-desk">
        <div class="panel ese-sheet">
          <div class="ese-tools"><b id="ese-location"></b><div class="ese-row"><button class="text-link" data-do="column" hidden></button>${btn('zoom',full?'Focus':'Full page')}<a id="ese-open" class="text-link" target="_blank" rel="noopener">Open ↗</a></div></div>
          <div class="ese-scan"><img alt=""></div>
          <div id="ese-controls"></div>
        </div>
        <aside class="panel ese-side">
          <h3>Questions</h3><p id="ese-answered"></p>
          <p class="ese-hint">${exam?'Blue marks answers. A dot marks a flag.':review?'Select a number to compare your response.':'Select a number to jump to the scan.'}</p>
          <div id="ese-palette"></div>
          <a ${gate()?"hidden":""} class="text-link" href="ese/${paper.id}/0.webp" target="_blank" rel="noopener">Booklet instructions ↗</a>
        </aside>
      </div>
    </section>`;
    showQuestion();
    window.scrollTo(0,0);
  }
  function showQuestion(){
    const isGate=gate();
    const loc=isGate?locateGate(paper,q,window.GATE_LOCATIONS):locate(paper,q);
    const src='ese/'+paper.id+'/'+loc.page+'.webp';
    el('#ese-location').textContent='Q'+q+' of '+paper.tags.length+' · Page '+ (gate()?loc.page:loc.page+1);
    const img=el('.ese-scan img'),box=img.parentElement;
    box.classList.toggle('ese-gate-scan',isGate);
    box.classList.toggle('ese-gate-zoom',isGate && full);
    el('#ese-open').href=src;
    const column=el('[data-do="column"]');
    column.hidden=full || !loc.otherColumn;
    column.textContent=other?'← Left column':'Right column →';
    img.alt='Original page '+(loc.page+1)+', question '+q+' in the '+(loc.right?'right':'left')+' column';
    function position(){
      const right=loc.right||other;
      const left=full||!right?0:loc.mid;
      const width=full?1500:right?1500-left:loc.mid;
      // Centre the selected column, keeping diagrams available in full-page mode.
      const height=loc.height || img.naturalHeight-loc.y;
      const fit=1500*box.clientHeight/((height+60)*box.clientWidth);
      const ratio=gate()?(full?1.65:1):full?1:Math.min(1500/width,Math.max(1,820/box.clientWidth,fit));
      img.style.width=100*ratio+'%';
      img.style.marginLeft=gate()?'0':100*(.5-ratio*(left+width/2)/1500)+'%';
      img.style.clipPath=full?'none':`inset(0 ${(1500-left-width)/15}% 0 ${left/15}%)`;
      const scale=img.clientWidth/1500;
      const scrollTop=!isGate && (full||other)?0:Math.max(0,(loc.y-58)*scale);
      const spaceBelow=Math.max(0,Math.ceil(scrollTop+box.clientHeight-img.clientHeight));
      box.style.setProperty('--gate-scan-space',isGate && loc.y?spaceBelow+'px':'0px');
      box.scrollLeft=0;
      box.scrollTop=scrollTop;
    }
    img.onload=position;
    img.onerror=()=>notify('Could not load the scan. Check your connection and retry.');
    if(img.getAttribute('src')!==src)img.src=src;
    else if(!img.naturalWidth)img.src=src;
    if(img.complete)position();
    el('[data-do="zoom"]').textContent=full?'Focus':'Full page';
    if(isGate){
      img.style.marginLeft='0';
      img.alt='GATE paper page '+loc.page;
      const item=paper.keys[q-1];
      const printed=paper.year<2022 && q>10?q-10:q;
      const last=paper.pg[q]||loc.page;
      const paperQuestion=(q<=10?'GA':sub==='ge'?'EC':'DA')+' Q'+printed;
      el('#ese-location').textContent='Q'+q+' of '+paper.tags.length+' · '+paperQuestion+' · '+item[0]+' · '+item[2]+' mark'+(item[2]>1?'s':'');
      el('[data-do="zoom"]').textContent=full?'Fit':'Zoom';
      if((paper.year===2020 && loc.page<18 || last>loc.page+1) && q<65)el('#ese-location').insertAdjacentHTML('beforeend',' <button class="text-link" data-do="continuation">Next page ↗</button>');
    }
    controls();
    el('#ese-palette').innerHTML=palette();
    const grid=el('.ese-grid'),chosen=grid.querySelector('[aria-current]');
    if(chosen)grid.scrollTop=chosen.offsetTop-grid.clientHeight/2;
  }
  function controls(){
    const exam=view==='exam',review=view==='review';
    const actual=attempt?.answers[q-1],key=scoringKey(paper,attempt);
    const ref=review && (paper.made || paper.forum);
    const flag=attempt?.flags.includes(q);
    const tag=paper.tags[q-1];
    el('#ese-answered').textContent=attempt?`${answered(attempt)} answered · ${attempt.flags.length} flagged`:'Untimed · '+paper.tags.length+' questions';
    const item=paper.keys?.[q-1];
    const numeric=item?.[0]==='NAT';
    const multiple=item?.[0]==='MSQ';
    const display=item?item[1].replaceAll('|',' or ').replaceAll(':',' to '):key?.[q-1];
    el('#ese-controls').innerHTML=`
      ${exam && numeric?`<label>Numerical answer <input class="input" id="gate-num" maxlength="30" inputmode="decimal" value="${actual}" placeholder="Enter a number"></label>${btn('clear','Clear')}`:exam?`<div class="ese-options" role="group" aria-label="${multiple?'Select all correct answers':'Select one answer'}">${['A','B','C','D'].map(a=>`<button data-do="answer" data-value="${a}" aria-label="Answer ${a}" aria-pressed="${actual.includes(a)}">${a}</button>`).join('')}${btn('clear','Clear')}</div>${multiple?'<p class="ese-hint">Select all correct answers.</p>':''}`:''}
      ${review?`<p>Your answer <b>${actual||'Blank'}</b> · ${!key?'No reference key':key[q-1]==='-'?(ref?'Unscored':'Dropped'):'Key <b>'+display+'</b>'}${paper.ai?' · AI estimate <b>'+(paper.ai[q-1]==='-'?'Unscored':paper.ai[q-1])+'</b>':''}${flag?' · Flagged':''}</p>`:''}
      ${ref?`<p><a href="${ref.url}" target="_blank" rel="noopener">${ref.set?'MADE EASY Set '+ref.set:'GATEFORUM Online'} · Q${solutionNumber(ref,q)} ↗</a> · Unofficial</p>`:''}
      ${!exam?`<p>${data.topics[tag[0]][0]} · <b>${topicName(tag)}</b></p>`:''}
      <div class="ese-tools">
        <button class="btn btn-secondary" data-do="prev" ${q===1?'disabled':''}>Previous</button>
        ${exam?btn('flag',flag?'Unflag':'Flag'):''}
        ${q<paper.tags.length?btn('next','Next →',true):exam?btn('submit','Submit',true):btn('back','Done',true)}
      </div>`;
  }
  function go(n){
    q=n;other=false;
    if(view==='exam'){attempt.q=q;save();}
    showQuestion();
    if(innerWidth<=780)el('.ese-sheet').scrollIntoView({block:'start'});
  }
  function click(e){
    const target=e.target.closest('[data-do]');
    if(!target || !root)return;
    if(view==='exam' && finished(attempt)){finish();return;}
    const {do:action,value,number}=target.dataset;
    const p=byId(target.closest('[data-id]')?.dataset.id||value);
    switch(action){
      case 'paper':sub=value;years=count();library();break;
      case 'section':section=value;library();break;
      case 'mode':mode=value;library();break;
      case 'browse':
        returnLink=target.closest('[data-code]')?{code:target.closest('[data-code]').dataset.code,rank:target.closest('[data-rank]').dataset.rank,top:window.scrollY}:null;
        paper=p;attempt=null;q=Number(number)||1;view='browse';reader();break;
      case 'delete':
        if(confirm('Delete this browser’s latest attempt for '+p.year+'?')){
          try{localStorage.removeItem(storage(p));library();}catch{notify('Could not delete this attempt.');}
        }
        break;
      case 'start':start(p);break;
      case 'retake':start(paper,true);break;
      case 'back':{
        if(view==='review'){results();break;}
        const link=view==='browse' && returnLink;
        library();
        if(link){
          const card=el('[data-rank="'+link.rank+'"]');
          card.open=true;
          expand({target:card});
          el('[data-code="'+link.code+'"]').open=true;
        }
        window.scrollTo(0,link?link.top:0);
        break;
      }
      case 'review':q=Number(number)||1;view='review';reader();break;
      case 'continuation':window.open('ese/'+paper.id+'/'+(paper.pg[q-1]+1)+'.webp','_blank','noopener');break;
      case 'zoom':other=false;full=!full;showQuestion();break;
      case 'column':other=!other;showQuestion();break;
      case 'jump':go(Number(number));break;
      case 'prev':go(q-1);break;
      case 'next':go(q+1);break;
      case 'answer':case 'clear':case 'flag':{
        if(view!=='exam')break;
        if(action==='flag'){
          attempt.flags=attempt.flags.includes(q)?attempt.flags.filter(n=>n!==q):[...attempt.flags,q];
        }else if(value && paper.keys?.[q-1][0]==='MSQ'){
          const a=attempt.answers[q-1];
          attempt.answers[q-1]=a.includes(value)?a.replace(value,''):[...a,value].sort().join('');
        }else attempt.answers[q-1]=value||'';
        save();
        const grid=el('.ese-grid'),top=grid.scrollTop;
        controls();
        el('#ese-palette').innerHTML=palette();
        el('.ese-grid').scrollTop=top;
        break;
      }
      case 'submit':
        if(confirm(`Submit now? ${answered(attempt)} answered, ${attempt.answers.length-answered(attempt)} blank, ${attempt.flags.length} flagged. Answers will be locked.`))finish();
        else tick();
        break;
    }
  }
  function input(e){
    if(view!=='exam'||e.target.id!=='gate-num')return;
    if(finished(attempt)){finish();return;}
    const v=e.target.value;
    attempt.answers[q-1]=/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v)?v:'';
    e.target.setAttribute('aria-invalid',!!v&&!attempt.answers[q-1]);
    e.target.style.borderColor=v&&!attempt.answers[q-1]?'red':'';
    save();
    el('#ese-answered').textContent=answered(attempt)+' answered · '+attempt.flags.length+' flagged';
    el('.ese-grid [aria-current]').classList.toggle('answered',!!attempt.answers[q-1]);
  }
  function change(e){
    if(e.target.id==='ese-years'){years=Number(e.target.value);library();}
  }
  function leave(){
    clearInterval(interval);
    if(root){
      root.removeEventListener('click',click);
      root.removeEventListener('toggle',expand,true);
      root.removeEventListener('change',change);root.removeEventListener('input',input);
      delete root.dataset.exam;
      root=null;
    }
    attempt=paper=returnLink=null;
    view='library';
  }
  function tab(next,course){
    if(course){
      sub=course==='gate'?'ge':course==='da'?'da':'ec';
      years=count();
    }
    leave();
    section=next;
  }
  function loadIndex(src,name){
    if(window[name])return Promise.resolve(window[name]);
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=src;
      script.onload=()=>window[name]?resolve(window[name]):reject(new Error(name));
      script.onerror=reject;
      document.head.append(script);
    });
  }
  async function open(container,user,toast){
    if(root && account===user && data)return;
    leave();
    root=container;account=user;notify=toast;
    if(!data){
      root.innerHTML='<p role="status">Loading past papers…</p>';
      if(!loading)loading=Promise.all([
        loadIndex('ese/data.js?v=ese-syllabus1','ESE_DATA'),
        loadIndex('ese/gate.js?v=1','GATE_DATA'),
        loadIndex('ese/gate-locations.js?v=2','GATE_LOCATIONS').catch(()=>null)
      ]);
      try{[data]=await loading;}catch{
        loading=null;
        if(root)root.innerHTML='<p>Could not load the index. Reopen Practice to retry.</p>';
        return;
      }
      if(!root || user!==account)return;
    }
    root.addEventListener('click',click);
    root.addEventListener('toggle',expand,true);
    root.addEventListener('change',change);root.addEventListener('input',input);
    library();
  }
  window.ESEPractice={open,leave,tab};
})();
