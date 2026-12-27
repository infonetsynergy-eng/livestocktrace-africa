// The farm app's screens. They read only the copy on this phone, so they work the same with and without internet.
import { codeIn, show } from './codes.js';
import { FORMS, PAST, ROLES, waiting } from './forms.js';
import { load, scan } from './scan.js';
import * as service from './service.js';

const SITE = 'https://livestocktrace.netlify.app/', DAY = 864e5;
const JOBS = ['farm', 'officer', 'vet', 'market'], GROUPS = ['Animals', 'Health', 'Moving'], APPROVALS = ['accept', 'approve'];
const $ = (id) => document.getElementById(id), page = $('page');
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const country = (c) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch { return c; } };
const many = (n, a, b) => `${n} ${n === 1 ? a : b}`, records = (n) => many(n, 'record', 'records');
const paint = (html) => { page.innerHTML = html; };
const facts = (list, kind = '') => `<dl class="${kind}">${list.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>`;
/** A status is always a small square and a word, never a colour alone. */
const st = (kind, word) => `<span class="st ${kind}">${h(word)}</span>`;
const STATES = { farm: ['ok', 'Alive'], transit: ['warn', 'On the road'], slaughtered: ['off', 'Slaughtered'], dead: ['off', 'Dead'] };
const state = (a) => a.missing ? st('bad', 'Missing') : st(...STATES[a.status]);
class Problem extends Error { constructor(message, focus) { super(message); this.focus = focus; } }

/** Everything a screen needs, or null when nobody is signed in or no copy has arrived yet. */
function context() {
  const x = service.data(); if (!x) return null;
  const jobs = x.me.roles.filter((r) => JOBS.includes(r.role)); let i = 0; try { i = Number(localStorage.getItem('job.' + x.now)) || 0; } catch { /* the first */ }
  const j = jobs[i] ?? jobs[0]; x.jobs = jobs; x.job = j; if (!j) return x;
  x.org = j.org_id; x.role = j.role; x.rights = (x.work.rights.find((r) => r.org === j.org_id && r.role === j.role)?.types ?? []).filter((t) => FORMS[t] && (GROUPS.includes(FORMS[t].group) || ['accept', 'dispute', 'arrive', 'approve', 'correct'].includes(t)));
  x.places = x.me.places.filter((p) => p.org_id === j.org_id); x.day = day; x.show = show; x.name = (s) => x.species.find((z) => z.id === s)?.label ?? s;
  x.days = Math.floor((x.time - x.person.contact) / DAY); return x;
}

/* ---------- the connection line ---------- */
let trouble = null;
function line(x) {
  const b = $('line'), n = x?.unsent.length ?? 0, on = service.online(); b.hidden = !x; if (!x) return;
  const old = n ? Math.floor((x.time - x.unsent[0].made) / DAY) : 0, out = x.person.out;
  b.className = 'noprint' + (out || trouble || old >= 1 ? ' bad' : n || !on ? ' off' : '');
  b.textContent = service.syncing() ? n ? `Sending ${records(n)}` : 'Updating' : out ? `${n ? `${records(n)} waiting to send. ` : ''}Sign in again` : trouble ? trouble : n ? `${records(n)} waiting to send${old >= 1 ? ` for ${many(old, 'day', 'days')}. Connect to the internet.` : on ? '. Tap to send.' : ''}` : on ? 'All records are sent' : 'No connection. You can keep working.';
}
/** Sends and updates. The screen is redrawn only if nobody is filling in a form. */
async function sync() {
  const x = context(); if (!service.state().now || x?.person.out || !service.online()) { line(x); return; }
  const going = service.sync(); trouble = null; line(x);
  try { await going; } catch (e) { if (!e.offline && e.status !== 401) trouble = e.status === 429 ? 'The service is busy. Your records are safe and will be sent soon.' : `Not sent yet. ${e.message}`; else if (e.status === 401 && !service.state().now) notice = e.message; }
  const at = location.hash; if (at.startsWith('#do-') || at === '#saved' || page.querySelector('form[data-busy]')) line(context()); else route(true);
}

