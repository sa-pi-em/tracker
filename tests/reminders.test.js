'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../supabase/functions/fieldnote-reminders/rules.js');
const { reminders, dayKey, officialEvents } = globalThis.FieldnoteCalendar;
const at = (date, time) => Date.parse(date + 'T' + time + ':00+05:30');
const event = { id:'personal', title:'First round', type:'Interview', date:'2027-01-01', time:'10:00' };

test('IST date rollover swaps the message and its delivery identity', () => {
  const midnight = at(event.date,'00:00');
  assert.equal(dayKey(midnight-1),'2026-12-31');
  const [before] = reminders([event],midnight-1);
  const [today] = reminders([event],midnight);
  assert.equal(before.when,'Tomorrow');
  assert.equal(before.due,at('2026-12-31','09:00'));
  assert.equal(before.until,midnight);
  assert.equal(today.when,'Today');
  assert.notEqual(today.body,before.body);
  assert.notEqual(today.id,before.id);
  assert.deepEqual(reminders([event],at(event.date,event.time)),[]);
  assert.deepEqual(reminders([event],at('2026-12-30','23:59')),[]);
});

test('event types set distinct lead times and positive messages', () => {
  const lead = { Exam:120, Interview:60, 'Mock test':30, Deadline:180, Personal:60, Other:60 };
  const messages = new Set();
  for (const [type,minutes] of Object.entries(lead)) {
    const item = {...event,type};
    const [today] = reminders([item],at(event.date,'07:00'));
    const [before] = reminders([item],at('2026-12-31','17:00'));
    assert.equal(today.due,at(event.date,event.time) - minutes * 60000);
    messages.add(today.body);
    messages.add(before.body);
  }
  assert.equal(messages.size,12);
});

test('early and untimed events stay on the correct day', () => {
  const midnight = at(event.date,'00:00');
  const [early] = reminders([{...event,time:'00:20'}],midnight);
  const [allDay] = reminders([{...event,time:''}],midnight);
  assert.equal(early.due,midnight);
  assert.equal(allDay.due,at(event.date,'08:00'));
  assert.equal(allDay.until,at('2027-01-02','00:00'));
});

test('only one reminder per official exam per day, even with two shifts', () => {
  for (const exam of officialEvents()) {
    const now = at(exam.date,'07:30');
    const [today] = reminders([],now).filter(r=>r.eventId===exam.id);
    assert.equal(today.due,now);
    assert.equal(today.official,true);
    if (exam.id !== 'ese') assert.match(today.timing,/shift/);
  }
  const notices = reminders([],at('2027-02-13','07:30'));
  assert.deepEqual(notices.map(n=>[n.eventId,n.when]),[['gate','Today'],['da','Tomorrow']]);
});

test('duplicate and malformed rows cannot add extra notices or leak event notes', () => {
  const item = {...event, title:'First\nround', note:'Private location'};
  const notices = reminders([null,{},item,item,{...item,id:''}],at(event.date,'09:10'));
  assert.equal(notices.length,1);
  assert.equal(notices[0].title,'First round');
  assert.doesNotMatch(JSON.stringify(notices),/Private location/);
});
