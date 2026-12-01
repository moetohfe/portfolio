/* ===== Circuit Academy · platform layer =====
   Sits on top of the 3D lab (app3d.js exposes window.CS). Modules:
   store (progress: browser + the viewer's private cloud doc) · router + pages · lesson runner (checks the live
   simulation) · action log · AI tutor (Claude via the artifact `sample` capability) · command palette · onboarding */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const { TRACKS, LESSONS, GLOSSARY } = window.CURRICULUM;
const CS = window.CS;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const trackOf = id => TRACKS.find(t => t.id === id);
const lessonById = id => LESSONS.find(l => l.id === id);
const lessonIndex = l => LESSONS.indexOf(l);
const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO = {
  bolt: SV('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'), spark: SV('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  arrow: SV('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'), stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  check: SV('<path d="m5 12 5 5L20 7"/>'), cube: SV('<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>'), chat: SV('<path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6A8 8 0 1 1 21 12z"/>'),
  flask: SV('<path d="M9 3h6"/><path d="M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/>'), target: SV('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  reset: SV('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'), bulb: SV('<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>'),
  search: SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'), book: SV('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>'),
};
const fmtAgo = t => { const s = (Date.now() - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; const d = Math.round(s / 86400); return d === 1 ? 'yesterday' : d + ' days ago'; };
const today = () => new Date().toISOString().slice(0, 10);

/* =====================================================================
   STORE · progress lives in this browser and, inside Claude, in the viewer's
   private document data/users/<id>/academy (only they can read it)
   ===================================================================== */
const KEY = 'circuit-academy-v1';
const blank = () => ({ v: 1, name: '', level: '', style: 'balanced', onboarded: false, lessons: {}, xp: 0, events: [], days: [], chats: {}, notes: [], plan: null, lab: null, updated: 0 });
let P = blank();
try { const raw = localStorage.getItem(KEY); if (raw) P = Object.assign(blank(), JSON.parse(raw)); } catch (e) {}
const store = { mode: 'local', ref: null, writing: false, again: false, timer: 0 };
function save() {
  P.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {}
  if (store.ref) { clearTimeout(store.timer); store.timer = setTimeout(pushCloud, 1500); }
}
async function pushCloud() {
  if (!store.ref) return; if (store.writing) { store.again = true; return; }
  store.writing = true;
  try { await store.ref.set(JSON.parse(JSON.stringify(P))); store.mode = 'cloud'; }
  catch (e) { if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted')) { store.ref = null; store.mode = 'local'; } }
  store.writing = false; syncDot();
  if (store.again) { store.again = false; pushCloud(); }
}
async function initCloud() {
  if (!(window.claude && window.claude.use)) { syncDot(); return; }
  try {
    const [user, db] = await Promise.all([window.claude.use('user'), window.claude.use('db')]);
    if (!user || !db) { syncDot(); return; }
    const uid = await user.id(); if (!uid) { syncDot(); return; }
    const ref = db.doc('data/users/' + uid + '/academy');
    const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 10000))]);
    store.ref = ref;
    if (snap.exists) { const d = snap.data(); if ((d.updated || 0) > (P.updated || 0)) { P = Object.assign(blank(), JSON.parse(JSON.stringify(d))); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} route(true); } else pushCloud(); }
    else pushCloud();
    store.mode = 'cloud';
  } catch (e) { store.mode = 'local'; }
  syncDot();
}
function syncDot() { const d = $('#sync'); if (!d) return; d.className = 'sync ' + (store.mode === 'cloud' ? 'cloud' : 'local'); d.title = store.mode === 'cloud' ? 'Progress saved to your Claude account' : 'Progress saved in this browser'; $('#who').firstChild.textContent = (P.name || '?').trim().charAt(0).toUpperCase() || '?'; }

function logEvent(type, msg) {
  P.events.unshift({ t: Date.now(), type, msg }); P.events.length = Math.min(P.events.length, 80);
  const d = today(); if (!P.days.includes(d)) { P.days.push(d); P.days = P.days.slice(-120); }
  save();
}
function note(kind, text) { P.notes.unshift({ t: Date.now(), kind, text }); P.notes.length = Math.min(P.notes.length, 24); save(); }
function streak() { let n = 0; const set = new Set(P.days); const d = new Date(); if (!set.has(today())) d.setDate(d.getDate() - 1); while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); } return n; }
const LP = id => (P.lessons[id] = P.lessons[id] || { steps: [], answers: [], done: false, hints: 0, started: Date.now() });
const stepsDone = l => (P.lessons[l.id]?.steps || []).filter(Boolean).length;
const lessonDone = l => !!P.lessons[l.id]?.done;
const quizScore = l => { const a = P.lessons[l.id]?.answers || []; return { right: a.filter((x, i) => x === l.quiz[i].a).length, answered: a.filter(x => x != null).length, total: l.quiz.length }; };
function stats() {
  const done = LESSONS.filter(lessonDone).length; let qr = 0, qa = 0;
  LESSONS.forEach(l => { const s = quizScore(l); qr += s.right; qa += s.answered; });
  return { done, xp: P.xp, streak: streak(), acc: qa ? Math.round(100 * qr / qa) : null };
}
function nextLesson() {
  const inProg = LESSONS.find(l => !lessonDone(l) && P.lessons[l.id] && (stepsDone(l) > 0));
  return inProg || LESSONS.find(l => !lessonDone(l)) || null;
}

/* =====================================================================
   ROUTER
   ===================================================================== */