/* ---------- sign in ---------- */
let notice = '';
function onSubmit(f) {
  const form = page.querySelector('form'), b = form.querySelector('button[type=submit],button:not([type])'), err = form.querySelector('.err');
  form.onsubmit = async (e) => { e.preventDefault(); if (b.disabled) return; b.disabled = true; err.textContent = ''; try { await f(form); } catch (x) { if (!(x instanceof service.Failed || x instanceof Problem)) console.error(x); err.textContent = x.message || 'Something went wrong'; err.scrollIntoView({ block: 'center' }); x.focus?.focus(); } finally { b.disabled = false; } };
}
function signInPage(again) {
  const text = notice; notice = '';
  paint(`<div class="narrow"><h1>Sign in</h1>${text ? `<p class="box warn">${h(text)}</p>` : ''}<p>${again ? 'Your records are safe on this phone. Sign in again to send them.' : 'You need the internet once, to sign in. After that you can work without it.'}</p><p class="box">First time, or forgot your password? Open the one-time link you were given and choose a password. Then sign in here.</p><form novalidate data-busy>
  <div class="f"><label for="username">Sign-in name</label><input id="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" value="${h(again)}"></div>
  <div class="f"><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" maxlength="72"></div>
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Sign in</button>${service.state().people.length ? '<a class="btn two" href="#people">Choose a person</a>' : ''}</div></form></div>`);
  onSubmit(async () => {
    const n = $('username'), p = $('password'); if (!n.value.trim()) throw new Problem('Type your sign-in name', n); if (!p.value) throw new Problem('Type your password', p);
    try { await service.signIn(n.value.trim(), p.value); } catch (e) { throw e.offline ? new Problem('There is no connection. Connect to the internet to sign in.') : e; }
    paint('<p role="status" class="lead">Getting your animals onto this phone</p>'); go('#'); await sync();
  });
}
function peoplePage(x) {
  const s = service.state();
  paint(`<div class="narrow"><h1>Who is working?</h1><ul class="pick">${s.people.map((p) => `<li><button data-be="${h(p.user)}" ${p.user === s.now ? 'aria-current="true"' : ''}><strong>${h(p.username)}</strong><small>${h(p.label)}${p.waiting ? `. ${records(p.waiting)} waiting to send` : ''}</small></button></li>`).join('')}</ul>
  ${x?.jobs?.length > 1 ? `<h2>Working as</h2><ul class="pick">${x.jobs.map((r, i) => `<li><button data-job="${i}" ${r === x.job ? 'aria-current="true"' : ''}><strong>${h(ROLES[r.role])}</strong><small>${h(r.organisation)}</small></button></li>`).join('')}</ul>` : ''}
  <p class="err" role="alert"></p><div class="acts"><button class="btn two" data-add>Add another person</button>${s.now ? `<button class="btn two" data-out>Sign out ${h(x?.person.username ?? '')}</button>` : ''}</div>
  <p class="soft">Signing out removes this person's animals from the phone. Everything already sent stays safe online.</p></div>`);
}

