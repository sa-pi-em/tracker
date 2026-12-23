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

test('ESE references use UPSC first and MADE EASY before GATEFORUM',()=>{
  const get=id=>data.papers.find(p=>p.id===id).forum;
  assert.equal(data.papers.filter(p=>p.key).length,5);
  assert.equal(data.papers.filter(p=>p.forum).length,3);
  assert.deepEqual(data.papers.filter(p=>p.forum).map(p=>p.id).sort(),
    ['2017-gs','2018-ec','2018-gs']);
  for(const p of data.papers){
    assert.ok(!p.provisional);
    assert.equal(scoringKey(p,{key:'A'}),p.key||p.made?.key||p.forum?.key);
    assert.equal([p.key,p.forum,p.made].filter(Boolean).length,1);
    if(p.made){
      assert.equal(p.made.key.length,p.tags.length);
      for(const v of p.made.key)assert.match(v,/^(?:[ABCD](?:\/[ABCD])?|-)$/);
      const nums=p.tags.map((_,i)=>i+1);
      assert.deepEqual(nums.map(n=>solutionNumber(p.made,n)).sort((a,b)=>a-b),nums);
    }
    if(!p.forum)continue;
    assert.equal(new URL(p.forum.url).hostname,'gateforumonline.com');
    assert.equal(p.forum.key.length,p.tags.length);
    const numbered=p.tags.map((_,i)=>i+1);
    assert.deepEqual(numbered.map(q=>solutionNumber(p.forum,q)).sort((x,y)=>x-y),numbered);
  }
  assert.equal(solutionNumber(get('2018-gs'),14),94);
  const made=data.papers.find(p=>p.id==='2024-ec').made;
  assert.equal(solutionNumber(made,47),17);
  assert.equal(made.key[46],'C/D');
  const both={made,forum:get('2018-gs')};
  assert.equal(scoringKey(both),made.key);
  assert.equal(scoringKey({...both,key:'A'}),'A');
  const {comparison}=require('../ese/practice.js');
  const r=comparison(['D'],['C/D'],['A/D']);
  assert.equal(r.score.marks,2);
  assert.deepEqual(r.differences,[]);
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

test('Every ESE mock compares independent AI and reference scores',()=>{
  const {comparison}=require('../ese/practice.js');
  for(const p of data.papers){
    for(const item of p.ai)assert.match(item,/^(?:[ABCD](?:\/[ABCD])?|-)$/);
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

test('ESE priority tags map to all 168 tracker topics in the right paper',()=>{
  require('../syllabus.js');
  const chapters=window.SYLLABI.ese.chapters;
  const groups=Object.entries(data.topics);
  assert.equal(groups.length,22);
  const topics=groups.flatMap(([,v])=>Object.values(v[1]));
  assert.equal(topics.length,168);
  assert.deepEqual(topics.sort(),chapters.flatMap(c=>c.topics).sort());
  for(const p of data.papers){
    for(const code of p.tags)assert.equal(code[0]<'m',p.sub==='ec');
  }
  for(const [id,n,code] of [['2026-ec',112,'cb'],['2025-ec',50,'e1'],['2025-ec',131,'kd'],['2023-gs',66,'o6']]){
    assert.equal(data.papers.find(p=>p.id===id).tags[n-1],code);
  }
});