let active = null;          // active lesson object, or null in the free lab
let labEntered = false;
let curRoute = '';
function parse() {   // claude.ai links only carry plain #name anchors: #home, #lab, #lab-<lesson or challenge id>, #tools-led …
  const h = location.hash || '';
  if (/^#c-[a-z2-7]+$/.test(h)) return { r: 'lab', id: null, share: true };
  const m = h.match(/^#([a-z]+)(?:-([a-z0-9-]+))?$/);
  return m && (VIEWS[m[1]] || m[1] === 'lab') ? { r: m[1], id: m[2] || null } : { r: 'home', id: null };
}
function go(path) { if (location.hash === path) route(true); else location.hash = path; }
function route(force) {
  const p = parse(); const key = p.r + '/' + (p.id || '');
  if (!force && key === curRoute) return; curRoute = key;
  $$('.rail a').forEach(a => a.classList.toggle('on', a.dataset.r === p.r));
  if (CS.leaveHome) { const f = CS.leaveHome; CS.leaveHome = null; try { f(); } catch (e) { console.error(e); } }
  CS.mirror = null; CS.preRender = null;
  if (p.r === 'lab') {
    const wasPage = !$('#page').hidden;
    $('#page').hidden = true; CS.hidden = false;
    if (wasPage) { const ws = $('#ws'); ws.classList.remove('enter'); void ws.offsetWidth; ws.classList.add('enter'); setTimeout(() => ws.classList.remove('enter'), 900); }
    whenReady(() => { enterLab(p.id); setTimeout(() => CS.S3D.resize(), 30); });
    document.title = (p.id && lessonById(p.id) ? lessonById(p.id).title + ' · ' : /^ch-/.test(p.id || '') ? 'Challenge · ' : 'Lab · ') + 'Circuit Academy';
    return;
  }
  CS.hidden = true;
  const pg = $('#page'); pg.hidden = false; pg.scrollTop = 0;
  (VIEWS[p.r] || viewHome)(pg);
  const TT = { learn: 'Course', progress: 'Progress', preferences: 'Settings', tools: 'Engineering tools', challenges: 'Challenges', studio: 'Arduino Studio' };
  document.title = (TT[p.r] ? TT[p.r] + ' · ' : '') + 'Circuit Academy · learn electronics in 3D';
}
addEventListener('hashchange', () => route());
const VIEWS = {};   // filled below (home, learn, progress, settings) and by tools.js (tools, challenges)
function whenReady(fn) { if (CS.ready) fn(); else addEventListener('cs-ready', fn, { once: true }); }

/* =====================================================================
   LAB ↔ LESSONS
   ===================================================================== */
const snapCircuit = () => CS.S.comps.map(CS.strip);
function persistCircuit() {
  if (challenge) return;
  const list = snapCircuit();
  if (active) LP(active.id).circuit = list; else P.lab = list;
}
let challenge = null, labKey = null;
function enterLab(id) {
  const key = id || '';
  if (labEntered && key === labKey) { renderLesson(); return; }
  if (labEntered) persistCircuit();
  labEntered = true; labKey = key;
  const isCh = /^ch-/.test(key);
  challenge = isCh && window.CHALLENGES ? window.CHALLENGES.make(key) : null;
  if (isCh && !challenge) toastP('That challenge link isn’t valid, so here’s the free lab');
  const L = !isCh && id ? lessonById(id) : null;
  active = L;
  if (challenge) {
    loadCircuit(challenge.start(CS.LOOP), null); cinematic(); setTab('lesson');
    challenge.t0 = Date.now(); P.ch = P.ch || { solved: 0, tried: 0, streak: 0, best: 0, byType: {}, log: [] }; P.ch.tried++;
  } else if (L) {
    const lp = LP(L.id);
    const parts = lp.circuit && lp.circuit.length ? lp.circuit : L.start(CS.LOOP);
    loadCircuit(parts, L); cinematic();
    if (!lp.opened) { lp.opened = Date.now(); logEvent('start', `Started “${L.title}”`); }
    setTab('lesson');
  } else {
    if (P.lab && P.lab.length && !parse().share) loadCircuit(P.lab, null);
    setTab(window.innerWidth > 900 ? 'lesson' : 'insp');
  }
  save(); renderLesson(); renderChat(); renderQuick(); renderStrip(); headerProg();
}
// open a circuit (from Tools, examples…) in the free lab, with the assembly animation
function openInLab(parts, msg) {
  P.lab = JSON.parse(JSON.stringify(parts)); save();
  if (parse().r === 'lab' && !parse().id && labEntered) { loadCircuit(P.lab, null); cinematic(); }
  else { labKey = '#pending'; go('#lab'); }
  if (msg) setTimeout(() => CS.toast(msg), 600);
}
function loadCircuit(parts, L) {
  CS.commit(); CS.load(JSON.parse(JSON.stringify(parts)));
  CS.setSpeed(L && L.speed ? L.speed : 1);
  CS.S3D.fit(CS.S.comps);
  if (L && L.sel) { const m = String(L.sel).match(/^([A-Z])(\d*)$/); const list = CS.S.comps.filter(c => c.t === m[1]); const c = list[(+m[2] || 1) - 1]; CS.select(c ? c.id : null); }
  else CS.select(null);
  resetActions();
}
function cinematic() {
  const S3 = CS.S3D; S3.assemble();
  if (S3.settings.reduced) return;
  const c = S3.CAM.cur, g = S3.CAM.goal; Object.assign(c, { ...g, r: g.r * 1.55, th: g.th - 0.9, ph: Math.max(0.5, g.ph - 0.35) });
}
function resetLessonCircuit() {
  if (!active) return; CS.commit(); loadCircuit(active.start(CS.LOOP), active); CS.toast('Lesson circuit restored (Ctrl+Z to undo)');
}
function restartLesson() {
  if (!active) return; const lp = LP(active.id); lp.steps = []; lp.answers = []; lp.done = false; lp.circuit = null; save();
  loadCircuit(active.start(CS.LOOP), active); renderLesson(); CS.toast('Lesson restarted');
}

/* ---------- live context (what the step checks and the tutor see) ---------- */
function ctx() {
  const names = CS.names(), nm = new Map(); CS.S.comps.forEach(c => nm.set(names[c.id], c));
  const sel = CS.byId(CS.S.sel);
  return { S: CS.S, all: t => CS.S.comps.filter(c => c.t === t), first: t => CS.S.comps.find(c => c.t === t), I: c => Math.abs(c?.I || 0), V: c => Math.abs(c?.V || 0), byName: n => nm.get(n), selT: () => sel ? sel.t : null };
}
let tickN = 0;
CS.onFrame = () => {
  if (CS.hidden) return; tickN++;
  if (active) checkStep(); else if (challenge && !challenge.solved) checkChallenge();
  if (tickN % 4 === 0) trackActions();
  if (tickN % 12 === 0) { const s = JSON.stringify(snapCircuit()); if (s !== lastSaved) { lastSaved = s; persistCircuit(); save(); } }
};
let lastSaved = '';
function checkChallenge() {
  if (!CS.S.ok) return; let pass = false; try { pass = !!challenge.check(ctx()); } catch (e) {}
  if (!pass) return;
  const ch = challenge; ch.solved = true; const secs = Math.round((Date.now() - ch.t0) / 1000);
  const st = P.ch; st.solved++; st.streak++; st.best = Math.max(st.best, st.streak);
  st.byType[ch.type] = (st.byType[ch.type] || 0) + 1; st.log.unshift({ t: Date.now(), id: ch.id, title: ch.title, secs }); st.log.length = Math.min(st.log.length, 30);
  P.xp += ch.xp; ch.secs = secs;
  logEvent('done', `Solved challenge: ${ch.title} (${ch.diffLabel}, ${secs}s)`);
  celebrate(`Challenge solved · +${ch.xp} XP`); renderLesson();
}
function curStepIdx(L) { const st = LP(L.id).steps; for (let i = 0; i < L.steps.length; i++) if (!st[i]) return i; return L.steps.length; }
function checkStep() {
  const L = active, i = curStepIdx(L); if (i >= L.steps.length || !CS.S.ok) return;
  let pass = false; try { pass = !!L.steps[i].check(ctx()); } catch (e) { pass = false; }
  if (!pass) return;
  LP(L.id).steps[i] = true; P.xp += 10; setTimeout(() => { renderStrip(); headerProg(); }, 50);
  logEvent('step', `${L.title}: step ${i + 1} complete`);
  celebrate(i + 1 < L.steps.length ? `Step ${i + 1} complete · +10 XP` : 'All lab steps complete · quiz unlocked');
  renderLesson(); renderQuick();
}
function celebrate(t) {
  $$('.celebrate').forEach(n => n.remove());
  const n = document.createElement('div'); n.className = 'celebrate'; n.innerHTML = ICO.check.replace('<svg', '<svg width="16" height="16"') + esc(t);
  document.body.appendChild(n); setTimeout(() => n.remove(), 2600);
}

/* ---------- lesson pane ---------- */
function renderLesson() {
  const box = $('#lessonBody'); if (!box) return;
  if (challenge) { box.innerHTML = challengePane(); box.classList.toggle('stagger', box.dataset.lid !== challenge.id); box.dataset.lid = challenge.id; return; }
  if (!active) { box.innerHTML = freePane(); box.classList.add('stagger'); return; }
  box.classList.toggle('stagger', box.dataset.lid !== active.id); box.dataset.lid = active.id;
  const L = active, lp = LP(L.id), tr = trackOf(L.track), ci = curStepIdx(L), allSteps = ci >= L.steps.length;
  const segs = L.steps.map((_, i) => `<i class="${lp.steps[i] ? 'd' : i === ci ? 'c' : ''}"></i>`).join('') + `<i class="${lp.done ? 'd' : allSteps ? 'c' : ''}"></i>`;
  const idx = LESSONS.filter(x => x.track === L.track).indexOf(L) + 1, tot = LESSONS.filter(x => x.track === L.track).length;
  box.innerHTML = `
    <div class="lp-top"><a href="#learn">${esc(tr.title)} · ${idx} of ${tot}</a><span>${L.mins} min · ${L.level}</span></div>
    <div class="lp-title">${esc(L.title)}</div>
    <div class="lp-concept">${L.concept}</div>
    ${L.formula.map(f => `<div class="formula">${esc(f)}</div>`).join('')}
    <div class="lp-prog" aria-label="Lesson progress">${segs}</div>
    <div class="ctitle">Lab steps<span>${stepsDone(L)}/${L.steps.length}</span></div>
    <div class="steps">${L.steps.map((s, i) => stepHTML(L, s, i, ci, lp)).join('')}</div>
    ${allSteps ? quizHTML(L, lp) : `<div class="qq" style="margin-top:12px;opacity:.6"><h5 style="margin:0">Quiz · ${L.quiz.length} questions</h5><div class="qwhy">Unlocks when every lab step is complete.</div></div>`}
    <div style="display:flex;gap:6px;margin-top:14px;flex-wrap:wrap"><button class="lbtn" data-a="resetc">${ICO.reset.replace('<svg', '<svg width="13" height="13"')}Reset circuit</button><button class="lbtn" data-a="restart">Restart lesson</button></div>`;
}
function stepHTML(L, s, i, ci, lp) {
  const done = !!lp.steps[i], cur = i === ci, shown = (lp.hintShown || [])[i];
  return `<div class="step ${done ? 'done' : cur ? 'cur' : 'lock'}"><span class="n">${done ? '✓' : i + 1}</span><div>${esc(s.text)}
    ${cur ? `${shown ? `<div class="hint">${esc(s.hint)}</div>` : ''}<div class="wait"><i></i>Watching the live simulation…</div>
    <div class="sacts">${shown ? '' : `<button class="lbtn" data-a="hint" data-i="${i}">${ICO.bulb.replace('<svg', '<svg width="13" height="13"')}Show hint</button>`}<button class="lbtn" data-a="askstep">${ICO.chat.replace('<svg', '<svg width="13" height="13"')}Ask the tutor</button></div>` : ''}</div></div>`;
}
function quizHTML(L, lp) {
  const sc = quizScore(L);
  const qs = L.quiz.map((q, qi) => {
    const a = lp.answers[qi];
    return `<div class="qq"><h5>${qi + 1}. ${esc(q.q)}</h5>${q.o.map((o, oi) => `<button class="qo ${a != null ? (oi === q.a ? 'ok' : oi === a ? 'bad' : '') : ''}" data-q="${qi}" data-o="${oi}" ${a != null ? 'disabled' : ''}>${esc(o)}</button>`).join('')}${a != null ? `<div class="qwhy">${a === q.a ? 'Correct. ' : 'Not quite. '}${esc(q.why)}</div>` : ''}</div>`;
  }).join('');
  const nx = LESSONS[lessonIndex(L) + 1];
  const fin = lp.done ? `<div class="done-card"><div style="color:var(--green)">${ICO.check.replace('<svg', '<svg width="26" height="26"')}</div><h4>Lesson complete</h4><p>Quiz ${sc.right}/${sc.total} · ${stepsDone(L)} lab steps verified by the simulation</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${nx ? `<button class="lbtn pri" data-a="next">Next: ${esc(nx.title)}</button>` : `<a class="lbtn pri" href="#progress" style="text-decoration:none">View your progress</a>`}<button class="lbtn" data-a="retake">Retake quiz</button></div></div>` : '';
  return `<div class="quiz"><div class="ctitle">Check your understanding<span>${sc.answered}/${sc.total}</span></div>${qs}${fin}</div>`;
}
function challengePane() {
  const ch = challenge, st = P.ch || { streak: 0, solved: 0 };
  return `<div class="lp-top"><a href="#challenges">Challenge · ${esc(ch.typeLabel)}</a><span>${esc(ch.diffLabel)} · +${ch.xp} XP</span></div>
    <div class="lp-title">${esc(ch.title)}</div>
    <div class="lp-concept"><p>${ch.brief}</p></div>
    <div class="ctitle">Target<span>checked live</span></div>
    <div class="steps"><div class="step ${ch.solved ? 'done' : 'cur'}"><span class="n">${ch.solved ? '✓' : '1'}</span><div>${ch.target}
      ${ch.solved ? '' : `${ch.hintShown ? `<div class="hint">${ch.hint}</div>` : ''}<div class="wait"><i></i>Watching the live simulation…</div><div class="sacts">${ch.hintShown ? '' : `<button class="lbtn" data-a="chhint">${ICO.bulb.replace('<svg', '<svg width="13" height="13"')}Show hint</button>`}<button class="lbtn" data-a="askstep">${ICO.chat.replace('<svg', '<svg width="13" height="13"')}Ask the tutor</button></div>`}</div></div></div>
    ${ch.solved ? `<div class="done-card"><div style="color:var(--green)">${ICO.check.replace('<svg', '<svg width="26" height="26"')}</div><h4>Solved in ${ch.secs}s</h4><p>Streak ${st.streak} · ${st.solved} challenges solved in total</p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="lbtn pri" data-a="chnext">Next challenge</button><button class="lbtn" data-a="chcopy">Copy challenge link</button></div></div>` : `<div style="display:flex;gap:6px;margin-top:14px;flex-wrap:wrap"><button class="lbtn" data-a="chreset">${ICO.reset.replace('<svg', '<svg width="13" height="13"')}Reset circuit</button><button class="lbtn" data-a="chskip">Skip · new challenge</button><button class="lbtn" data-a="chcopy">Copy link</button></div>`}
    <p class="qwhy" style="margin-top:12px">Each challenge has its own link, so you can send the exact same problem to a friend.</p>`;
}
function freePane() {
  const nx = nextLesson();
  return `<div class="free"><div class="eyebrow" style="margin-bottom:6px">Free lab</div><h4>Build anything</h4><p>Everything here runs on the same simulation as the lessons. Drag parts from the library, click them to edit values, and ask the AI tutor about what you build.</p>
    ${nx ? `<div class="qq"><div class="qwhy" style="margin:0 0 4px">Recommended next</div><h5 style="margin-bottom:8px">${esc(nx.title)}</h5><a class="lbtn pri" href="#lab-${nx.id}" style="text-decoration:none">Start lesson</a></div>` : ''}
    <div class="ctitle" style="margin-top:14px">Load an example</div>
    ${CS.EXAMPLES.map((e, i) => `<button class="qo" data-a="ex" data-i="${i}"><b style="color:var(--text)">${esc(e.title)}</b><br><span style="font-size:11.5px">${esc(e.desc)}</span></button>`).join('')}</div>`;
}
$('#lessonBody').addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-q]'); if (!b) return;
  if (b.dataset.q != null) return answerQuiz(+b.dataset.q, +b.dataset.o);
  const a = b.dataset.a;
  if (a === 'hint') { const lp = LP(active.id); lp.hintShown = lp.hintShown || []; lp.hintShown[+b.dataset.i] = true; lp.hints = (lp.hints || 0) + 1; note('hint', `Needed a hint on “${active.title}” step ${+b.dataset.i + 1}`); renderLesson(); }
  else if (a === 'askstep') { setTab('tutor'); send('I’m stuck on the current step. Give me a hint that helps me work it out myself.', { label: 'Hint for this step' }); }
  else if (a === 'resetc') resetLessonCircuit();
  else if (a === 'restart') confirmBox('Restart this lesson?', 'Your step progress and quiz answers for this lesson will be cleared and the starting circuit restored.', 'Restart', restartLesson);
  else if (a === 'next') { const nx = LESSONS[lessonIndex(active) + 1]; if (nx) go('#lab-' + nx.id); }
  else if (a === 'retake') { const lp = LP(active.id); lp.answers = []; save(); renderLesson(); }
  else if (a === 'ex') { CS.loadExample(+b.dataset.i); resetActions(); }
  else if (a === 'chhint') { challenge.hintShown = true; note('hint', `Needed a hint on challenge “${challenge.title}”`); renderLesson(); }
  else if (a === 'chreset') { CS.commit(); loadCircuit(challenge.start(CS.LOOP), null); CS.toast('Challenge circuit restored'); }
  else if (a === 'chnext' || a === 'chskip') { if (a === 'chskip' && P.ch) { P.ch.streak = 0; save(); } go('#lab-' + window.CHALLENGES.random(challenge.type, challenge.diff)); }
  else if (a === 'chcopy') { const url = location.href.split('#')[0] + '#lab-' + challenge.id; (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => CS.toast('Challenge link copied'), () => CS.toast(url)); }
});
function answerQuiz(qi, oi) {
  const L = active, lp = LP(L.id); if (lp.answers[qi] != null) return;
  lp.answers[qi] = oi; const q = L.quiz[qi];
  if (oi === q.a) P.xp += 5; else note('quiz', `Missed “${q.q}” in ${L.title} (chose “${q.o[oi]}”)`);
  if (L.quiz.every((_, i) => lp.answers[i] != null) && !lp.done) {
    lp.done = true; lp.completed = Date.now(); P.xp += 50; const sc = quizScore(L);
    logEvent('done', `Completed “${L.title}” · quiz ${sc.right}/${sc.total}`); celebrate(`Lesson complete · +50 XP`);
  }
  save(); renderLesson();
}

/* ---------- action log: what the learner changed, diffed from the live circuit ---------- */
let prevParts = null, actions = [];
function resetActions() { prevParts = null; }
function trackActions() {
  const names = CS.names(), cur = new Map();
  CS.S.comps.forEach(c => { if (c.t !== 'W') cur.set(c.id, { t: c.t, v: c.v, on: !!c.on, color: c.color, burnt: !!c.burnt, n: names[c.id] }); });
  if (!prevParts) { prevParts = cur; return; }
  const E = CS.eng, unit = { R: 'Ω', C: 'F', L: 'H', V: 'V' };
  cur.forEach((c, id) => {
    const p = prevParts.get(id);
    if (!p) return push(`added ${c.n}${c.v != null && unit[c.t] ? ' (' + E(c.v, unit[c.t]) + ')' : ''}`);
    if (c.v !== p.v && unit[c.t]) push(`changed ${c.n} from ${E(p.v, unit[c.t])} to ${E(c.v, unit[c.t])}`);
    if (c.on !== p.on && c.t === 'S') push(`${c.on ? 'closed' : 'opened'} ${c.n}`);
    if (c.color !== p.color && c.t === 'D') push(`set ${c.n} color to ${c.color}`);
    if (c.burnt && !p.burnt) { push(`${c.n} burned out`); note('burnt', `${c.n} burned out${active ? ' in “' + active.title + '”' : ''}`); }
  });
  prevParts.forEach((p, id) => { if (!cur.has(id)) push(`removed ${p.n}`); });
  prevParts = cur;
  function push(s) { actions.push({ t: Date.now(), s }); if (actions.length > 14) actions.shift(); }
}

/* =====================================================================
   AI TUTOR · real Claude calls through the artifact `sample` capability,
   on the viewer's own account. Unavailable outside Claude → said plainly.
   ===================================================================== */
const T = { fn: undefined, busy: false, ctl: null, status: 'checking' };
async function initTutor() {
  if (!(window.claude && window.claude.use)) { T.status = 'off'; renderChat(); renderQuick(); return; }
  try { T.fn = await window.claude.use('sample'); } catch (e) { T.fn = null; }
  T.status = T.fn ? 'ready' : 'off'; renderChat(); renderQuick();
}
const chatKey = () => active ? active.id : challenge ? 'challenge' : 'lab';
const chatList = () => (P.chats[chatKey()] = P.chats[chatKey()] || []);

