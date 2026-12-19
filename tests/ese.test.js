'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.window={};
require('../ese/data.js');
const data=window.ESE_DATA;
const {ranked,grade,locate,lengthMs}=require('../ese/practice.js');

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
