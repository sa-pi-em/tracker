// Shared by the static tracker and the scheduled function. All calendar times are IST.
(() => {
  'use strict';
  const GATE_SCHEDULE = 'https://gate2027.iitm.ac.in/examination_schedule';
  const GATE_SHIFTS = [
    {start:'09:30', end:'12:30'},
    {start:'14:30', end:'17:30'}
  ];
  const EXAMS = {
    ese: {
      date:'2027-01-31', label:'UPSC ESE Prelims',
      url:'https://upsc.gov.in/uploads/2026/11/TT-ESEP-2027-Engl-101126.pdf',
      slots:[{label:'Paper I', start:'09:30', end:'11:30'}, {label:'Paper II', start:'14:00', end:'17:00'}]
    },
    gate: {
      date:'2027-02-13', label:'GATE EC', url:GATE_SCHEDULE,
      slots:GATE_SHIFTS.map((shift,i)=>({...shift, label:'EC'+(i+1)}))
    },
    da: {
      date:'2027-02-14', label:'GATE DA', url:GATE_SCHEDULE,
      slots:GATE_SHIFTS.map((shift,i)=>({...shift, label:'DA'+(i+1)}))
    }
  };

  const rules = {
    Exam: [120,
      'Pack your ID and admit card tonight. You’ve done the work. Give yourself a good night’s sleep.',
      'Take a breath before you start. One question at a time. You’re ready for this.'],
    Interview: [60,
      'Think of one project you’re proud of. Tomorrow you get to tell its story.',
      'You earned this conversation. Take your time, listen closely and let them see how you think.'],
    'Mock test': [30,
      'Tomorrow is a practice run. Pick one thing you want to try and give it a fair shot.',
      'Settle in and try your exam strategy. Every question you learn from today counts.'],
    Deadline: [180,
      'Give yourself a little breathing room. Get the final files together today and tomorrow will feel lighter.',
      'You’re on the home stretch. Give it a final check, submit it and save your confirmation.'],
    Personal: [60,
      'Make a little room for tomorrow. Your time outside the syllabus matters too.',
      'Today is yours, too. Give yourself time to get ready and be present.'],
    Other: [60,
      'A little prep tonight will make tomorrow easier. You’ve got this.',
      'You made time for this. Take a breath and enjoy getting it done.'],
    GATE: [120,
      'Check the shift and centre on your admit card, then pack your ID. Trust your preparation.',
      'Follow your admit card for your shift and reporting time. Find your rhythm with a question you know.'],
    UPSC: [120,
      'Check your centre and pack for both papers. You’ve put in the hours. Rest well tonight.',
      'Two papers, one question at a time. Take a proper break between papers and start the second afresh.']
  };

  const DAY = 86400000;
  const dayKey = (now = Date.now()) => new Date(now + 330 * 60000).toISOString().slice(0, 10);
  const at = (date, time) => Date.parse(date + 'T' + time + ':00+05:30');
  const types = ['Exam','Interview','Mock test','Deadline','Personal','Other'];

  function officialEvents() {
    return Object.entries(EXAMS).map(([id, exam]) => ({
      id, date: exam.date, title: exam.label, type: id === 'ese' ? 'UPSC' : 'GATE · Tentative',
      time: '', order: exam.slots[0].start, url: exam.url,
      note: exam.slots.map(s => s.label + ' ' + s.start + '–' + s.end).join(' · ') + ' IST'
    }));
  }

  // Treat synced records as untrusted. Only the built-in schedule can mark a GATE shift.
  function reminders(events, now = Date.now()) {
    const today = dayKey(now), tomorrow = dayKey(now + DAY);
    const out = new Map();
    function include(event, official) {
      if (!event || (event.date !== today && event.date !== tomorrow)) return;
      if (typeof event.id !== 'string' || !event.id || typeof event.title !== 'string') return;
      const title = event.title.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, 80);
      if (!title) return;
      const time = official ? event.order : typeof event.time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(event.time) ? event.time : '';
      const kind = official ? (event.id === 'ese' ? 'UPSC' : 'GATE') : types.includes(event.type) ? event.type : 'Other';
      const [lead, before, onDay] = rules[kind];
      const next = event.date === tomorrow, midnight = at(event.date, '00:00');
      const start = time ? at(event.date, time) : midnight + DAY;
      const until = next ? midnight : start;
      if (now >= until) return;
      const due = next ? at(today,'09:00') : time ? Math.max(midnight, start - lead * 60000) : at(today,'08:00');
      const id = [official ? 'exam' : 'own',event.id.slice(0,120),event.date,next ? 'before' : 'day'].join('|');
      const when = next ? 'Tomorrow' : 'Today';
      const timing = kind === 'GATE' ? 'Check your shift' : time ? time + ' IST' : '';
      out.set(id, {id, eventId:event.id, official, date:event.date, title, when, timing, body:next ? before : onDay, due, until});
    }
    officialEvents().forEach(e => include(e,true));
    if (Array.isArray(events)) events.forEach(e => include(e,false));
    return [...out.values()].sort((a,b) => a.due - b.due || a.until - b.until);
  }

  globalThis.FieldnoteCalendar = { EXAMS, types, dayKey, officialEvents, reminders };
})();