function nodesAndNetlist() {
  // group endpoints into electrical nodes (wires and closed switches merge points) for a readable netlist
  const parent = {}, f = k => (parent[k] ??= k, parent[k] === k ? k : (parent[k] = f(parent[k]))), u = (a, b) => { parent[f(a)] = f(b); };
  const pt = (x, y) => x + ',' + y, comps = CS.S.comps;
  comps.forEach(c => { f(pt(c.x1, c.y1)); if (c.t !== 'G') f(pt(c.x2, c.y2)); if (c.t === 'W') u(pt(c.x1, c.y1), pt(c.x2, c.y2)); });
  const g = comps.find(c => c.t === 'G'), ids = {}; let n = 1;
  if (g) ids[f(pt(g.x1, g.y1))] = 'GND';
  const nid = k => ids[f(k)] ??= 'N' + n++;
  return c => c.t === 'G' ? nid(pt(c.x1, c.y1)) : [nid(pt(c.x1, c.y1)), nid(pt(c.x2, c.y2))];
}
function labState() {
  const S = CS.S, E = CS.eng, names = CS.names(), node = nodesAndNetlist();
  const lines = S.comps.filter(c => c.t !== 'W' && c.t !== 'G').map(c => {
    const nm = names[c.id], [a, b] = node(c), V = Math.abs(c.V || 0), I = Math.abs(c.I || 0);
    switch (c.t) {
      case 'V': return `- ${nm}: battery ${E(c.v, 'V')}, + at ${b}, − at ${a}, supplying ${E(I, 'A')}`;
      case 'R': return `- ${nm}: resistor ${E(c.v, 'Ω')} between ${a} and ${b}: ${E(V, 'V')} across, ${E(I, 'A')}, ${E(V * I, 'W')}`;
      case 'D': return `- ${nm}: ${c.color} LED (V_f ${CS.ENG.LED_VF[c.color || 'red']} V) anode ${a} → cathode ${b}: ${c.burnt ? 'BURNED OUT (open)' : `${E(V, 'V')} across, ${E(I, 'A')}${I > 0.002 ? ' (lit)' : ' (dark)'}`}`;
      case 'C': return `- ${nm}: capacitor ${E(c.v, 'F')} between ${a} and ${b}: ${E(V, 'V')}, current ${E(I, 'A')}, charge ${E(c.v * V, 'C')}`;
      case 'L': return `- ${nm}: inductor ${E(c.v, 'H')} between ${a} and ${b}: current ${E(I, 'A')}, energy ${E(0.5 * c.v * I * I, 'J')}`;
      case 'S': return `- ${nm}: switch between ${a} and ${b}: ${c.on ? 'closed' : 'OPEN'}`;
    }
    return `- ${nm}`;
  });
  const wires = S.comps.filter(c => c.t === 'W').length, warn = CS.warnList().map(w => '- ' + w[2]);
  const sel = CS.byId(S.sel), L = active;
  let lesson = 'Free lab (no lesson active).';
  if (challenge) lesson = `Design challenge “${challenge.title}” (${challenge.diffLabel}). Target: ${challenge.target.replace(/<[^>]+>/g, '')}. ${challenge.solved ? 'Already solved.' : 'Not solved yet; the app checks it automatically.'} Coach the learner; don't give the final values unless they ask.`;
  if (L) { const ci = curStepIdx(L); lesson = `Lesson “${L.title}” (${trackOf(L.track).title}). ` + (ci < L.steps.length ? `Current step ${ci + 1}/${L.steps.length}: “${L.steps[ci].text}” (the app checks it automatically against the simulation; its built-in hint is: “${L.steps[ci].hint}”).` : `All lab steps done; learner is on the quiz.`); }
  return `LAB STATE at simulated t = ${E(S.t, 's')}, speed ${S.speed}×, ${S.running ? 'running' : 'paused'}, solver ${S.ok ? 'OK' : 'FAILED (unsolvable circuit)'}
${lesson}
Parts (${wires} wires not listed; GND = ground node):
${lines.join('\n') || '- (board is empty)'}
Selected part: ${sel ? names[sel.id] : 'none'}
Safety warnings: ${warn.length ? '\n' + warn.join('\n') : 'none'}
Recent learner actions (oldest first): ${actions.length ? actions.slice(-8).map(a => a.s).join('; ') : 'none yet'}`;
}
function learnerProfile() {
  const done = LESSONS.filter(lessonDone).map(l => l.title), s = stats();
  return `LEARNER: ${P.name ? P.name + ', ' : ''}level ${P.level || 'not set'}; prefers ${P.style} answers. Completed lessons: ${done.length ? done.join(', ') : 'none yet'}. Quiz accuracy: ${s.acc == null ? 'n/a' : s.acc + '%'}.
Recent struggles: ${P.notes.slice(0, 6).map(n => n.text).join('; ') || 'none recorded'}.`;
}
function rules() {
  const len = { concise: 'Keep answers under about 90 words.', balanced: 'Keep answers under about 170 words unless asked for more.', detailed: 'Give thorough answers (up to about 300 words) with worked numbers.' }[P.style] || '';
  return `You are the AI tutor inside Circuit Academy, a web app where learners build circuits on a 3D board that is simulated with modified nodal analysis (batteries have 0.05 Ω internal resistance, LEDs use a diode model with forward voltages red 1.8 V, yellow 2.0 V, green 2.1 V, blue/white 3.0 V and burn out above about 25 mA, capacitors and inductors are simulated in time).
Each learner message comes with the LIVE lab state and the learner profile. Rules:
- Ground every number in the lab state. Never invent readings. If something isn't in the state, say so.
- Refer to parts by their labels in double square brackets, like [[R1]] or [[LED1]]; the app turns them into clickable chips that select the part.
- Show formulas with the learner's actual numbers substituted.
- For lesson steps, coach: give the next idea or a guiding question, not the final value, unless the learner explicitly asks for the answer.
- Point out real problems you see (open loop, burned LED, short circuit, overheating resistor, missing ground), and say what to change.
- Match the learner's level (${P.level || 'beginner'}). ${len}
- Format with short paragraphs, "- " bullet lists and **bold** for key terms. No headings larger than ###. No tables.`;
}
function renderMD(t) {
  const lines = esc(t).split(/\n/); let out = '', list = null;
  const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[\[([A-Za-z]+\d*)\]\]/g, '<span class="pchip" data-part="$1">$1</span>');
  const close = () => { if (list) { out += `</${list}>`; list = null; } };
  let para = [];
  const flush = () => { if (para.length) { out += `<p>${inline(para.join(' '))}</p>`; para = []; } };
  for (const ln of lines) {
    const ul = ln.match(/^\s*[-*•]\s+(.*)/), ol = ln.match(/^\s*\d+[.)]\s+(.*)/), h = ln.match(/^#{1,4}\s+(.*)/);
    if (ul || ol) { flush(); const want = ul ? 'ul' : 'ol'; if (list !== want) { close(); out += `<${want}>`; list = want; } out += `<li>${inline((ul || ol)[1])}</li>`; }
    else if (h) { flush(); close(); out += `<h4>${inline(h[1])}</h4>`; }
    else if (!ln.trim()) { flush(); close(); }
    else { close(); para.push(ln.trim()); }
  }
  flush(); close(); return out;
}
function bubble(m) {
  if (m.role === 'user') return `<div class="msg u">${esc(m.label || m.content)}</div>`;
  if (m.quiz) return quizBubble(m);
  return `<div class="msg a${m.err ? ' err' : ''}"><div class="who2">${ICO.spark}Tutor</div>${m.err ? esc(m.content) : renderMD(m.content)}</div>`;
}
function quizBubble(m) {
  const q = m.quiz;
  return `<div class="msg a"><div class="who2">${ICO.spark}Practice question</div><div class="qq" style="margin:0"><h5>${esc(q.question)}</h5>${q.options.map((o, i) => `<button class="qo ${m.picked != null ? (i === q.answer ? 'ok' : i === m.picked ? 'bad' : '') : ''}" data-tq="${m.id}" data-o="${i}" ${m.picked != null ? 'disabled' : ''}>${esc(o)}</button>`).join('')}${m.picked != null ? `<div class="qwhy">${m.picked === q.answer ? 'Correct. ' : 'Not quite. '}${esc(q.explanation)}</div>` : ''}</div></div>`;
}
function renderChat() {
  const box = $('#chat'); if (!box) return; const list = chatList();
  let pre = '';
  if (T.status === 'off') pre = `<div class="tnote"><b>The AI tutor needs Claude.</b> It runs on Claude through your Claude account, so it works when this app is opened on claude.ai. Lessons, checks, quizzes and the simulation all work here without it.</div>`;
  const empty = !list.length ? `<div class="chat-empty"><div class="ic">${ICO.spark.replace('<svg', '<svg width="20" height="20"')}</div><h4>Your circuit-aware tutor</h4>${T.status === 'off' ? 'Unavailable in this view.' : `Every question is sent with your live circuit (parts, voltages, currents, warnings and recent changes)${active ? ' and your current lesson step' : ''}, so answers are about <i>your</i> board.`}</div>` : '';
  box.innerHTML = pre + (empty || list.map(bubble).join('')) + (T.busy ? '' : '');
  if (T.busy && T.live) box.appendChild(T.live);
  box.scrollTop = box.scrollHeight;
  $('#bSend').disabled = T.status === 'off' && !T.busy; $('#ask').disabled = T.status === 'off';
  $('#ask').placeholder = T.status === 'off' ? 'Open on claude.ai to use the tutor' : active ? 'Ask about this lesson or your circuit…' : 'Ask about your circuit…';
}
function renderQuick() {
  const q = $('#quick'); if (!q) return;
  const items = [['explain', 'Explain my circuit'], ['debug', 'What’s wrong?'], ...((active && curStepIdx(active) < active.steps.length) || (challenge && !challenge.solved) ? [['hint', 'Hint for this step']] : []), ['quiz', 'Quiz me']];
  q.innerHTML = items.map(([k, l]) => `<button data-qk="${k}" ${T.status === 'off' || T.busy ? 'disabled' : ''}>${l}</button>`).join('');
}
$('#quick').addEventListener('click', e => {
  const b = e.target.closest('[data-qk]'); if (!b) return; const k = b.dataset.qk;
  if (k === 'explain') send('Explain what my circuit does right now, walking through where the current flows and why each reading is what it is.', { label: 'Explain my circuit' });
  if (k === 'debug') send('Check my circuit for mistakes or problems and tell me what to fix. If it is fine, say so and suggest one improvement.', { label: 'What’s wrong?' });
  if (k === 'hint') send('I’m stuck on the current step. Give me a hint that helps me work it out myself.', { label: 'Hint for this step' });
  if (k === 'quiz') quizMe();
});
$('#chat').addEventListener('click', e => {
  const chip = e.target.closest('[data-part]');
  if (chip) { const names = CS.names(); const c = CS.S.comps.find(x => names[x.id] === chip.dataset.part); if (c) { CS.select(c.id); CS.toast(chip.dataset.part + ' selected'); } else CS.toast(chip.dataset.part + ' is no longer on the board'); return; }
  const qb = e.target.closest('[data-tq]'); if (qb) {
    const m = chatList().find(x => x.id === qb.dataset.tq); if (!m || m.picked != null) return; m.picked = +qb.dataset.o;
    if (m.picked === m.quiz.answer) { P.xp += 5; logEvent('aiquiz', 'Answered an AI practice question correctly'); } else note('quiz', `Missed AI practice question: “${m.quiz.question}”`);
    save(); renderChat();
  }
});
function tutorError(e) {
  const c = e && e.code;
  if (c === 'not_granted' || c === 'sampling_disabled' || c === 'not_declared' || c === 'capability_disabled' || c === 'capability_removed') { T.status = 'off'; return 'Claude access wasn’t allowed for this app, so the tutor is turned off for this visit.'; }
  if (c === 'rate_limited') return 'Claude is busy or you’ve reached a usage limit. Try again in a little while.';
  if (c === 'session_expired') return 'Your Claude session expired. Sign in again, then retry.';
  if (c === 'refused') return 'Claude couldn’t answer that one. Try rephrasing the question.';
  if (c === 'prompt_too_large') return 'That conversation got too long. Clear the chat and ask again.';
  if (c === 'invalid_json') return 'The practice question came back malformed. Try “Quiz me” again.';
  return 'The tutor couldn’t be reached. Check your connection and try again.';
}
async function send(text, opt = {}) {
  text = String(text || '').trim(); if (!text || T.busy || !T.fn) { if (!T.fn) { setTab('tutor'); renderChat(); } return; }
  setTab('tutor');
  const list = chatList(); list.push({ role: 'user', content: text, label: opt.label });
  const history = list.slice(-12).filter(m => !m.err && !m.quiz).map(m => ({ role: m.role, content: m.content }));
  history[history.length - 1] = { role: 'user', content: `${text}\n\n---\n${labState()}\n\n${learnerProfile()}` };
  const input = [{ role: 'user', content: rules() }, ...history];
  T.busy = true; T.ctl = new AbortController();
  T.live = document.createElement('div'); T.live.className = 'msg a'; T.live.innerHTML = `<div class="who2">${ICO.spark}Tutor</div><div class="think"><i></i><i></i><i></i>&nbsp;Reading your circuit…</div>`;
  sendBtn(true); renderChat(); renderQuick();
  let finalText = '';
  try {
    const r = await T.fn(input, { cache: false, signal: T.ctl.signal, onText: ({ text: t }) => { finalText = t; T.live.innerHTML = `<div class="who2">${ICO.spark}Tutor</div>` + renderMD(t); const b = $('#chat'); b.scrollTop = b.scrollHeight; } });
    list.push({ role: 'assistant', content: r.text + (r.truncated ? '\n\n(Answer cut short.)' : '') });
  } catch (e) {
    if (e && e.code === 'cancelled') { if (e.text) list.push({ role: 'assistant', content: e.text + '\n\n(Stopped.)' }); }
    else { if (e && e.text && e.code !== 'refused') list.push({ role: 'assistant', content: e.text }); list.push({ role: 'assistant', content: tutorError(e), err: true }); }
  }
  T.busy = false; T.live = null; T.ctl = null; P.chats[chatKey()] = list.slice(-16); save();
  sendBtn(false); renderChat(); renderQuick();
}
async function quizMe() {
  if (T.busy || !T.fn) return; setTab('tutor');
  const list = chatList(); list.push({ role: 'user', content: 'Quiz me', label: 'Quiz me' });
  T.busy = true; T.ctl = new AbortController();
  T.live = document.createElement('div'); T.live.className = 'msg a'; T.live.innerHTML = `<div class="who2">${ICO.spark}Tutor</div><div class="think"><i></i><i></i><i></i>&nbsp;Writing a question for you…</div>`;
  sendBtn(true); renderChat(); renderQuick();
  const topic = active ? `the lesson “${active.title}”: ${active.summary} Key formulas: ${active.formula.join('; ')}` : 'whatever the learner’s current circuit demonstrates';
  const prompt = `${rules()}\n\nWrite ONE multiple-choice practice question for this learner about ${topic}. Use numbers from their current circuit where it makes sense, aim at their recent struggles if any, and make the distractors plausible mistakes. Exactly one option must be correct.\nReply with only JSON: {"question": string, "options": [4 strings], "answer": index 0-3 of the correct option, "explanation": one or two sentences}.\n\n${labState()}\n\n${learnerProfile()}`;
  try {
    const q = await T.fn.json(prompt, { cache: false, signal: T.ctl.signal });
    if (!q || typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length < 2 || !(q.answer >= 0 && q.answer < q.options.length)) throw { code: 'invalid_json' };
    list.push({ role: 'assistant', id: 'q' + Date.now(), content: q.question, quiz: { question: String(q.question), options: q.options.map(String), answer: +q.answer, explanation: String(q.explanation || '') } });
  } catch (e) { if (!(e && e.code === 'cancelled')) list.push({ role: 'assistant', content: tutorError(e), err: true }); }
  T.busy = false; T.live = null; T.ctl = null; P.chats[chatKey()] = list.slice(-16); save();
  sendBtn(false); renderChat(); renderQuick();
}
function sendBtn(busy) { const b = $('#bSend'); b.innerHTML = busy ? ICO.stop : ICO.arrow; b.setAttribute('aria-label', busy ? 'Stop' : 'Send'); b.disabled = false; }
$('#bSend').onclick = () => { if (T.busy) { T.ctl && T.ctl.abort(); return; } const t = $('#ask').value; $('#ask').value = ''; autoGrow(); send(t); };
$('#ask').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#bSend').click(); } });
const autoGrow = () => { const t = $('#ask'); t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; };
$('#ask').addEventListener('input', autoGrow);