/* ---------- today ---------- */
function answers(x) {
  return x.told.map((q) => { const r = q.answer, bad = r.outcome === 'rejected', held = r.outcome === 'held'; return `<div class="box ${bad ? 'bad' : 'warn'}"><p><strong>${h(q.title)}: ${bad ? 'not accepted' : held ? 'waiting for your administrator' : 'saved, but check this'}</strong></p><p>${h(subject(x, q.record))}</p><p>${h(bad || held ? r.reason : r.warnings.join('. '))}</p>${bad ? '<p>Nothing was saved online. Record it again if it is still true.</p>' : ''}<button class="btn two small" data-seen="${h(q.id)}">I have read this</button></div>`; }).join('');
}
const subject = (x, { d, at }) => { const c = d.code ? [d.code] : d.animals ?? []; return `${c.length ? c.slice(0, 3).map(show).join(', ') + (c.length > 3 ? ` and ${c.length - 3} more` : '') + ', ' : ''}${when(at)}`; };
const clockBox = (x) => x.clock === 'ok' ? '' : `<p class="box ${x.clock === 'behind' ? 'bad' : 'warn'}">${x.clock === 'behind' ? "Your phone's date or time is wrong. Correct it in the phone's settings before you record anything." : `Check your phone's clock. It says ${h(when(Date.now()))}. A wrong time can cause a record to be refused.`}</p>`;
const longBox = (x) => x.days >= 14 ? `<p class="box warn">This phone has not reached the service for ${x.days} days. You can still record, but accepting and approving must wait until you connect.</p>` : '';
const allowed = (x, t) => x.rights.includes(t) && !(x.days >= 14 && APPROVALS.includes(t));
function home(x) {
  const list = waiting(x.work, x).filter(([t]) => allowed(x, t)), groups = Object.fromEntries(GROUPS.map((g) => [g, Object.keys(FORMS).filter((t) => FORMS[t].group === g && x.rights.includes(t))]));
  paint(`<div class="head"><div><h1>${h(x.job.organisation)}</h1><p>${h(ROLES[x.role])}. Animals last updated ${h(when(x.person.contact))}.</p></div></div>${clockBox(x)}${longBox(x)}${answers(x)}
  ${list.length ? `<section class="sec"><h2>Waiting for you<small>${list.length}</small></h2><ul class="todo">${list.map(([t, i, a, b]) => `<li><a href="#do-${t}${i ? '/' + h(encodeURIComponent(i)) : ''}"><strong>${h(a)}</strong><small>${h(b)}</small><span class="go">Open</span></a></li>`).join('')}</ul></section>` : ''}
  ${Object.entries(groups).filter(([, l]) => l.length).map(([g, l]) => `<section class="sec"><h2>${h(g)}</h2><div class="grid">${l.map((t) => `<a class="btn two" href="#do-${t}">${h(FORMS[t].title)}</a>`).join('')}</div></section>`).join('')}`);
}
function queuePage(x) {
  paint(`<div class="narrow"><h1>${x.unsent.length ? `${records(x.unsent.length)} waiting to send` : 'All records are sent'}</h1>${x.unsent.length ? `<p>They are signed and kept on this phone. They are sent by themselves when there is a connection. Do not remove the app before then.</p><div class="acts"><button class="btn" data-send ${service.online() ? '' : 'disabled'}>${service.online() ? 'Send now' : 'No connection'}</button></div><ul class="queue">${x.unsent.map((q) => `<li><strong>${h(q.title)}</strong><small>${h(subject(x, q.record))}</small></li>`).join('')}</ul>` : '<div class="acts"><button class="btn two" data-send>Update my animals</button></div>'}</div>`);
}

