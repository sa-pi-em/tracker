'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../syllabus.js');
const {SYLLABI,COMMON_TOPICS}=window;

test('Every comparison links distinct existing tracker items across exams',()=>{
  for(const area of COMMON_TOPICS){
    assert.ok(area.courses.length>=2,area.title);
    assert.equal(new Set(area.rows.map(row=>row.key)).size,area.rows.length,area.title);
    for(const row of area.rows){
      const [course,id,index]=row.key.split(':');
      const chapter=SYLLABI[course].chapters.find(ch=>ch.id===id);
      assert.ok(row.title,area.title);
      assert.equal(chapter.topics[index],row.title,area.title);
      assert.equal(row.course,course);
    }
  }
});

test('General Aptitude maps both GATE papers without merging progress keys',()=>{
  for(const ch of SYLLABI.gate.chapters.filter(ch=>ch.group==='General Aptitude')){
    ch.topics.forEach((title,i)=>{
      const area=COMMON_TOPICS.find(a=>a.rows.some(r=>r.key==='gate:'+ch.id+':'+i));
      assert.ok(area.rows.some(r=>r.key==='da:'+ch.id+':'+i && r.title===title));
    });
  }
});

test('Pairwise comparisons and three-way overlaps include the intended exams',()=>{
  for(const [title,ids] of [
    ['Probability and counting',['gate','da','ese']],
    ['Taylor series',['gate','da']],
    ['Database design',['da','ese']],
    ['Signal-flow graphs',['gate','ese']]
  ]){
    const area=COMMON_TOPICS.find(a=>a.title===title);
    assert.deepEqual(area.courses,ids);
    assert.equal(Boolean(area.note),ids.includes('da') && ids.includes('ese'));
  }
});