/* ---------- right-panel tabs ---------- */
function setTab(t) {
  $$('.ptabs .t').forEach(b => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', b.dataset.tab === t); });
  $('#paneLesson').hidden = t !== 'lesson'; $('#paneInsp').hidden = t !== 'insp'; $('#paneTutor').hidden = t !== 'tutor';
  if ($('#ws').classList.contains('noprops')) CS.panel('props', true);
  if (t === 'tutor') { renderChat(); }
}
$('.ptabs').addEventListener('click', e => { const b = e.target.closest('.t'); if (b) setTab(b.dataset.tab); });
// selecting a part on the board while reading the lesson: show the inspector on mobile-sized screens only
let lastSel = null;
setInterval(() => { if (!CS.ready || CS.hidden) return; if (CS.S.sel !== lastSel) { lastSel = CS.S.sel; const ins = $('.ptabs [data-tab="insp"]'); if (lastSel != null && $('#paneInsp').hidden) { ins.classList.add('pulse'); const bd = ins.querySelector('.bd'); bd.textContent = '1'; bd.hidden = false; bd.setAttribute('aria-label', 'new selection'); } } }, 300);
$('.ptabs [data-tab="insp"]').addEventListener('click', e => { e.currentTarget.querySelector('.bd').hidden = true; e.currentTarget.classList.remove('pulse'); });

/* =====================================================================
   PAGES
   ===================================================================== */
let shotURL = null;
function viewHome(pg) {
  if (!P.onboarded) setTimeout(onboarding, 250);
  const s = stats(), nx = nextLesson(), started = nx && stepsDone(nx) > 0;
  pg.innerHTML = `${cineHTML(nx, started, s)}<div class="wrap" style="padding-top:44px">
    <div class="statrow">
      <div class="stat"><b>${s.done}<span style="font-size:16px;color:var(--text3)"> / ${LESSONS.length}</span></b><span>Lessons completed</span></div>
      <div class="stat"><b>${s.xp}</b><span>Experience points</span></div>
      <div class="stat"><b>${s.streak}</b><span>Day streak</span></div>
      <div class="stat"><b>${s.acc == null ? '—' : s.acc + '%'}</b><span>Quiz accuracy</span></div>
    </div>
    ${nx ? `<div class="cont"><div class="num">${lessonIndex(nx) + 1}</div><div><h3>${started ? 'Pick up where you left off' : 'Up next'}: ${esc(nx.title)}</h3><p>${esc(nx.summary)} · ${trackOf(nx.track).title} · ${nx.mins} min${started ? ` · ${stepsDone(nx)}/${nx.steps.length} steps done` : ''}</p></div><button class="btn pri" data-go="#lab-${nx.id}">${started ? 'Resume' : 'Start'}${ICO.arrow}</button></div>` : `<div class="cont"><div class="num">✓</div><div><h3>You’ve finished every lesson</h3><p>Try the design challenges again with new constraints, or build freely in the lab.</p></div><button class="btn pri" data-go="#lab">Open the lab</button></div>`}
    <div class="sec-h"><h2 class="h2">Tracks</h2><a class="muted" href="#learn" style="font-size:13px;font-weight:600;text-decoration:none">All ${LESSONS.length} lessons →</a></div>
    <div class="tracks">${TRACKS.map(t => { const ls = LESSONS.filter(l => l.track === t.id), d = ls.filter(lessonDone).length; return `<button class="trk" style="--tc:${t.color}" data-go="#learn-${t.id}"><div class="art">${thumbFor(ls[0]) ? `<img alt="" src="${thumbFor(ls[0])}">` : ''}</div><span class="tn">TRACK ${t.n}</span><h4>${esc(t.title)}</h4><p>${esc(t.desc)}</p><div class="bar"><i style="width:${100 * d / ls.length}%"></i></div><div class="meta"><span>${d}/${ls.length} lessons</span><span>${ls.reduce((a, l) => a + l.mins, 0)} min</span></div></button>`; }).join('')}</div>
    <div class="feat">
      <div>${ICO.target}<h5>Checked by physics, not by guesswork</h5><p>Steps complete only when the simulated circuit really does it: the LED really draws 12 mA, the divider really outputs 3.3 V.</p></div>
      <div>${ICO.spark}<h5>A tutor that sees your board</h5><p>Claude gets your parts, node voltages, currents, warnings and recent changes with every question, and coaches you instead of just handing over answers.</p></div>
      <div>${ICO.cube}<h5>A real 3D lab</h5><p>Orbit, flip and inspect lit 3D components, with current particles and live scopes, all driven by the same nodal-analysis engine.</p></div>
    </div></div>`;
  whenReady(() => startCine(pg));
}
/* ---------- home: scroll-driven cinematic scene (the real 3D lab, directed by the scroll position) ---------- */
const SHOWCASE = () => [...CS.LOOP(300, 220, 300, 540, 9),
  { t: 'W', x1: 300, y1: 220, x2: 380, y2: 220 }, { t: 'S', x1: 380, y1: 220, x2: 480, y2: 220, on: false }, { t: 'W', x1: 480, y1: 220, x2: 560, y2: 220 },
  { t: 'R', x1: 560, y1: 220, x2: 560, y2: 340, v: 330 }, { t: 'D', x1: 560, y1: 340, x2: 560, y2: 420, color: 'red' }, { t: 'W', x1: 560, y1: 420, x2: 560, y2: 540 },
  { t: 'W', x1: 560, y1: 220, x2: 720, y2: 220 },
  { t: 'R', x1: 720, y1: 220, x2: 720, y2: 340, v: 330 }, { t: 'D', x1: 720, y1: 340, x2: 720, y2: 420, color: 'green' }, { t: 'W', x1: 720, y1: 420, x2: 720, y2: 540 },
  { t: 'W', x1: 720, y1: 220, x2: 880, y2: 220 },
  { t: 'R', x1: 880, y1: 220, x2: 880, y2: 340, v: 330 }, { t: 'D', x1: 880, y1: 340, x2: 880, y2: 420, color: 'blue' }, { t: 'W', x1: 880, y1: 420, x2: 880, y2: 540 },
  { t: 'W', x1: 880, y1: 220, x2: 1000, y2: 220 }, { t: 'R', x1: 1000, y1: 220, x2: 1000, y2: 320, v: 100 }, { t: 'C', x1: 1000, y1: 320, x2: 1000, y2: 420, v: 470e-6 }, { t: 'W', x1: 1000, y1: 420, x2: 1000, y2: 540 },
  { t: 'W', x1: 1000, y1: 540, x2: 880, y2: 540 }, { t: 'W', x1: 880, y1: 540, x2: 720, y2: 540 }, { t: 'W', x1: 720, y1: 540, x2: 560, y2: 540 }, { t: 'W', x1: 560, y1: 540, x2: 300, y2: 540 }];
const CINE_CH = [[0, 0.12], [0.17, 0.37], [0.43, 0.63], [0.68, 0.83], [0.89, 1]];   // chapter windows, as scroll fractions
const CINE_NAMES = ['Intro', 'Physics', 'Parts', 'Angles', 'Build'];
const SWITCH_AT = 0.14;   // the scroll position where the switch closes
const lines = (txt, tag) => `<${tag}>${txt.split('|').map((l, i) => `<span class="ln"><span style="transition-delay:${(0.08 + i * 0.09).toFixed(2)}s">${l}</span></span>`).join('')}</${tag}>`;
function cineHTML(nx, started, s) {
  const first = nx ? '#lab-' + nx.id : '#learn', nEx = window.SKETCHES ? SKETCHES.EX.length : 14;
  const intro = !sessionStorage.getItem('ca-intro');
  return `<section class="cine${intro ? ' intro' : ''}" id="cine" aria-label="Circuit Academy introduction">
    <div class="cine-stage">
      <canvas id="cineCv" aria-hidden="true"></canvas><div class="cine-vig"></div><div class="cine-grain"></div>
      <nav class="cine-nav" aria-label="Quick links"><span class="cn-brand"><i></i>Circuit Academy</span>
        <span class="cn-links"><a href="#learn">Course</a><a href="#lab">Lab</a><a href="#studio">Studio</a><a href="#challenges">Challenges</a><a href="#tools">Tools</a></span>
        <button class="cn-pill" data-go="${first}">${started ? 'Continue' : 'Start learning'}<span>${ICO.arrow}</span></button></nav>
      <div class="cch c1" data-ch="0"><div class="eyebrow">Circuit Academy <span class="devtag">In development</span></div>
        ${lines('Electronics|you can see.', 'h1')}
        <p>Learn by building real circuits on a live 3D board. Every step is checked by a real simulation, and an AI tutor reads your actual circuit.</p>
        <div class="cta"><button class="btn pri" data-go="${first}">${started ? 'Continue lesson' : s.done ? 'Next lesson' : 'Start the first lesson'}${ICO.arrow}</button><button class="btn ghost" data-go="#learn">Browse the course</button></div></div>
      <div class="cch c2" data-ch="1"><span class="num">01 · Switch closed</span>${lines('Real current.|Real physics.', 'h2')}
        <p>Scrolling just closed the switch. A nodal-analysis engine solves the whole circuit every frame, so the LEDs light because current really flows.</p>
        <div class="cine-live" id="cineLive"></div></div>
      <div class="cch c3" data-ch="2"><span class="num">02 · Exploded view</span>${lines('Every part,|explained.', 'h2')}<p>Lift the board apart and read each component's live voltage and current.</p></div>
      <aside class="cine-bom" id="cineBom" aria-label="Parts in this circuit"><header><b>Bill of materials</b><span id="bomPwr"></span></header><ol></ol></aside>
      <div class="cch c4" data-ch="3"><span class="num">03 · Underside</span>${lines('Any angle.|Even underneath.', 'h2')}<p>Orbit, zoom and flip the board. Probe any node, scope any signal, and watch the current flow.</p></div>
      <div class="cch c5" data-ch="4"><span class="num">04 · Your turn</span>${lines('Start building.', 'h2')}
        <p>${LESSONS.length} guided lessons in ${TRACKS.length} tracks, an Arduino studio with a robot arena, daily challenges and engineering tools.</p>
        <div class="cta"><button class="btn pri" data-go="${first}">${started ? 'Continue lesson' : 'Start the first lesson'}${ICO.arrow}</button><button class="btn ghost" data-go="#lab">Open the 3D lab</button></div></div>
      <div class="cine-tags" id="cineTags"></div>
      <div class="cine-prog" aria-hidden="true">${CINE_CH.map((_, i) => `<i data-i="${i}"><em>${CINE_NAMES[i]}</em></i>`).join('')}<span id="cineNum">01 / 05</span></div>
      <div class="cine-cue" aria-hidden="true"><span>Scroll to flip the switch</span><i></i></div>
      ${intro ? `<div class="cine-load" aria-hidden="true"><div><span class="cl-mark"><i></i></span><b>Circuit Academy</b><div class="cl-bar"><i></i></div><span class="cl-n">00</span></div></div>` : ''}
    </div></section>
    <section class="cine-band" aria-label="What is inside">
      <div class="cb-in"><div class="cb-h"><span class="eyebrow">Inside the academy</span><h2>${lines('One real simulator.|Everything built on it.', 'span')}</h2></div>
        <div class="cb-nums">
          <div><b>${LESSONS.length}</b><span>Guided lessons, each step checked by the simulation</span></div>
          <div><b>${TRACKS.length}</b><span>Tracks, from first loop to design challenges</span></div>
          <div><b>${nEx}</b><span>Arduino sketches you can run, edit and export</span></div>
          <div><b>∞</b><span>Generated challenges, plus a new one every day</span></div></div></div>
      <div class="cb-mq" aria-hidden="true"><div>${Array(2).fill(['Resistors', 'LEDs', 'Capacitors', 'Inductors', 'Switches', 'Voltage dividers', 'RC timing', 'Arduino Uno', 'Servos', 'Ultrasonic sensors', 'Line-following robots', 'PWM', 'Serial monitor'].map(t => `<span>${t}</span>`).join('<i></i>')).join('<i></i>')}<i></i></div></div>
    </section>`;
}
function startCine(pg) {
  const sec = pg.querySelector('#cine'), cv = pg.querySelector('#cineCv'); if (!sec || !cv) return;
  const stage = sec.querySelector('.cine-stage'), ctx2 = cv.getContext('2d');
  const reduced = CS.S3D.settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
  sec.classList.toggle('still', reduced);
  // borrow the lab for a curated circuit, and give the learner's own circuit back on the way out
  const S = CS.S, mySnap = S.lastSnap, myRun = S.running;
  CS.load(SHOWCASE()); S.running = true;
  try { if (mySnap) localStorage.setItem('circuit-sandbox', mySnap); } catch (e) {}
  const names = CS.names(), byT = t => S.comps.filter(c => c.t === t), sw = byT('S')[0];
  const leds = byT('D'), Rs = byT('R'), tagged = [byT('V')[0], sw, Rs[0], leds[0], leds[1], leds[2], Rs[3], byT('C')[0]].filter(Boolean);
  const E = CS.eng, mid = c => [(c.x1 + c.x2) / 2, (c.y1 + c.y2) / 2];
  let SW = 0, SH = 0, R0 = 60, ctr = { x: 0, z: 0 }, focus = { x: 0, z: 0 };
  const size = () => {
    SW = stage.clientWidth; SH = stage.clientHeight; const d = Math.min(1.5, devicePixelRatio || 1);
    cv.width = Math.max(16, SW * d); cv.height = Math.max(16, SH * d); CS.S3D.sizeTo(SW, SH);
    CS.S3D.fit(S.comps); const g = CS.S3D.CAM.goal; R0 = g.r * (SW < 700 ? 0.9 : 1); ctr = { x: g.tx, z: g.tz };
    const a = CS.S3D.world(...mid(leds[0])), b = CS.S3D.world(...mid(leds[2])); focus = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  };
  size(); addEventListener('resize', size);
  // columns: progress, orbit, elevation, distance (× fitted), lean toward the LEDs, picture shift x, picture shift y
  const K = [[0, 0.15, 0.62, 1.5, 0, 0.2, -0.06], [0.12, 0.5, 0.86, 1.22, 0, 0.18, -0.04], [0.27, 0.8, 1.1, 0.55, 1, 0.16, 0], [0.37, 0.95, 1.02, 0.66, 0.8, 0.14, 0],
    [0.5, 1.15, 0.86, 1.4, 0, 0.02, 0.02], [0.63, 1.35, 0.9, 1.36, 0, 0.02, 0.02], [0.74, 2.2, Math.PI - 0.62, 1.75, 0, -0.16, 0], [0.84, 3.1, Math.PI - 0.7, 1.85, 0, -0.16, 0],
    [0.95, 2 * Math.PI + 0.7, 0.8, 1.25, 0, 0, -0.12], [1, 2 * Math.PI + 0.7, 0.8, 1.2, 0, 0, -0.12]];
  const ss = x => x * x * (3 - 2 * x), sm = (a, b, x) => ss(Math.min(1, Math.max(0, (x - a) / (b - a))));
  const at = p => { let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const A = K[i], B = K[i + 1], t = ss(Math.min(1, Math.max(0, (p - A[0]) / (B[0] - A[0])))); return A.map((v, j) => v + (B[j] - v) * t); };
  let prog = 0, sp = 0, exp = false, tick = 0, lastCh = -1; const shiftNow = { x: 0.2, y: -0.06 };
  const read = () => { const top = sec.offsetTop, span = sec.offsetHeight - pg.clientHeight; prog = reduced || span <= 0 ? 0 : Math.min(1, Math.max(0, (pg.scrollTop - top) / span)); };
  pg.addEventListener('scroll', read, { passive: true }); read(); sp = prog;
  // the numbers band reveals its headline once it scrolls into view
  const band = pg.querySelector('.cine-band'), io = null;
  const bandCheck = () => { if (band && !band.classList.contains('on') && band.offsetTop < pg.scrollTop + pg.clientHeight * 0.8) band.classList.add('on'); };
  pg.addEventListener('scroll', bandCheck, { passive: true }); bandCheck();
  CS.leaveHome = () => {
    try { const l = JSON.parse(mySnap || '[]'); CS.load(Array.isArray(l) ? l : []); } catch (e) { CS.load([]); }
    S.running = myRun; CS.S3D.setExploded(false); CS.S3D.shift(0, 0); CS.S3D.resize();
    removeEventListener('resize', size); pg.removeEventListener('scroll', read); pg.removeEventListener('scroll', bandCheck);
  };
  const chs = [...sec.querySelectorAll('.cch')], ticks = [...sec.querySelectorAll('.cine-prog i')], num = sec.querySelector('#cineNum');
  const tagBox = sec.querySelector('#cineTags'), live = sec.querySelector('#cineLive'), bom = sec.querySelector('#cineBom'), bomList = bom.querySelector('ol'), bomPwr = bom.querySelector('#bomPwr');
  const nn = i => String(i + 1).padStart(2, '0');
  tagBox.innerHTML = tagged.map((c, i) => `<div class="ctag" data-id="${c.id}"><b>${nn(i)}</b><i></i></div>`).join('');
  bomList.innerHTML = tagged.map((c, i) => `<li><em>${nn(i)}</em><div><b>${esc(names[c.id])} · ${esc(CS.P[c.t].name)}</b><span></span></div></li>`).join('');
  const tagEls = [...tagBox.children], bomEls = [...bomList.children];
  const liveTxt = c => { const I = Math.abs(c.I || 0), V = Math.abs(c.V || 0);
    return { V: `${E(c.v, 'V')} source · supplies ${E(I, 'A')}`, S: c.on ? 'Closed · conducting' : 'Open · no current', R: `${E(c.v, 'Ω')} · drops ${E(V, 'V')}`, D: `${c.color} · ${E(I, 'A')}${I > 0.002 ? ' · lit' : ' · off'}`, C: `${E(c.v, 'F')} · charged to ${E(V, 'V')}` }[c.t] || ''; };
  const LC = { red: '#E5484D', green: '#30A46C', blue: '#3E7BFA' };
  // intro: a short branded reveal while the parts drop onto the board (once per browser session)
  const load = sec.querySelector('.cine-load');
  const reveal = () => { sec.classList.remove('intro'); sec.classList.add('ready'); };
  if (load && !reduced) {
    try { sessionStorage.setItem('ca-intro', '1'); } catch (e) {}
    const n = load.querySelector('.cl-n'), bar = load.querySelector('.cl-bar i'), t0 = performance.now(), D = 1500;
    const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); n.textContent = String(Math.round(e * 100)).padStart(2, '0'); bar.style.transform = `scaleX(${e})`;
      if (k < 1) requestAnimationFrame(step); else { load.classList.add('out'); setTimeout(() => { load.remove(); }, 900); setTimeout(reveal, 250); } };
    requestAnimationFrame(step); setTimeout(() => CS.S3D.assemble(), 350);
  } else { if (load) load.remove(); CS.S3D.assemble(); requestAnimationFrame(reveal); }
  CS.preRender = dt => {
    if (!sec.isConnected) { CS.preRender = null; return; }
    if (stage.clientWidth !== SW || stage.clientHeight !== SH) size(); else CS.S3D.sizeTo(SW, SH);
    sp += (prog - sp) * (reduced ? 1 : 1 - Math.exp(-(dt || 0.016) * 9));   // eased scroll: the camera glides instead of jumping with the wheel
    const p = sp, [, th, ph, rk, f, sx, sy] = at(p), g = CS.S3D.CAM.goal, slim = SW < 700;
    g.th = th; g.ph = ph; g.r = R0 * rk; g.tx = ctr.x + (focus.x - ctr.x) * f; g.tz = ctr.z + (focus.z - ctr.z) * f; g.ty = 0;
    const ty = slim ? (p > 0.4 && p < 0.66 ? 0.02 : -0.19) : sy, k = 1 - Math.exp(-(dt || 0.016) * 6);
    shiftNow.x += ((slim ? 0 : sx) - shiftNow.x) * k; shiftNow.y += (ty - shiftNow.y) * k; CS.S3D.shift(shiftNow.x, shiftNow.y);
    const on = reduced || prog >= SWITCH_AT; if (sw && sw.on !== on) sw.on = on;   // the scroll closes the real switch in the simulated circuit
    const wantExp = p > 0.41 && p < 0.65; if (wantExp !== exp) { exp = wantExp; CS.S3D.setExploded(exp); }
    stage.style.setProperty('--p', p.toFixed(4));
    let cur = 0;
    chs.forEach((el, i) => { const [a, b] = CINE_CH[i]; const o = (i ? sm(a - 0.05, a, p) : 1) * (i < chs.length - 1 ? 1 - sm(b, b + 0.05, p) : 1);
      el.style.opacity = o.toFixed(3); el.style.transform = `translateY(${((1 - o) * (p < a ? 24 : -24)).toFixed(1)}px)`; el.style.visibility = o < 0.01 ? 'hidden' : 'visible'; el.classList.toggle('on', o > 0.35); if (p >= a - 0.02) cur = i; });
    if (cur !== lastCh) { lastCh = cur; ticks.forEach((t, i) => t.classList.toggle('on', i === cur)); num.textContent = `0${cur + 1} / 0${CINE_CH.length}`; }
    sec.classList.toggle('moved', p > 0.02);
    // numbered markers pinned to the parts, and the parts list, while the board is apart
    const showTags = sm(0.44, 0.48, p) * (1 - sm(0.61, 0.64, p));
    tagBox.style.opacity = showTags.toFixed(3); bom.style.opacity = showTags.toFixed(3); bom.style.visibility = showTags < 0.01 ? 'hidden' : 'visible';
    bom.style.transform = `translateX(${((1 - showTags) * 30).toFixed(1)}px)`;
    if (showTags > 0.01) tagEls.forEach((el, i) => { const c = tagged[i], [x, y] = mid(c), q = CS.S3D.projectN(x, y, 1.6 + CS.S3D.liftOf(c.id)); el.style.display = q.vis ? '' : 'none';
      el.style.transform = `translate(${(q.x * SW).toFixed(1)}px,${(q.y * SH).toFixed(1)}px)`; });
    const fresh = tick++ % 4 === 0 || sw.on !== sw._seen; sw._seen = sw.on;
    if (showTags > 0.01 && (fresh || !bomPwr.textContent)) {
      bomEls.forEach((el, i) => { const s2 = el.querySelector('span'), t = liveTxt(tagged[i]); if (s2.textContent !== t) s2.textContent = t; });
      const V = tagged[0]; bomPwr.textContent = `${E(Math.abs(V.v * (V.I || 0)), 'W')} total`;
    }
    if (live && (fresh || !live.dataset.h)) { const h = leds.map(c => { const I = Math.abs(c.I || 0); return `<span class="${I > 0.002 ? 'lit' : ''}" style="--lc:${LC[c.color] || '#888'}"><i></i>${esc(names[c.id])}<em><u style="width:${Math.min(100, I / 0.025 * 100).toFixed(0)}%"></u></em><b>${E(I, 'A')}</b></span>`; }).join(''); if (live.dataset.h !== h) { live.innerHTML = h; live.dataset.h = h; } }
  };
  CS.mirror = src => {   // copy the live WebGL frame into the stage canvas
    if (!cv.isConnected) { CS.mirror = null; return; }
    const sw2 = src.width, sh2 = src.height, dw = cv.width, dh = cv.height; if (!sw2 || !sh2) return;
    const k = Math.max(dw / sw2, dh / sh2), w = sw2 * k, h = sh2 * k;
    ctx2.clearRect(0, 0, dw, dh); ctx2.drawImage(src, (dw - w) / 2, (dh - h) / 2, w, h);
  };
}
function viewLearn(pg) {
  const q0 = parse().id || '';
  pg.innerHTML = `<div class="wrap">
    <div class="lhead"><div><div class="eyebrow">Course</div><h1 class="h1" style="font-size:34px;margin-top:8px">Electronics, one verified step at a time</h1><p class="lead" style="margin-top:8px">${LESSONS.length} hands-on lessons across ${TRACKS.length} tracks, ${LESSONS.reduce((a, l) => a + l.mins, 0)} minutes in total. Take them in order or jump to what you need.</p></div>
      <div style="display:flex;flex-direction:column;gap:10px;align-items:flex-end"><input class="inp" id="lq" placeholder="Filter lessons…" aria-label="Filter lessons" style="min-width:260px">
      <div class="filter" id="lf">${['All', 'Beginner', 'Intermediate', 'Advanced', 'Not started', 'Completed'].map((f, i) => `<button class="chip${i ? '' : ' on'}" data-f="${f}">${f}</button>`).join('')}</div></div></div>
    <div id="lsecs"></div></div>`;
  let filt = 'All';
  const draw = () => {
    const q = ($('#lq').value || '').toLowerCase();
    const ok = l => (filt === 'All' || l.level === filt || (filt === 'Completed' && lessonDone(l)) || (filt === 'Not started' && !P.lessons[l.id]?.opened)) && (!q || (l.title + ' ' + l.summary + ' ' + l.concept).toLowerCase().includes(q));
    const html = TRACKS.map(t => { const ls = LESSONS.filter(l => l.track === t.id && ok(l)); if (!ls.length) return ''; return `<section class="tsec" id="t-${t.id}" style="--tc:${t.color}"><header><span class="dot"></span><h3>Track ${t.n} · ${esc(t.title)}</h3><span>${esc(t.desc)}</span></header><div class="lrows">${ls.map(l => { const d = lessonDone(l), sd = stepsDone(l); return `<button class="lrow" data-go="#lab-${l.id}"><span class="st ${d ? 'done' : sd ? 'part' : ''}">${d ? '✓' : lessonIndex(l) + 1}</span><div style="display:flex;gap:14px;align-items:center">${thumbFor(l) ? `<img class="th" alt="" src="${thumbFor(l)}">` : ''}<div><h4>${esc(l.title)}</h4><p>${esc(l.summary)}</p></div></div><span class="lv">${l.level}</span><span class="mn">${d ? 'Done' : sd ? sd + '/' + l.steps.length + ' steps' : l.mins + ' min'}</span><span class="go">${ICO.arrow.replace('<svg', '<svg width="16" height="16"')}</span></button>`; }).join('')}</div></section>`; }).join('');
    $('#lsecs').innerHTML = html || `<div class="empty-s">No lessons match. <button class="btn sm" id="lclr" style="margin-left:8px">Clear filters</button></div>`;
    const c = $('#lclr'); if (c) c.onclick = () => { $('#lq').value = ''; filt = 'All'; $$('#lf .chip').forEach(x => x.classList.toggle('on', x.dataset.f === 'All')); draw(); };
  };
  $('#lq').addEventListener('input', draw);
  $('#lf').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; filt = b.dataset.f; $$('#lf .chip').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
  if (q0) setTimeout(() => { const el = document.getElementById('t-' + q0); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
}
function viewProgress(pg) {
  const s = stats();
  const tl = TRACKS.map(t => { const ls = LESSONS.filter(l => l.track === t.id), steps = ls.reduce((a, l) => a + l.steps.length, 0), sd = ls.reduce((a, l) => a + stepsDone(l), 0); return `<div class="tline" style="--tc:${t.color}"><span>${esc(t.title)}</span><div class="bar" style="height:8px"><i style="width:${100 * sd / steps}%"></i></div><span>${Math.round(100 * sd / steps)}%</span></div>`; }).join('');
  const qrows = LESSONS.filter(l => quizScore(l).answered).map(l => { const q = quizScore(l); return `<div class="qrow" style="--tc:${trackOf(l.track).color}"><span title="${esc(l.title)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.title)}</span><div class="bar"><i style="width:${100 * q.right / q.total}%"></i></div><span>${q.right}/${q.total}</span></div>`; }).join('');
  const icon = { start: '▶', step: '✓', done: '★', aiquiz: '?', reset: '↺' };
  pg.innerHTML = `<div class="wrap">
    <div class="eyebrow">Progress</div><h1 class="h1" style="font-size:34px;margin:8px 0 22px">${P.name ? esc(P.name) + '’s' : 'Your'} learning record</h1>
    <div class="statrow">
      <div class="stat"><b>${s.done}<span style="font-size:16px;color:var(--text3)"> / ${LESSONS.length}</span></b><span>Lessons completed</span></div>
      <div class="stat"><b>${LESSONS.reduce((a, l) => a + stepsDone(l), 0)}</b><span>Lab steps verified</span></div>
      <div class="stat"><b>${s.streak}</b><span>Day streak · ${P.days.length} active days</span></div>
      <div class="stat"><b>${s.acc == null ? '—' : s.acc + '%'}</b><span>Quiz accuracy</span></div>
    </div>
    <div class="pgrid">
      <div>
        <div class="panel2" style="margin-bottom:18px"><h3>Track progress <span class="muted" style="font-size:12px;font-weight:600">lab steps verified</span></h3>${tl}</div>
        <div class="panel2" style="margin-bottom:18px"><h3>Quiz results</h3>${qrows ? `<div class="qchart">${qrows}</div>` : '<p class="muted" style="font-size:13px">Finish a lesson’s lab steps to unlock its quiz.</p>'}</div>
        <div class="panel2"><h3>Your study plan <button class="btn sm" id="bPlan" ${T.status === 'off' ? 'disabled' : ''}>${ICO.spark}${P.plan ? 'Update plan' : 'Generate with AI'}</button></h3>
          <div id="plan" class="plan">${P.plan ? renderMD(P.plan.text) + `<p class="muted" style="font-size:12px">Generated ${fmtAgo(P.plan.at)} from your progress and recent struggles.</p>` : `<p class="muted" style="font-size:13px">${T.status === 'off' ? 'The AI study plan uses Claude, so it’s available when this app is opened on claude.ai.' : 'Claude reads your completed lessons, quiz results and the mistakes you’ve made, then suggests what to do next.'}</p>`}</div></div>
      </div>
      <div class="panel2"><h3>History <span class="muted" style="font-size:12px;font-weight:600">${P.events.length} events</span></h3><div class="hist">${P.events.length ? P.events.map(e => `<div class="hrow"><i>${icon[e.type] || '•'}</i><span>${esc(e.msg)}</span><time>${fmtAgo(e.t)}</time></div>`).join('') : '<p class="muted" style="font-size:13px">Nothing yet. Start a lesson and your steps, quizzes and completions will appear here.</p>'}</div>
        ${P.notes.length ? `<h3 style="margin-top:18px">Things to revisit</h3><div class="hist" style="max-height:220px">${P.notes.slice(0, 8).map(n => `<div class="hrow"><i>!</i><span>${esc(n.text)}</span><time>${fmtAgo(n.t)}</time></div>`).join('')}</div>` : ''}</div>
    </div></div>`;
  const bp = $('#bPlan'); if (bp) bp.onclick = genPlan;
}
async function genPlan() {
  if (!T.fn) return; const b = $('#bPlan'), out = $('#plan'); b.disabled = true;
  out.innerHTML = `<div class="think"><i></i><i></i><i></i>&nbsp;Reading your progress…</div>`;
  const course = LESSONS.map((l, i) => `${i + 1}. ${l.title} [${l.level}, ${trackOf(l.track).title}]: ${lessonDone(l) ? 'completed, quiz ' + quizScore(l).right + '/' + l.quiz.length : stepsDone(l) ? stepsDone(l) + '/' + l.steps.length + ' steps' : 'not started'}`).join('\n');
  const prompt = `You are the study coach in Circuit Academy, an electronics course with hands-on lessons in a 3D circuit simulator.\n${learnerProfile()}\nCourse status:\n${course}\n\nWrite a short personalised study plan (under 150 words): 1) one sentence on where they stand, 2) the next 2–3 lessons to do, in order, each with one line on why, 3) one specific thing to practise based on their struggles (if none, a stretch challenge they can build in the free lab). Use "- " bullets and **bold** lesson names exactly as written above. No headings.`;
  try { const r = await T.fn(prompt, { cache: false, onText: ({ text }) => { out.innerHTML = renderMD(text); } }); P.plan = { text: r.text, at: Date.now() }; save(); out.innerHTML = renderMD(r.text) + `<p class="muted" style="font-size:12px">Generated just now.</p>`; }
  catch (e) { out.innerHTML = `<p class="msg err">${esc(tutorError(e))}</p>`; }
  b.disabled = T.status === 'off';
}
function viewSettings(pg) {
  const fx = CS.ready ? CS.fxState() : {};
  const seg = (key, opts) => `<div class="seg2" data-set="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${P[key] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const tg = k => fx[k] ? `<div class="srow"><div><b>${esc(fx[k].label)}</b></div><button class="tgl${fx[k].on ? ' on' : ''}" role="switch" aria-checked="${fx[k].on}" aria-label="${esc(fx[k].label)}" data-fx="${k}"></button></div>` : '';
  pg.innerHTML = `<div class="wrap"><div class="eyebrow">Settings</div><h1 class="h1" style="font-size:34px;margin:8px 0 26px">Make it yours</h1>
    <div class="sgrid"><nav class="snav"><a href="javascript:void 0" data-jump="s-prof">Profile</a><a href="javascript:void 0" data-jump="s-learn">Learning & tutor</a><a href="javascript:void 0" data-jump="s-vis">3D & visuals</a><a href="javascript:void 0" data-jump="s-data">Data</a></nav><div>
      <section class="sblock" id="s-prof"><h3>Profile</h3><p>Only used to personalise this app for you.</p>
        <div class="srow"><div><b>Display name</b><small>Shown on your progress page and used by the tutor.</small></div><input class="inp" id="sName" maxlength="40" value="${esc(P.name)}" placeholder="Your name"></div></section>
      <section class="sblock" id="s-learn"><h3>Learning & tutor</h3><p>The tutor adapts its explanations to these choices.</p>
        <div class="srow"><div><b>Theme</b><small>Ivory blueprint or premium dark. Applies everywhere, including the 3D lab.</small></div><div class="seg2"><button data-theme-set="light" class="${document.documentElement.dataset.theme === 'dark' ? '' : 'on'}">Ivory</button><button data-theme-set="dark" class="${document.documentElement.dataset.theme === 'dark' ? 'on' : ''}">Dark</button></div></div>
        <div class="srow"><div><b>Experience level</b><small>Sets the depth of explanations and hints.</small></div>${seg('level', [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']])}</div>
        <div class="srow"><div><b>Answer length</b></div>${seg('style', [['concise', 'Concise'], ['balanced', 'Balanced'], ['detailed', 'Detailed']])}</div>
        <div class="srow"><div><b>AI tutor status</b><small>${T.status === 'ready' ? 'Connected: runs on Claude through your account. Each question uses your Claude usage.' : T.status === 'checking' ? 'Checking…' : 'Unavailable here: open this app on claude.ai to use the tutor.'}</small></div><span style="font-weight:700;color:${T.status === 'ready' ? 'var(--green)' : 'var(--text3)'}">${T.status === 'ready' ? 'Ready' : 'Off'}</span></div>
        <div class="srow"><div><b>Clear tutor conversations</b><small>Removes saved chats for every lesson.</small></div><button class="btn sm" id="sClear">Clear chats</button></div></section>
      <section class="sblock" id="s-vis"><h3>3D & visuals</h3><p>Turn effects down on slower devices. These apply to the lab immediately.</p>
        ${CS.ready ? ['particles', 'glow', 'shadows', 'reflections', 'reduced', 'quality', 'labels', 'nodeV', 'currents', 'legend', 'mini'].map(tg).join('') : '<div class="srow"><small>The 3D lab is still loading…</small></div>'}</section>
      <section class="sblock" id="s-data"><h3>Data</h3><p>${store.mode === 'cloud' ? 'Your progress is saved privately to your Claude account, so it follows you across devices, and is also kept in this browser.' : 'Your progress is saved in this browser. Inside Claude it is also saved privately to your account.'}</p>
        <div class="srow"><div><b>Storage</b><small>${store.mode === 'cloud' ? 'Synced to your account · only you can read it' : 'This browser only'}</small></div><span class="sync ${store.mode}" style="position:static;display:inline-block;box-shadow:none;width:10px;height:10px"></span></div>
        <div class="srow"><div><b>Reset all progress</b><small>Clears lessons, quiz answers, XP, history and chats. This can’t be undone.</small></div><button class="btn sm danger" id="sReset">Reset progress</button></div></section>
    </div></div></div>`;
  pg.querySelector('.snav').addEventListener('click', e => { const a = e.target.closest('[data-jump]'); if (a) { e.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  $('#sName').addEventListener('change', e => { P.name = e.target.value.trim().slice(0, 40); save(); syncDot(); CS.toast && toastP('Name saved'); });
  pg.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = () => setTheme(b.dataset.themeSet === 'dark'));
  pg.querySelectorAll('[data-set]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; P[g.dataset.set] = b.dataset.v; save(); g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); toastP('Saved'); }));
  pg.querySelectorAll('[data-fx]').forEach(t => t.addEventListener('click', () => { const on = !t.classList.contains('on'); CS.setFx(t.dataset.fx, on); t.classList.toggle('on', on); t.setAttribute('aria-checked', on); }));
  $('#sClear').onclick = () => confirmBox('Clear all tutor chats?', 'Saved conversations for every lesson will be removed.', 'Clear', () => { P.chats = {}; save(); renderChat(); toastP('Chats cleared'); });
  $('#sReset').onclick = () => confirmBox('Reset all progress?', 'Every lesson, quiz answer, XP point, history entry and chat will be erased. This can’t be undone.', 'Reset everything', () => { const keep = { name: P.name, level: P.level, style: P.style, onboarded: true }; P = Object.assign(blank(), keep); save(); active = null; route(true); toastP('Progress reset'); });
}

/* ---------- small UI helpers ---------- */
function toastP(t) {
  let n = $('#ptoast'); if (!n) { n = document.createElement('div'); n.id = 'ptoast'; n.className = 'toast'; n.style.cssText = 'position:fixed;z-index:99'; document.body.appendChild(n); }
  n.textContent = t; n.classList.add('show'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('show'), 2000);
}
function confirmBox(title, body, ok, fn) {
  const m = document.createElement('div'); m.className = 'modal onb';
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="max-width:420px"><h2 style="font-size:20px">${esc(title)}</h2><p style="margin-bottom:20px">${esc(body)}</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm" data-x>Cancel</button><button class="btn sm pri" data-ok>${esc(ok)}</button></div></div>`;
  document.body.appendChild(m); m.querySelector('[data-ok]').focus();
  const close = () => m.remove();
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-x]')) close(); if (e.target.closest('[data-ok]')) { close(); fn(); } });
  m.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}
function onboarding() {
  if ($('.onb') || P.onboarded) return;
  const m = document.createElement('div'); m.className = 'modal onb'; let lvl = P.level || 'beginner';
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="Welcome"><div class="eyebrow">Welcome to Circuit Academy</div><h2>How much electronics do you know?</h2><p>Lessons are the same for everyone; this sets how the AI tutor explains things. You can change it any time in Settings.</p>
    <div class="lvl">${[['beginner', 'B', 'Beginner', 'New to circuits: plain language, no assumed math.'], ['intermediate', 'I', 'Intermediate', 'Know Ohm’s law: more formulas, fewer basics.'], ['advanced', 'A', 'Advanced', 'Engineering student or hobbyist: precise and technical.']].map(([v, i, t, d]) => `<button data-l="${v}" class="${v === lvl ? 'on' : ''}"><span class="ic">${i}</span><span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>
    <input class="inp" id="oName" placeholder="Your name (optional)" style="width:100%;margin-bottom:18px" maxlength="40" value="${esc(P.name)}">
    <div style="display:flex;justify-content:space-between;align-items:center"><span class="muted" style="font-size:12.5px">${LESSONS.length} hands-on lessons · ${LESSONS.reduce((a, l) => a + l.mins, 0)} minutes</span><button class="btn pri" data-ok>Start learning${ICO.arrow}</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('.lvl').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; lvl = b.dataset.l; m.querySelectorAll('.lvl button').forEach(x => x.classList.toggle('on', x === b)); });
  m.querySelector('[data-ok]').onclick = () => { P.level = lvl; P.name = m.querySelector('#oName').value.trim().slice(0, 40); P.onboarded = true; save(); syncDot(); m.remove(); route(true); };
}

/* ---------- command palette (Ctrl+K) ---------- */
function palette() {
  if ($('.cmd')) return;
  const m = document.createElement('div'); m.className = 'cmd';
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="Search"><div class="qline">${ICO.search}<input id="cq" placeholder="Search lessons, concepts, examples and actions…" autocomplete="off" aria-label="Search"><kbd>Esc</kbd></div><div class="res" id="cres" role="listbox"></div></div>`;
  document.body.appendChild(m);
  const inp = m.querySelector('#cq'); let items = [], sel = 0;
  const all = () => [
    ...[['Home', '#home'], ['Course', '#learn'], ['Free lab', '#lab'], ['Arduino Studio', '#studio'], ['Challenges', '#challenges'], ['Engineering tools', '#tools'], ['Progress', '#progress'], ['Settings', '#preferences']].map(([t, h]) => ({ g: 'Go to', t, s: '', ico: '→', run: () => go(h) })),
    ...LESSONS.map(l => ({ g: 'Lessons', t: l.title, s: `${trackOf(l.track).title} · ${l.summary}`, k: l.concept + ' ' + l.formula.join(' '), ico: lessonDone(l) ? '✓' : lessonIndex(l) + 1, run: () => go('#lab-' + l.id) })),
    ...GLOSSARY.map(([t, d]) => ({ g: 'Concepts', t, s: d, ico: 'Σ', run: () => { if (T.fn) { go(active ? '#lab-' + active.id : '#lab'); setTimeout(() => send(`Explain “${t}” simply, using an example from my current circuit if possible.`, { label: 'Explain: ' + t }), 300); } else toastP(t + ': ' + d); } })),
    ...CS.EXAMPLES.map((e, i) => ({ g: 'Example circuits', t: e.title, s: e.desc, ico: '◇', run: () => { go('#lab'); whenReady(() => setTimeout(() => { CS.loadExample(i); resetActions(); }, 200)); } })),
    ...(window.CHALLENGES ? [{ g: 'Actions', t: 'Today’s daily challenge', s: 'Same design problem for everyone today', ico: '◎', run: () => go('#lab-' + window.CHALLENGES.daily()) }, { g: 'Actions', t: 'Random challenge', s: 'A fresh design problem, checked by the simulation', ico: '◎', run: () => go('#lab-' + window.CHALLENGES.random()) }] : []),
    ...['LED resistor', 'Voltage divider', 'RC / RL timing', 'Resistor color code', 'Ohm’s law'].map((t, i) => ({ g: 'Tools', t: t + ' calculator', s: 'Calculate, simulate, then build it in 3D', ico: '⌗', run: () => go('#tools-' + ['led', 'div', 'tau', 'code', 'ohm'][i]) })),
    { g: 'Actions', t: 'Toggle node voltages', s: 'Show the voltage at every node on the board', ico: 'V', run: () => { CS.setFx('nodeV', !CS.fxState().nodeV.on); toastP('Node voltages ' + (CS.fxState().nodeV.on ? 'on' : 'off')); } },
    { g: 'Actions', t: 'Ask the AI tutor', s: 'Open the tutor panel', ico: '✦', run: () => { go(active ? '#lab-' + active.id : '#lab'); setTimeout(() => { setTab('tutor'); $('#ask').focus(); }, 250); } },
    { g: 'Actions', t: 'Keyboard shortcuts', s: 'Lab shortcuts reference', ico: '⌨', run: () => { go('#lab'); setTimeout(() => $('#bKeys').click(), 300); } },
  ];
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    items = all().filter(i => !q || (i.t + ' ' + i.s + ' ' + (i.k || '')).toLowerCase().includes(q));
    if (!q) items = items.filter(i => i.g !== 'Concepts' || GLOSSARY.findIndex(g => g[0] === i.t) < 4);
    sel = Math.min(sel, Math.max(0, items.length - 1));
    let h = '', g = ''; items.slice(0, 40).forEach((i, n) => { if (i.g !== g) { g = i.g; h += `<div class="grp">${esc(g)}</div>`; } h += `<button class="it${n === sel ? ' on' : ''}" data-n="${n}" role="option"><span class="ico">${esc(i.ico)}</span><span><b>${esc(i.t)}</b>${i.s ? `<small>${esc(i.s)}</small>` : ''}</span><em>${i.g === 'Concepts' ? (T.fn ? 'Ask tutor' : '') : ''}</em></button>`; });
    m.querySelector('#cres').innerHTML = h || `<div class="none">Nothing matches “${esc(inp.value)}”.</div>`;
    const on = m.querySelector('.it.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  };
  const close = () => m.remove(), run = n => { const i = items[n]; if (i) { close(); i.run(); } };
  inp.addEventListener('input', () => { sel = 0; draw(); });
  inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); } else if (e.key === 'Enter') run(sel); else if (e.key === 'Escape') close(); });
  m.addEventListener('click', e => { if (e.target === m) return close(); const b = e.target.closest('.it'); if (b) run(+b.dataset.n); });
  draw(); inp.focus();
}
$('#bSearch').onclick = palette;
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); } else if (e.key === '/' && !e.target.matches('input,textarea,select') && !$('.cmd')) { e.preventDefault(); palette(); } });
$('#who').onclick = () => go('#preferences');