/* ---------- recording ---------- */
const herd = (a) => `${h(a.breed || '')}${a.breed && (a.group || a.sex) ? ', ' : ''}${a.group ? `${a.head_left} head` : h(a.sex ?? '')}`;
const back = (title, text) => paint(`<h1>${title}</h1><p>${text}</p><div class="acts"><a class="btn" href="#">Back to today</a></div>`);
function record(x, type, id) {
  const form = FORMS[type]; if (!form) return go('#');
  if (!x.rights.includes(type)) return back('Not part of this job', 'This kind of record belongs to another role.');
  if (!allowed(x, type)) return back('Connect first', 'This phone has been without a connection for 14 days or more. Connect it before you accept or approve.');
  x.id = id; if (form.find) { x.item = form.find(x.work, id); if (!x.item) return back('Already done', 'This is no longer waiting.'); }
  const fields = form.fields(x), wide = x.role === 'vet', stock = x.animals.filter((a) => (wide || a.held_by_us) && a.status === 'farm' && a.head_left > 0);
  x.heads = (codes) => stock.filter((a) => codes.includes(a.code)).reduce((n, a) => n + a.head_left, 0);
  const rowsFor = (f) => stock.filter((a) => (!f.groups || a.group && a.head_left > 1) && (f.lost ? a.missing : !a.missing || f.kind === 'animals' && ['feed', 'treat', 'vaccinate'].includes(type)) && !(type === 'offer' && a.offered));
  const animalRows = (f) => { const l = rowsFor(f), more = f.kind === 'animals'; return l.length ? `${l.length > 6 ? '<input class="filter" type="search" placeholder="Search by code, breed or kind" aria-label="Search animals">' : ''}<div class="rows">${l.map((a) => `<label data-find="${h(`${a.code} ${show(a.code)} ${a.breed ?? ''} ${x.name(a.species)}`.toLowerCase())}"><input type="${more ? 'checkbox' : 'radio'}" name="${f.k}" value="${h(a.code)}" ${a.code === id || l.length === 1 && !more ? 'checked' : ''}><span><strong>${h(x.name(a.species))} ${h(show(a.code))}</strong><small>${herd(a)}</small></span></label>`).join('')}</div><button type="button" class="btn two small" data-scanfor="${f.k}">Scan a tag</button>` : `<p class="soft">${f.lost ? 'No animal is reported missing.' : 'No animal is here yet.'}</p>`; };
  const placeOptions = (f) => `<option value="">Choose</option>${x.directory.flatMap((o) => o.places.filter((p) => f.kinds.includes(p.kind) && (f.self || o.id !== x.org)).map((p) => `<option value="${h(o.id)}|${h(p.id)}">${h(p.name)}${p.name === o.name ? '' : ` (${h(o.name)})`}, ${h([p.region, country(p.country)].filter(Boolean).join(', '))}</option>`)).join('')}`;
  const today = new Date(x.time).toISOString().slice(0, 10);
  const one = (f) => {
    const opt = f.optional ? ' <span class="opt">(optional)</span>' : '', wrap = (inner, group) => `<div class="f" data-k="${f.k ?? ''}">${group ? `<fieldset><legend>${h(f.label)}${opt}</legend>${inner}</fieldset>` : `<label for="v-${f.k}">${h(f.label)}${opt}</label>${inner}`}${f.hint ? `<small>${h(f.hint)}</small>` : ''}</div>`, v = f.value ?? '';
    switch (f.kind) {
      case 'note': return `<p class="box">${h(f.text)}</p>`;
      case 'facts': return facts(f.facts);
      case 'text': return wrap(`<input id="v-${f.k}" maxlength="120" value="${h(v)}" autocomplete="off">`);
      case 'code': return wrap(`<div class="line"><input id="v-${f.k}" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="btn two small" data-scanfor="${f.k}">Scan</button></div>`);
      case 'number': return wrap(`<input id="v-${f.k}" type="number" inputmode="${f.step === 1 ? 'numeric' : 'decimal'}" step="${f.step ?? 'any'}" value="${h(v)}">`);
      case 'date': return wrap(`<input id="v-${f.k}" type="date" ${f.past ? `max="${today}"` : ''} ${f.future ? `min="${today}"` : ''}>`);
      case 'select': return f.options.length ? wrap(`<select id="v-${f.k}">${f.options.length > 1 && !v ? '<option value="">Choose</option>' : ''}${f.options.map(([k, l]) => `<option value="${h(k)}" ${k === v || k === id ? 'selected' : ''}>${h(l)}</option>`).join('')}</select>`) : `<p class="box warn">${h(f.empty ?? 'No place is set up for this yet. Ask your administrator.')}</p>`;
      case 'choice': return wrap(`<div class="choice">${f.options.map(([k, l]) => `<label><input type="radio" name="${f.k}" value="${h(k)}" ${k === v ? 'checked' : ''}><span>${h(l)}</span></label>`).join('')}</div>`, true);
      case 'place': return wrap(`<select id="v-${f.k}">${placeOptions(f)}</select><details><summary>A farm that is not in the list</summary><p class="soft">Finding a new farm needs a connection. After that it stays in your list.</p><div class="line"><input id="farmname" aria-label="Exact name of the farm" placeholder="Exact name of the farm" maxlength="120"><button type="button" class="btn two small" data-farm>Find</button></div><p class="soft" id="farmmsg" role="status"></p></details>`);
      default: return wrap(animalRows(f), true);
    }
  };
  paint(`<div class="narrow"><a class="back" href="#">Back to today</a><h1>${h(form.title)}</h1>${clockBox(x)}<form novalidate data-busy>${fields.map(one).join('')}
  <details class="when"><summary>It happened earlier</summary><div class="f"><label for="when">Date and time</label><input id="when" type="datetime-local"></div></details>
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Sign and save</button>${form.other ? `<a class="btn two" href="#do-${form.other[0]}/${h(encodeURIComponent(id))}">${h(form.other[1])}</a>` : ''}</div></form></div>`);

  const el = page.querySelector('form'), box = (f) => el.querySelector(`[data-k="${f.k}"]`), asks = fields.filter((f) => f.k);
  const raw = (f) => { const l = [...el.querySelectorAll(`input[name="${f.k}"]:checked`)].map((i) => i.value); return f.kind === 'choice' || f.kind === 'animal' ? l[0] ?? '' : f.kind === 'animals' ? l : $('v-' + f.k)?.value.trim() ?? ''; };
  const values = () => Object.fromEntries(asks.map((f) => [f.k, raw(f)])), refresh = () => { const v = values(); for (const f of asks) if (f.when && box(f)) box(f).hidden = !f.when(v); };
  el.addEventListener('change', refresh); el.addEventListener('input', (e) => { refresh(); if (e.target.className !== 'filter') return; const q = e.target.value.trim().toLowerCase(); for (const r of e.target.nextElementSibling.children) r.hidden = !r.dataset.find.includes(q); }); refresh();
  el.addEventListener('click', async (e) => {
    const s = e.target.closest('button')?.dataset ?? {}, f = asks.find((z) => z.k === s.scanfor);
    if (f) scan((code) => { if (f.kind === 'code') { $('v-' + f.k).value = show(code); return; } const i = el.querySelector(`input[name="${f.k}"][value="${code}"]`); if (i) { i.checked = true; i.closest('label').hidden = false; i.focus(); refresh(); } else el.querySelector('.err').textContent = `${show(code)} is not in your list.`; });
    if ('farm' in s) { const p = fields.find((z) => z.kind === 'place'), name = $('farmname').value.trim(); if (!name) return; $('farmmsg').textContent = 'Looking'; try {
      const hit = (await service.find(name)).find((o) => o.name.toLowerCase() === name.toLowerCase()), at = hit?.places.find((z) => p.kinds.includes(z.kind)); x.directory = service.data().directory; $('v-' + p.k).innerHTML = placeOptions(p); if (at) $('v-' + p.k).value = `${hit.id}|${at.id}`; $('farmmsg').textContent = at ? `${hit.name} is chosen.` : 'No business has exactly that name.';
    } catch (z) { $('farmmsg').textContent = z.message; } }
  });

  onSubmit(async () => {
    const v = values(), out = {};
    for (const f of asks) {
      if (f.when && !f.when(v)) continue; const target = $('v-' + f.k) ?? el.querySelector(`input[name="${f.k}"]`); let a = v[f.k];
      if (!box(f)) throw new Problem('Something is missing before this can be saved. Read the message above.');
      if ($('v-' + f.k)?.validity.badInput) throw new Problem(`${f.label}: ${f.kind === 'date' ? 'choose a full date' : 'type a number'}`, target);
      if (!a.length) { if (f.optional) continue; throw new Problem(`Fill in “${f.label.replace(/\?$/, '')}”`, target); }
      if (f.kind === 'number') { a = Number(a); if (f.step === 1 && !Number.isInteger(a)) throw new Problem(`${f.label}: use a whole number`, target); if (a < (f.min ?? -Infinity)) throw new Problem(`${f.label}: at least ${f.min}`, target); if (a > (f.max ?? Infinity)) throw new Problem(`${f.label}: at most ${f.max}`, target); }
      if (f.kind === 'code') { a = codeIn(a); if (!a) throw new Problem('That tag code has a typing mistake', target); if (x.animals.some((z) => z.code === a)) throw new Problem('That tag is already on another animal', target); }
      if (f.kind === 'date' && (f.past && a > today || f.future && a < today)) throw new Problem(`${f.label}: ${f.past ? 'this cannot be in the future' : 'this date has passed'}`, target);
      if (f.kind === 'place') { const [to_org, to_location] = a.split('|'); a = { to_org, to_location }; }
      out[f.k] = a;
    }
    const d = JSON.parse(JSON.stringify(form.d(out, x))), earlier = $('when').value, at = earlier ? new Date(earlier) : null, codes = d.code && type !== 'register' ? [d.code] : d.animals ?? [];
    if (at && at > service.state().time) throw new Problem('The date and time cannot be in the future', $('when'));
    for (const c of codes) { const a = stock.find((z) => z.code === c), from = service.since(x, c); if (at && from && at < new Date(from)) throw new Problem(`${show(c)} was registered on ${when(from)}. Choose a later time.`, $('when')); if (['died', 'split'].includes(type) && a && d.head > a.head_left - (type === 'split' ? 1 : 0)) throw new Problem(type === 'died' ? `Only ${a.head_left} ${a.head_left === 1 ? 'is' : 'are'} left in this record` : 'Leave at least one animal in the first group'); }
    if (type === 'register' && d.born && new Date(d.born) > (at ?? new Date(x.time))) throw new Problem('The birth date is after the registration', $('v-born'));
    service.record({ type, title: form.title, d, at: at?.toISOString(), org: x.org, role: x.role });
    await saved(form, d); sync();
  });
}
async function saved(form, d) {
  const code = form.code && d[form.code === 'tag' ? 'code' : form.code]; history.replaceState(null, '', '#saved');
  paint(`<div class="narrow"><section class="result verified" role="status"><h1>Saved on this phone</h1><p>${h(form.title)}</p></section><p>The record is signed. It ${service.online() ? 'is being sent now' : 'will be sent when there is a connection'}. The line at the top shows what is still waiting.</p>
  ${code ? await labelFor(code) : ''}<div class="acts noprint"><a class="btn" href="#">Back to today</a>${code ? '<button class="btn two" data-print>Print the label</button>' : ''}</div></div>`);
  line(context()); scrollTo(0, 0); page.focus({ preventScroll: true });
}
// The record is already saved when this runs, so a square that can't be drawn must never look like a failed record.
async function labelFor(code) {
  let square = '';
  try {
    if (!window.qrcode) await load('lib/qrcode.js');
    const q = window.qrcode(0, 'M'); q.addData(`${SITE}#v-${code}`); q.make(); square = q.createSvgTag({ scalable: true, margin: 4 });
  } catch (e) { console.warn('The label could not be drawn', e); }
  return `<div class="label labelbox"><span class="stamp">Sample label</span>${square}<div class="no">${h(show(code))}</div><p>${square ? 'Anyone can scan this to see the public record.' : 'This phone could not draw the square to scan. Write the code on the tag.'}</p></div>`;
}

