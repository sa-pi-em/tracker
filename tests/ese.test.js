'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.window={};
require('../ese/data.js');
const data=window.ESE_DATA;
const {ranked,grade,locate,lengthMs,scoringKey,solutionNumber}=require('../ese/practice.js');

test('Every year has both papers, numbered scans, complete tags and valid keys',()=>{
  assert.equal(data.papers.length,20);
  for(let year=2017;year<=2026;year++)for(const sub of ['ec','gs']){
    const paper=data.papers.find(p=>p.year===year && p.sub===sub);
    const size=sub==='gs'?100:150;
    assert.equal(paper.tags.length,size);
    assert.equal(lengthMs(paper),size*72000);
    if(paper.key){
      assert.equal(paper.key.length,size);
      assert.match(paper.key,/^[ABCD]+$/);
      assert.ok(paper.source.startsWith('https://web.archive.org/'));
    }
    const image=n=>assert.ok(fs.statSync(path.join(__dirname,'../ese',paper.id,n+'.webp')).size>1000);
    image(0);
    let q=1;
    paper.pages.forEach(([first,mid,...anchors],i)=>{
      image(i+1);
      assert.equal(first,q);
      assert.ok(mid>580 && mid<970);
      for(const y of anchors){
        const tag=paper.tags[q-1];
        assert.ok(data.topics[tag[0]][1][tag]);
        const loc=locate(paper,q++);
        assert.equal(loc.page,i+1);
        assert.equal(loc.right,y<0);
        assert.ok(loc.y>0 && loc.y<2123);
      }
    });
    assert.equal(q,size+1);
  }
});
test('Each ranking accounts for every question exactly once in the selected years',()=>{
  for(const sub of ['ec','gs'])for(const years of [1,3,5,10]){
    const rows=ranked(data,sub,years);
    assert.equal(rows.reduce((n,c)=>n+c.count,0),years*(sub==='ec'?150:100));
    rows.forEach((r,i)=>{
      if(i)assert.ok(r.count<=rows[i-1].count);
      assert.equal([...r.children.values()].reduce((n,t)=>n+t.count,0),r.count);
      for(const year of r.years)assert.ok(year>2026-years);
    });
  }
});
test('Scoring deducts one third, excludes drops, and rounds only the total',()=>{
  assert.deepEqual(grade(['A','B','','D'],'ACD-'),{right:1,wrong:1,skipped:1,dropped:1,marks:1.33});
  assert.equal(grade(['A','A','A'],'DDD').marks,-2);
  for(const p of data.papers.filter(p=>p.key))assert.equal(grade([...p.key],p.key).marks,2*p.tags.length);
});

test('2026 Series A keys match the supplied MADE EASY answers in source order',()=>{
  for(const [sub,set,answers,excluded] of [
    ['gs','D','CDBBACBCBCBABBACBBCDDDBB*CABCAAADDBBCDACCBABBBDCDCABDABDACABABDCBDDDCAAABCBCDDADCDDDDDDADDBCCADDCADA',[85]],
    ['ec','C','AD*CCADCBCBACDDCDBCBCACDCDDBDCAAABCDABBDCBCDCBDADDDBDCAAACBCAADBCDBABBCDDBCBBBBADCCADCBDAACBADCDCABABADADBDADCDABCCCCBAADCBDDDDCBDDACB*CBABBCAAAABABDD',[30,138]]
  ]){
    const paper=data.papers.find(p=>p.id==='2026-'+sub);
    const ref=paper.provisional;
    assert.equal(ref.set,set);
    const key=scoringKey(paper);
    assert.equal(key.length,answers.length);
    const source=[];
    for(let i=0;i<key.length;i++){
      const n=solutionNumber(ref,i+1);
      source[n-1]=key[i];
      assert.ok(Number.isInteger(ref.pages[i]) && ref.pages[i]>=3);
    }
    assert.equal(source.join(''),answers.replaceAll('*','-'));
    assert.deepEqual([...key].flatMap((v,i)=>v==='-'?[i+1]:[]),excluded);
    const result=grade([...key.replaceAll('-','D')],key);
    assert.equal(result.wrong,0);
    assert.equal(result.marks,sub==='gs'?198:296);
    const custom='A'.repeat(key.length);
    assert.equal(scoringKey(paper,{key:custom}),custom);
    assert.equal(scoringKey(paper,{}),key);
    if(sub==='gs'){
      assert.equal(solutionNumber(ref,73),3);
      assert.equal(key[72],'B');
      assert.match(ref.notes[73],/ambigu|possible/);
    }
  }
});

global.window={};
require('../ese/gate.js');
const gate=window.GATE_DATA;
test('GATE papers have complete keys, pages, topics and 100 attainable marks',()=>{
  assert.equal(gate.papers.length,11);
  for(const p of gate.papers){
    for(const list of [p.tags,p.keys,p.pg])assert.equal(list.length,65);
    for(const tag of p.tags)assert.ok(gate.topics[tag[0]][1][tag]);
    for(const page of p.pg)assert.ok(fs.existsSync(path.join(__dirname,'../ese',p.id,page+'.webp')),p.id+' page '+page);
    const answers=p.keys.map(([,k])=>k==='MTA'?'':k.split('|')[0].split(':')[0]);
    assert.equal(grade(answers,p.keys).marks,100);
  }
});
test('GATE accepts alternatives, gives MTA and penalizes only MCQ errors',()=>{
  const keys=[['MCQ','B',2],['MSQ','AD|ACD',2],['NAT','-4:-3|3:4',2],['MCQ','MTA',1]];
  assert.equal(grade(['A','ACD','-4',''],keys).marks,4.33);
  assert.equal(grade(['','A','5',''],keys).marks,1);
});

test('2023–25 GS exclusions and alternative answers',()=>{
  for(const [year,excluded] of [[2023,78],[2024,44],[2025,34]]){
    const p=data.papers.find(p=>p.id===year+'-gs');
    const key=scoringKey(p);
    assert.equal(key.length,100);
    assert.equal(key[excluded-1],'-');
    const answers=[...key].map(x=>x[0]);
    assert.equal(grade(answers,key).marks,198);
    if(year===2024){
      for(const [value,marks] of [['B',198],['D',198],['A',195.33],['',196]]){
        answers[23]=value;
        assert.equal(grade(answers,key).marks,marks);
      }
    }
    if(year===2025)assert.equal(solutionNumber(p.provisional,34),94);
  }
});

test('Every ESE mock compares independent AI and reference scores',()=>{
  const {comparison}=require('../ese/practice.js');
  for(const p of data.papers){
    assert.match(p.ai,/^[ABCD-]+$/);
    assert.equal(p.ai.length,p.tags.length);
    const blank=Array(p.tags.length).fill('');
    const {score,differences}=comparison(blank,undefined,p.ai);
    assert.equal(score.marks,0);
    assert.deepEqual(differences,[]);
    assert.equal(score.skipped+score.dropped,p.tags.length);
  }
  const result=comparison(['B','A','D','C'],['B/D','C','-','A'],'DAB-');
  assert.deepEqual(result.differences,[2]);
  assert.equal(result.score.marks,0.67);
});