// generic navigation buttons on pages
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g && $('#page').contains(g)) { e.preventDefault(); e.stopPropagation(); go(g.dataset.go); } }, true);
addEventListener('beforeunload', () => { if (CS.ready) { persistCircuit(); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} } });

/* =====================================================================
   WORKSPACE v2 · pill toolbar · annotations · lessons strip · inspector extras
   ===================================================================== */
const LT = { 'first-circuit': 'D', 'ohms-law': 'R', series: 'R', divider: 'R', 'led-resistor': 'D', parallel: 'R', switching: 'S', rc: 'C', inductor: 'L', storage: 'C', indicator: 'D', reference: 'V', kcl: 'R', power: 'R', 'series-batteries': 'V', 'rc-discharge': 'C' };
const thumbFor = l => { const th = CS.thumbs ? CS.thumbs() : {}; return l ? th[LT[l.id]] : null; };
const UI = { annot: true, strip: true };
try { Object.assign(UI, JSON.parse(localStorage.getItem('ca-ui') || '{}')); } catch (e) {}
const saveUI = () => { try { localStorage.setItem('ca-ui', JSON.stringify(UI)); } catch (e) {} };
const PI = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
function buildWorkspace() {
  // floating pill toolbar: reuses the lab's own camera buttons (their handlers stay intact) plus new controls
  const pill = document.createElement('div'); pill.className = 'pill'; pill.setAttribute('role', 'toolbar'); pill.setAttribute('aria-label', 'Workspace controls');
  const btn = (id, tip, icon) => `<button class="ib" id="${id}" data-tip="${tip}" aria-label="${tip}">${PI(icon)}</button>`;
  pill.innerHTML = btn('pUndo', 'Undo (Ctrl+Z)', '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>') + btn('pRedo', 'Redo (Ctrl+Y)', '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h2"/>') + '<span class="sep"></span>';
  ['bZout', 'bZin', 'bFit', 'bCamReset'].forEach(id => { const b = $('#' + id); if (b) pill.appendChild(b); });
  pill.insertAdjacentHTML('beforeend', '<span class="sep"></span>' + btn('pExplode', 'Exploded view (E)', '<path d="M12 3v6M12 15v6M3 12h6M15 12h6"/><path d="m9 9-3-3M15 9l3-3M9 15l-3 3M15 15l3 3"/>') + btn('pAssemble', 'Replay assembly (A)', '<path d="M12 3v10"/><path d="m8 9 4 4 4-4"/><rect x="5" y="16" width="14" height="5" rx="1.5"/>') + '<span class="sep"></span>' + btn('pAnnot', 'Annotations (N)', '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>') + btn('pStrip', 'Lessons strip (T)', '<path d="m6 15 6-6 6 6"/>') + btn('pWave', 'Analysis & waveforms', '<path d="M2 12h3l2-6 4 12 3-9 2 3h6"/>'));
  $('#stage').appendChild(pill);
  $('#pUndo').onclick = () => $('#bUndo').click(); $('#pRedo').onclick = () => $('#bRedo').click(); $('#pWave').onclick = () => $('#bDrawer').click();
  $('#pExplode').onclick = toggleExplode; $('#pAssemble').onclick = () => { if (CS.S3D.isExploded()) toggleExplode(); CS.S3D.assemble(); };
  $('#pAnnot').onclick = () => { UI.annot = !UI.annot; saveUI(); syncUI(); }; $('#pStrip').onclick = () => { UI.strip = !UI.strip; saveUI(); syncUI(); };
  // annotation layer
  const an = document.createElement('div'); an.className = 'annot'; an.id = 'annot'; an.innerHTML = '<svg aria-hidden="true"></svg>'; $('#stage').appendChild(an);
  an.addEventListener('click', e => { const cl = e.target.closest('.cl'); if (!cl) return; const c = CS.byId(+cl.dataset.id); if (!c) return; if (c.t === 'S' && !CS.S3D.isExploded()) { CS.select(c.id); } else CS.select(c.id); CS.S3D.focus(c, true); onPick(c); });
  an.addEventListener('pointerover', e => { const cl = e.target.closest('.cl'); CS.S3D.setHover(cl ? +cl.dataset.id : null); });
  an.addEventListener('pointerout', e => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.cl')) CS.S3D.setHover(null); });
  // lessons strip
  const st = document.createElement('div'); st.className = 'lstrip'; st.id = 'lstrip'; st.setAttribute('aria-label', 'Learning path'); st.innerHTML = '<div class="lp-h"><b>Learning path</b><span id="lpPos"></span><span class="lp-sp"></span><button class="nav" data-d="-1" aria-label="Previous lessons"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg></button><button class="nav" data-d="1" aria-label="More lessons"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button></div><div class="sc" id="lsc" role="list"></div>';
  $('#drawer').before(st);
  st.addEventListener('click', e => { const n = e.target.closest('.nav'); if (n) { const sc = $('#lsc'); sc.scrollBy({ left: +n.dataset.d * Math.max(240, sc.clientWidth * 0.8), behavior: 'smooth' }); return; } const c = e.target.closest('.lcard'); if (c) go('#lab-' + c.dataset.id); });
  syncUI();
}
function syncUI() {
  $('#pAnnot').classList.toggle('on', UI.annot); $('#pStrip').classList.toggle('on', UI.strip); $('#pExplode').classList.toggle('on', CS.S3D.isExploded());
  $('#stage').classList.toggle('annot-on', UI.annot); $('#annot').hidden = !UI.annot; $('#lstrip').classList.toggle('hide', !UI.strip);
  setTimeout(() => CS.S3D.resize(), 340);
}
function toggleExplode() {
  const on = CS.S3D.setExploded(!CS.S3D.isExploded()); syncUI();
  if (on) { CS.setTool('sel'); CS.view('iso'); CS.S3D.fit(CS.S.comps); CS.S3D.CAM.goal.r *= 1.12; }
  CS.toast(on ? 'Exploded view: parts lifted off their pads. Click any part to inspect it (editing is paused).' : 'Parts reassembled onto the board');
}
function renderStrip() {
  const sc = $('#lsc'); if (!sc) return;
  const nDone = LESSONS.filter(lessonDone).length, ai = LESSONS.indexOf(active);
  const pos = $('#lpPos'); if (pos) pos.textContent = (ai >= 0 ? `Lesson ${ai + 1} of ${LESSONS.length}` : `${LESSONS.length} lessons`) + ` · ${nDone} complete`;
  sc.innerHTML = LESSONS.map((l, i) => { const th = thumbFor(l), dn = lessonDone(l), sd = stepsDone(l), tr = trackOf(l.track), on = active === l;
    return `<button class="lcard${on ? ' on' : ''}${dn ? ' done' : ''}" role="listitem" data-id="${l.id}" style="--tc:${tr ? tr.color : 'var(--cyan)'}" title="${esc(l.summary)}" ${on ? 'aria-current="step"' : ''}>
      <span class="lnum">${dn ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>' : i + 1}</span>
      ${th ? `<img alt="" src="${th}">` : '<span class="noimg"></span>'}
      <span class="lt"><b>${esc(l.title)}</b><small>${on ? '<em>Current</em> · ' : ''}${sd}/${l.steps.length} steps · ${l.mins} min</small></span>
      <i class="lpb"><u style="width:${(100 * sd / l.steps.length).toFixed(0)}%"></u></i></button>`; }).join('');
  const on = sc.querySelector('.lcard.on'); if (on) sc.scrollTo({ left: on.offsetLeft - sc.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
}
// annotations: callout cards placed along the top and bottom of the stage, linked to each part by a dashed leader
const TYPE_ICON = {
  V: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M10 2h4M12 9v4M10 11h4"/>', R: '<path d="M2 12h4l2-4 3 8 3-8 3 8 2-4h3"/>', D: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z"/>',
  C: '<path d="M2 12h8M14 12h8M10 5v14M14 5v14"/>', L: '<path d="M2 14h3a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0h2"/>', S: '<circle cx="5" cy="15" r="2"/><circle cx="19" cy="15" r="2"/><path d="m6.5 13.5 11-6"/>',
};
const DESC = { V: 'Pushes current around the loop', R: 'Limits current · drops voltage', D: 'Emits light above its forward voltage', C: 'Stores charge · smooths changes', L: 'Stores energy in a magnetic field', S: 'Click to open or close the loop' };
let annotN = 0;
function annotTick() {
  requestAnimationFrame(annotTick);
  if (!CS.ready || CS.hidden) return;
  if (!UI.annot) { const u = $('#bUndo'), pu = $('#pUndo'); if (pu && u) pu.disabled = u.disabled; const r = $('#bRedo'), pr = $('#pRedo'); if (pr && r) pr.disabled = r.disabled; return; }
  const an = $('#annot'), stage = $('#stage'); if (!an) return;
  const W = stage.clientWidth, H = stage.clientHeight, names = CS.names(), E = CS.eng, S = CS.S;
  const order = { V: 0, D: 1, R: 2, C: 3, L: 4, S: 5 };
  let parts = S.comps.filter(c => order[c.t] != null).sort((a, b) => (b.id === S.sel) - (a.id === S.sel) || order[a.t] - order[b.t]).slice(0, W < 520 ? 2 : W < 800 ? 3 : 6);
  if (CS.S3D.fromBelow()) parts = [];
  // stable DOM per part id
  const have = new Map([...an.querySelectorAll('.cl')].map(n => [+n.dataset.id, n]));
  const keep = new Set(parts.map(c => c.id));
  have.forEach((n, id) => { if (!keep.has(id)) { n.remove(); an.querySelector(`.dot[data-id="${id}"]`)?.remove(); } });
  const r0 = stage.getBoundingClientRect(), cvr = $('#gl').getBoundingClientRect();
  const items = parts.map(c => {
    let n = have.get(c.id); if (!n) { n = document.createElement('div'); n.className = 'cl'; n.dataset.id = c.id; an.appendChild(n); const d = document.createElement('i'); d.className = 'dot'; d.dataset.id = c.id; an.appendChild(d); requestAnimationFrame(() => n.classList.add('in')); }
    const x = c.t === 'G' ? c.x1 : (c.x1 + c.x2) / 2, y = c.t === 'G' ? c.y1 : (c.y1 + c.y2) / 2;
    const h = ({ V: 1.6, R: 1.0, D: 1.6, C: 1.5, L: 1.5, S: 1.2 }[c.t] || 1) + (CS.S3D.liftOf ? CS.S3D.liftOf(c.id) : 0);
    const p = CS.S3D.project(x, y, h); return { c, n, ax: p.x + cvr.left - r0.left, ay: p.y + cvr.top - r0.top };
  });
  if (annotN++ % 10 === 0 || items.some(it => !it.n.dataset.h)) items.forEach(({ c, n }) => {
    const V = Math.abs(c.V || 0), I = Math.abs(c.I || 0); let val = '', live = '';
    if (c.t === 'V') { val = E(c.v, 'V'); live = E(I, 'A'); }
    else if (c.t === 'R') { val = E(c.v, 'Ω'); live = E(I, 'A'); }
    else if (c.t === 'D') { val = c.color; live = c.burnt ? 'burned out' : E(I, 'A'); }
    else if (c.t === 'C') { val = E(c.v, 'F'); live = E(V, 'V'); }
    else if (c.t === 'L') { val = E(c.v, 'H'); live = E(I, 'A'); }
    else if (c.t === 'S') { val = c.on ? 'closed' : 'open'; live = c.on ? 'conducting' : 'no current'; }
    const sel = c.id === S.sel, lit = c.t === 'D' && !c.burnt && I > 0.002;
    const html = `<span class="ti">${PI(TYPE_ICON[c.t] || '')}</span><b>${esc(names[c.id])}</b><span class="tv">${esc(val)}</span><span class="tl${c.burnt ? ' bad' : lit ? ' ok' : ''}">${esc(live)}</span>${sel ? `<span class="td"><em>${esc(CS.P[c.t].name)}</em> ${DESC[c.t] || ''}</span>` : ''}`;
    if (n.dataset.h !== html) { n.innerHTML = html; n.dataset.h = html; n.dataset.w = ''; }
    n.classList.toggle('cur', sel); n.setAttribute('aria-label', `${names[c.id]}, ${CS.P[c.t].name}: ${val}, ${live}`);
  });
  // layout: each tag sits just above its part; tags are pushed apart so they never overlap each other or the canvas controls
  const top0 = 50, bot0 = H - 74, placed = [], GAP = 6;
  items.sort((p1, p2) => p1.ay - p2.ay);
  let path = '';
  items.forEach(it => {
    const n = it.n; if (!n.dataset.w) { n.dataset.w = n.offsetWidth; n.dataset.hh = n.offsetHeight; }
    const w = +n.dataset.w || 120, h = +n.dataset.hh || 28;
    let x = Math.max(8, Math.min(W - w - 8, it.ax - w / 2)), y = it.ay - h - 26;
    if (y < top0) y = it.ay + 26;   // no room above: hang the tag below its part
    for (let k = 0; k < 12; k++) {
      const hit = placed.find(r => x < r.x + r.w + GAP && x + w + GAP > r.x && y < r.y + r.h + GAP && y + h + GAP > r.y);
      if (!hit) break;
      const up = hit.y - h - GAP, dn = hit.y + hit.h + GAP;
      y = (up >= top0 && Math.abs(up - (it.ay - h - 26)) <= Math.abs(dn - (it.ay - h - 26))) ? up : dn;
    }
    y = Math.max(top0, Math.min(bot0 - h, y));
    placed.push({ x, y, w, h });
    const vis = it.ax > -20 && it.ax < W + 20 && it.ay > -20 && it.ay < H + 20;
    n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; n.style.visibility = vis ? '' : 'hidden';
    const ex = Math.max(x + 10, Math.min(x + w - 10, it.ax)), ey = y + h / 2 < it.ay ? y + h : y;
    if (vis) path += `M${ex.toFixed(1)},${ey.toFixed(1)} L${it.ax.toFixed(1)},${it.ay.toFixed(1)} `;
    const d = an.querySelector(`.dot[data-id="${it.c.id}"]`); if (d) { d.style.transform = `translate(${it.ax}px,${it.ay}px)`; d.style.visibility = vis ? '' : 'hidden'; d.classList.toggle('cur', it.c.id === S.sel); }
  });
  const svg = an.querySelector('svg'); if (svg.dataset.p !== path) { svg.innerHTML = `<path d="${path}"/>`; svg.dataset.p = path; }
  // canvas palette mirrors the header's undo/redo availability
  const u = $('#bUndo'), r = $('#bRedo'), pu = $('#pUndo'), pr = $('#pRedo'); if (pu && u && pu.disabled !== u.disabled) pu.disabled = u.disabled; if (pr && r && pr.disabled !== r.disabled) pr.disabled = r.disabled;
}
function onPick(c) { if (!c) return; setTab('insp'); const ins = $('.ptabs [data-tab="insp"]'); if (ins) { ins.querySelector('.bd').hidden = true; ins.classList.remove('pulse'); } }
CS.onPick = onPick;
// inspector extras: what this part connects to + one-click AI explanation
function connections(c) {
  const node = nodesAndNetlist(), names = CS.names(), my = c.t === 'G' ? [node(c)] : node(c), out = [];
  [...new Set(my)].forEach(n => {
    const others = CS.S.comps.filter(o => o !== c && o.t !== 'W' && (o.t === 'G' ? node(o) === n : node(o).includes(n)));
    out.push({ n, others: others.map(o => ({ id: o.id, nm: names[o.id] })) });
  });
  return out;
}
CS.onProps = (c, body) => {
  if (!c) return; const con = connections(c), names = CS.names();
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = `<div class="ctitle">Connections</div><div class="conn">${con.map(k => `<div class="nd"><span>${k.n}</span><div>${k.others.length ? k.others.map(o => `<span class="pchip" data-part="${esc(o.nm)}" data-pid="${o.id}">${esc(o.nm)}</span>`).join('') : '<span class="muted" style="font-size:12px">nothing else connected</span>'}</div></div>`).join('')}</div>
    <div class="aiex" style="margin-top:10px"><button class="lbtn" data-ai="what">${ICO.spark.replace('<svg', '<svg width="13" height="13"')}Explain ${esc(names[c.id])} with AI</button><button class="lbtn" data-ai="change">What if I change it?</button></div>`;
  const first = body.querySelector('.card'); if (first && first.nextSibling) first.after(card); else body.appendChild(card);
  card.addEventListener('click', e => {
    const ch = e.target.closest('[data-pid]'); if (ch) { const o = CS.byId(+ch.dataset.pid); if (o) { CS.select(o.id); CS.S3D.focus(o); } return; }
    const a = e.target.closest('[data-ai]'); if (!a) return; const nm = names[c.id];
    if (!T.fn) { CS.toast('The AI tutor works when this app is opened on claude.ai'); return; }
    if (a.dataset.ai === 'what') send(`Explain what [[${nm}]] is doing in my circuit right now: its role, the numbers on it, and how it relates to the parts it connects to.`, { label: `Explain ${nm}` });
    else send(`What would happen in my circuit if I changed [[${nm}]]? Give one concrete change to try and predict the new readings with numbers.`, { label: `What if I change ${nm}?` });
  });
};
function headerProg() {
  const box = $('#modprog'); if (!box) return;
  const tr = active ? trackOf(active.track) : null, ls = tr ? LESSONS.filter(l => l.track === tr.id) : LESSONS;
  const d = ls.filter(lessonDone).length;
  const cr = $('#crumb'); if (cr) { const t = active ? `${LESSONS.indexOf(active) + 1}. ${active.title}` : (typeof challenge !== 'undefined' && challenge ? 'Challenge' : 'Free lab'); if (cr.textContent !== t) cr.textContent = t; cr.title = t; }
  box.innerHTML = `<span class="ic">${ICO.book.replace('<svg', '<svg width="15" height="15"')}</span>${esc(tr ? tr.title.toUpperCase() : 'COURSE')}<span class="pb"><i style="width:${100 * d / ls.length}%"></i></span><em>${d}/${ls.length}</em>`;
}
function clock() { const c = $('#clock'); if (!c) return; const d = new Date(); c.innerHTML = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase() + '<br>' + d.toLocaleTimeString('en-GB'); }
setInterval(clock, 1000); clock();
document.addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select') || CS.hidden || e.ctrlKey || e.metaKey || e.altKey || $('.cmd,.onb')) return;
  const k = e.key.toLowerCase();
  if (k === 'e') { e.preventDefault(); toggleExplode(); } else if (k === 'a' && !e.shiftKey) { e.preventDefault(); $('#pAssemble').click(); } else if (k === 'n') { e.preventDefault(); $('#pAnnot').click(); } else if (k === 't') { e.preventDefault(); $('#pStrip').click(); }
});
/* header File menu: the lab's own buttons live inside it, so their handlers are unchanged */
(() => {
  const fb = $('#bFile'), pop = $('#fpop'); if (!fb || !pop) return;
  const items = () => [...pop.querySelectorAll('.mi')];
  const tip = fb.dataset.tip; const open = v => { pop.hidden = !v; fb.setAttribute('aria-expanded', v); fb.classList.toggle('on', v); if (v) delete fb.dataset.tip; else fb.dataset.tip = tip; if (v) items()[0].focus(); };
  fb.addEventListener('click', e => { e.stopPropagation(); open(pop.hidden); });
  pop.addEventListener('click', e => { if (e.target.closest('.mi')) setTimeout(() => open(false), 0); });
  pop.addEventListener('keydown', e => { const l = items(), i = l.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); open(false); fb.focus(); } });
  document.addEventListener('click', e => { if (!pop.hidden && !e.target.closest('.fmenu')) open(false); });
})();
buildWorkspace();
whenReady(() => { try { if (!localStorage.getItem('cs-prefs')) { CS.setFx('legend', false); CS.setFx('mini', false); } } catch (e) {} renderStrip(); requestAnimationFrame(annotTick); });