/* ---------- animals ---------- */
const mark = (a) => a.unsent ? ' <span class="mark">Not sent yet</span>' : '';
function animalsPage(x) {
  const rank = ['farm', 'transit', 'slaughtered', 'dead'], own = x.animals.some((a) => a.held_by_us), list = x.animals.filter((a) => !own || a.held_by_us).sort((a, b) => rank.indexOf(a.status) - rank.indexOf(b.status));
  paint(`<div class="head"><div><h1>Animals</h1><p>${many(list.length, 'record', 'records')} on this phone.</p></div></div><form class="type" novalidate><label for="find">Open a code</label><div><input id="find" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24"><button class="btn">Open</button><button type="button" class="btn two" data-find>Scan</button></div><p class="err" role="alert"></p></form>
  ${list.length ? `<ul class="packs">${list.map((a) => `<li><a href="#code-${h(a.code)}"><span class="no">${h(show(a.code))}</span><span>${h([x.name(a.species), a.breed, a.group && `${a.head_left} head`].filter(Boolean).join(', '))}${mark(a)}</span>${state(a)}</a></li>`).join('')}</ul>` : '<div class="none"><strong>No animal yet</strong><p>Animals appear here when you register them or accept them.</p></div>'}`);
  onSubmit(async () => { const c = codeIn($('find').value); if (!c) throw new Problem('That code has a typing mistake', $('find')); go('#code-' + c); });
}
async function codePage(x, code, live, quiet) {
  if (!quiet && service.online() && !x.person.out && !x.pending.some((q) => q.record.d.code === code && q.record.type === 'register')) service.fetchAnimal(code).then(() => { if (live()) codePage(context(), code, live, true); }).catch(() => { if (live() && page.querySelector('[data-looking]')) codePage(context(), code, live, true); });
  const a = service.animal(x, code), looking = !quiet && service.online();
  if (!a) return paint(`<h1>${looking ? 'Looking for this code' : 'Not on this phone'}</h1><p ${looking ? 'data-looking' : ''}>${h(show(code))}${looking ? '' : service.online() ? ' does not exist, or it belongs to another business.' : ' is not in the copy on this phone. Try again when there is a connection.'}</p><div class="acts"><a class="btn" href="#">Back to today</a><button class="btn two" data-public="${h(code)}">Open the public page</button></div>`);
  const act = (t, i = code) => allowed(x, t) ? `<a class="btn two" href="#do-${t}/${h(i)}">${h(FORMS[t].title)}</a>` : '', alive = a.status === 'farm' && a.head_left > 0, clear = a.clear_for_slaughter, first = a.history.find((e) => e.type === 'register' && e.event), label = await labelFor(code); if (!live()) return;
  const acts = alive && (a.held_by_us || x.role === 'vet') ? (a.missing ? ['found'] : ['weigh', 'feed', 'vaccinate', 'treat', ...(a.offered ? [] : ['offer']), 'depart', 'identify', 'retag', ...(a.group && a.head_left > 1 ? ['split'] : []), 'missing', 'died']).map((t) => act(t)).join('') + (first && a.held_by_us ? act('correct', first.event) : '') : '';
  paint(`<div class="plate ${a.missing ? 'bad' : alive ? clear ? '' : 'warn' : 'off'}"><a class="back" href="#animals">Animals</a><h1><span class="id">${h(show(code))}</span></h1><p class="state">${state(a)}${a.group ? `<span>${a.head_left} of ${a.head} head</span>` : ''}${mark(a)}</p>
  ${facts([['Species and breed', [x.name(a.species), a.breed].filter(Boolean).join(', ')], ['Sex', a.sex], ['Born', a.born ? `${day(a.born)}${a.born_estimated ? ' (estimate)' : ''}` : ''], ['Ear tag', a.visual], ['Official numbers', a.official.map((o) => `${o.value} (${o.issuer})`).join(', ')]], 'facts')}</div>
  ${a.missing ? '<p class="box bad">Reported missing or stolen</p>' : ''}${a.offered && alive ? '<p class="box">Offered to another business. Nothing changes until they accept.</p>' : ''}
  ${alive ? `<p class="box ${clear ? 'good' : 'warn'}">${clear ? 'No medicine hold is known on this phone' : clear === null ? 'Medicine history is not on this phone yet. Connect to see it.' : 'Not clear for slaughter: medicine waiting period'}</p>` : ''}
  ${acts ? `<section class="sec noprint"><h2>Record something</h2><div class="grid">${acts}</div></section>` : ''}
  ${a.treatments.length ? `<section class="sec"><h2>Medicine</h2>${facts(a.treatments.map((t) => [day(t.at), `${t.medicine}, ${t.approved ? `clear on ${day(t.clear_at)}` : 'waiting for a vet'}`]))}</section>` : ''}${a.vaccinations.length ? `<section class="sec"><h2>Vaccines</h2>${facts(a.vaccinations.map((t) => [day(t.at), `${t.product}, ${t.lot}`]))}</section>` : ''}
  <section class="sec"><h2>Timeline<small>Newest first</small></h2>${a.partial ? '<p class="soft">Earlier history appears after the next connection.</p>' : ''}<ol class="time">${[...a.history].reverse().map((e) => `<li class="${e.warnings.length ? 'w' : ''}"><time datetime="${h(e.at)}">${h(day(e.at))}</time><i></i><div><strong>${h(PAST[e.type] ?? e.type)}</strong>${e.warnings.length ? `<small class="warned">${h(e.warnings.join('. '))}</small>` : ''}<small>${h(ROLES[e.by] ?? e.by)}</small>${mark(e)}</div></li>`).join('')}</ol></section>
  <section class="sec"><h2>Label</h2>${label}</section><div class="acts noprint"><button class="btn two" data-print>Print the label</button><button class="btn two" data-public="${h(code)}">Open the public page</button></div>`);
}

/* ---------- moving about ---------- */
let visit = 0;
const go = (hash) => { if (location.hash === hash || hash === '#' && !location.hash) route(); else location.hash = hash; };
async function route(stay) {
  const mine = ++visit, live = () => mine === visit, at = decodeURIComponent(location.hash.slice(1)), [name, id] = at.split(/\/(.*)/s); if ($('scanner').open) $('scanner').close();
  try {
    const s = service.state(), x = context(), w = $('who'); line(x); w.hidden = !s.now; w.textContent = s.people.find((p) => p.user === s.now)?.username ?? ''; $('tabs').hidden = !x?.job;
    $('tabs').innerHTML = [['', 'Today'], ['animals', 'Animals'], ['queue', `To send${x?.unsent.length ? ` (${x.unsent.length})` : ''}`]].map(([k, l]) => `<a href="#${k}" ${at === k ? 'aria-current="page"' : ''}>${l}</a>`).join('');
    if (stay !== true) { scrollTo(0, 0); page.focus({ preventScroll: true }); }
    if (name === 'people' && s.people.length) return peoplePage(x);
    if (!s.now) return signInPage('');
    if (name === 'again') return signInPage(x?.person.username ?? s.people.find((p) => p.user === s.now).username);
    if (!x) return s.people.find((p) => p.user === s.now).out ? signInPage('') : paint(service.syncing() ? '<p role="status" class="lead">Getting your animals onto this phone</p>' : `<h1>Nearly ready</h1><p>${h(trouble ?? 'Your animals are not on this phone yet. Connect to the internet to get them.')}</p><div class="acts"><button class="btn" data-send>Try again</button></div>`);
    if (!x.job) return paint(`<h1>This app is for farms</h1><p>Your job uses the website instead of this app. If you are new, ask your administrator to set up your job.</p><div class="acts"><a class="btn" href="#people">Change person</a></div>`);
    if (name.startsWith('do-')) record(x, name.slice(3), id); else if (name.startsWith('code-')) { const c = codeIn(name.slice(5)); if (c) await codePage(x, c, live, stay === true); else go('#'); }
    else if (name === 'animals') animalsPage(x); else if (name === 'queue') queuePage(x); else home(x);
  } catch (e) { console.error(e); if (live()) paint(`<h1>This did not open</h1><p>${h(e instanceof service.Failed ? e.message : 'Something went wrong on this page.')} Your records are still kept on this phone.</p><div class="acts"><button class="btn" data-again>Try again</button></div>`); }
}
$('who').onclick = () => go('#people');
$('line').onclick = () => { const x = context(); if (x?.person.out) go('#again'); else if (service.online() && x?.unsent.length) sync(); else go('#queue'); };
page.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
  if ('again' in s) route(); if ('print' in s) service.print(); if ('find' in s) scan((c) => go('#code-' + c)); if (s.public) service.outside(`${SITE}#v-${s.public}`);
  if ('send' in s) { b.disabled = true; b.textContent = 'Working'; await sync(); route(true); }
  if (s.seen) { service.seen(s.seen); route(true); }
  if (s.be) { service.choose(s.be); trouble = null; go('#'); sync(); } if (s.job) { localStorage.setItem('job.' + service.state().now, s.job); go('#'); } if ('add' in s) { service.choose(null); go('#'); }
  if ('out' in s) { b.disabled = true; try { const u = service.state().now; await service.signOut(u); const rest = service.state().people[0]; if (rest) service.choose(rest.user); go('#'); } catch (x) { page.querySelector('.err').textContent = x.message; b.disabled = false; } }
});
addEventListener('hashchange', () => route());
/** Android's back button. False means the app should close. */
window.goBack = () => { if ($('scanner').open) { $('scanner').close(); return true; } if (!location.hash || location.hash === '#') return false; location.hash = ''; return true; };
let later = 0;
window.phoneSays = (what) => { clearTimeout(later); if (what === 'offline') line(context()); else later = setTimeout(sync, 1500); };
setInterval(() => { const x = context(); if (x && service.online() && !document.hidden && !service.syncing() && (x.unsent.length || x.time - x.person.contact > 9e5)) sync(); }, 60000);
route(); sync();