/* ---------- theme (ivory blueprint ↔ premium dark) ---------- */
function setTheme(dark) {
  const h = document.documentElement; h.classList.add('theming'); setTimeout(() => h.classList.remove('theming'), 450);
  if (dark) h.dataset.theme = 'dark'; else delete h.dataset.theme;
  try { localStorage.setItem('ca-theme', dark ? 'dark' : 'light'); } catch (e) {}
  const lb = $('#themeLb'); if (lb) lb.textContent = dark ? 'Light mode' : 'Dark mode';
  $$('[data-theme-set]').forEach(b => b.classList.toggle('on', (b.dataset.themeSet === 'dark') === dark));
}
const isDark = () => document.documentElement.dataset.theme === 'dark';
$('#bTheme').onclick = () => setTheme(!isDark());
if ($('#themeLb')) $('#themeLb').textContent = isDark() ? 'Light mode' : 'Dark mode';

/* ---------- boot ---------- */
syncDot(); renderQuick(); renderChat();
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => route(true)); else route(true);
initTutor(); initCloud();
VIEWS.home = viewHome; VIEWS.learn = viewLearn; VIEWS.progress = viewProgress; VIEWS.preferences = viewSettings;
window.ACADEMY = { setTheme, renderMD, VIEWS, esc, ICO, save, logEvent, note, celebrate, toastP, whenReady, openInLab, stats, thumbFor, LESSONS, TRACKS, lessonDone, trackOf, P: () => P, go, send, quizMe, ctx, labState, store, T, setTab, active: () => active, palette };
})();
