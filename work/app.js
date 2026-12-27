// The work screens: sign in, see what is waiting, and record it.
import { draw } from '../art.js';
import { codeIn, show } from './codes.js';
import { add } from './files.js';
import { FORMS, KINDS, PAST, ROLES, waiting } from './forms.js';
import { load, scan } from './scan.js';
import * as service from './service.js';

const $ = (id) => document.getElementById(id), page = $('page');
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const country = (c) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch { return c; } };
const paint = (html) => { page.innerHTML = `<div class="wrap">${html}</div>`; };
const facts = (list) => `<dl>${list.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>`;
const link = (code) => `<a href="#code-${h(code)}">${h(show(code))}</a>`;
const TICK = '<svg class="i y" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>', CROSS = '<svg class="i n" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', WAIT = '<svg class="i w" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v9M12 19v.01"/></svg>';

let me = null, species = null, notices = [], offset = 0;
/** Which organisation and job the person is working as. Almost everyone has one. */
function job() {
  const jobs = me.roles.filter((r) => r.role !== 'admin'), list = jobs.length ? jobs : me.roles; let i = 0;
  try { i = Number(localStorage.getItem('work.job.' + me.user)) || 0; } catch { /* first one */ }
  return { ...(list[i] ?? list[0]), jobs: list, admin: me.roles.some((r) => r.role === 'admin' && r.org_id === (list[i] ?? list[0])?.org_id) };
}
async function context() {
  const work = await service.get('/v1/work'), j = job(); offset = new Date(work.now) - Date.now();
  const x = { work, org: j.org_id, role: j.role, admin: j.admin, rights: work.rights.find((r) => r.org === j.org_id && r.role === j.role)?.types ?? [], places: me.places.filter((p) => p.org_id === j.org_id), species, day, show, name: (s) => species.find((z) => z.id === s)?.label ?? s };
  return x;
}
async function ready() {
  const p = service.current(); if (!p) { me = null; return false; }
  if (me?.user !== p.user) { const [m, s] = await Promise.all([service.get('/v1/me'), species ?? service.get('/v1/species')]); species = s; me = m; }
  return true;
}

/* ---------- sign in ---------- */
const field = (k, label, input, hint = '') => `<div class="f"><label for="${k}">${h(label)}</label>${input}${hint ? `<small>${h(hint)}</small>` : ''}</div>`;
const secret = (k, label, kind, hint) => field(k, label, `<input id="${k}" type="password" autocomplete="${kind}" required maxlength="72">`, hint);
/** Runs a form once at a time and shows what went wrong beside its button. */
function onSubmit(f) {
  const form = page.querySelector('form'), b = form.querySelector('button[type=submit],button:not([type])'), err = form.querySelector('.err');
  form.onsubmit = async (e) => { e.preventDefault(); if (b.disabled) return; b.disabled = true; err.textContent = ''; try { await f(form); } catch (x) { if (!(x instanceof service.Refused || x instanceof service.Offline || x instanceof Problem)) console.error(x); err.textContent = x.message || 'Something went wrong'; err.scrollIntoView({ block: 'center' }); if (x.focus) x.focus.focus(); } finally { b.disabled = false; } };
}
class Problem extends Error { constructor(message, focus) { super(message); this.focus = focus; } }

function signInPage(message = '') {
  paint(`<div class="narrow"><h1>Sign in</h1><p>Record what happens to each animal, from the farm to the shop.</p>${message ? `<p class="box warn">${h(message)}</p>` : ''}<form novalidate>
  ${field('username', 'Sign-in name', '<input id="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" required>')}${secret('password', 'Password', 'current-password')}
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Sign in</button></div></form>
  <p class="soft">New here, or forgot your password? Ask your administrator for a link. Open it on this device to choose a password.</p></div>`);
  onSubmit(async () => { const n = $('username'), p = $('password'); if (!n.value.trim()) throw new Problem('Type your sign-in name', n); if (!p.value) throw new Problem('Type your password', p); await service.signIn(n.value.trim(), p.value); go('#'); });
}
async function joinPage(token, live) {
  paint('<p role="status" class="lead">Opening your link</p>');
  let i; try { i = await service.openLink(token); } catch (e) { if (live()) paint(`<div class="narrow"><h1>This link did not open</h1><p>${h(e.message)}</p><div class="acts">${e instanceof service.Offline ? '<button class="btn" data-again>Try again</button>' : ''}<a class="btn two" href="#">Sign in</a></div></div>`); return; }
  if (!live()) return; const team = i.usernames, many = team?.length > 1;
  paint(`<div class="narrow"><h1>${team ? 'Choose a password' : `Welcome, ${h(i.label)}`}</h1>
  ${many ? `<p>One password will open all ${team.length} of these sign-in names, so you can test each job:</p><ul class="names">${team.map((n) => `<li>${h(n)}</li>`).join('')}</ul>` : team ? `<p>This is for the sign-in name <strong>${h(team[0])}</strong>.</p>` : `<p>You are joining <strong>${h(i.organisation)}</strong> as <strong>${h(ROLES[i.role] ?? i.role)}</strong>.</p>`}
  <form novalidate>${team ? `<input type="text" autocomplete="username" value="${h(team[0])}" hidden>` : field('username', 'Choose a sign-in name', '<input id="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30">', '3 to 30 small letters, numbers or dashes')}
  ${secret('password', 'New password', 'new-password', 'At least 10 characters. Do not reuse one from another website.')}${secret('again', 'Type it again', 'new-password')}
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Save and sign in</button></div></form></div>`);
  onSubmit(async () => {
    const p = $('password'), a = $('again'), n = $('username'); if (n && !/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(n.value.trim())) throw new Problem('A sign-in name has 3 to 30 small letters, numbers or dashes', n);
    if (p.value.length < 10) throw new Problem('Choose a password of at least 10 characters', p); if (p.value !== a.value) throw new Problem('The two passwords are not the same', a);
    const { usernames } = await service.useLink(token, p.value, n?.value.trim()); history.replaceState(null, '', location.pathname);
    let first = null; for (const name of usernames) { const s = await service.signIn(name, p.value); first ??= s; } service.choose(first.user); me = null; if (many) notices.push({ good: true, text: 'All the sign-in names are ready. Tap the name at the top to change person.' }); go('#');
  });
}

/* ---------- people on this device ---------- */
function peopleBox() {
  const now = service.current(), j = me && job();
  $('people').innerHTML = `<h2>Who is working?</h2><ul class="pick">${service.people().map((p) => `<li><button data-be="${h(p.user)}" ${p.user === now?.user ? 'aria-current="true"' : ''}><strong>${h(p.username)}</strong><small>${h(p.label)}</small></button></li>`).join('')}</ul>
  ${j?.jobs.length > 1 ? `<h3>Working as</h3><ul class="pick">${j.jobs.map((r, i) => `<li><button data-job="${i}" ${r.org_id === j.org_id && r.role === j.role ? 'aria-current="true"' : ''}><strong>${h(ROLES[r.role] ?? r.role)}</strong><small>${h(r.organisation)}</small></button></li>`).join('')}</ul>` : ''}
  <div class="acts"><button class="btn two" data-add>Add another person</button><button class="btn two" data-out>Sign out ${h(now?.username)}</button><button class="btn two" data-shut>Close</button></div>`;
  $('people').showModal();
}
$('people').onclick = async (e) => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset; $('people').close();
  if (s.be) { service.choose(s.be); me = null; go('#'); } if (s.job) { localStorage.setItem('work.job.' + me.user, s.job); go('#'); }
  if ('add' in s) { me = null; service.choose(null); go('#'); } if ('out' in s) { await service.signOut(service.current().user); const rest = service.people()[0]; if (rest) service.choose(rest.user); me = null; go('#'); }
};

/* ---------- today ---------- */
const answer = (r) => r.file ? (r.state === 'refused' ? { bad: true, text: `${r.title}: the file was refused. ${r.reason}` } : { good: true, text: `${r.title}: file sent` }) : r.outcome === 'accepted' ? { good: true, text: `${r.title}: saved` } : r.outcome === 'accepted_with_warning' ? { text: `${r.title}: saved. ${r.warnings.join('. ')}` } : r.outcome === 'held' ? { text: `${r.title}: waiting for your administrator. ${r.reason}` } : { bad: true, text: `${r.title}: refused. ${r.reason}` };
const noticeList = () => { const n = notices; notices = []; return n.map((x) => `<p class="box ${x.good ? 'good' : x.bad ? 'bad' : 'warn'}" role="status">${h(x.text)}</p>`).join(''); };
const unsentBox = (files = 0) => { const n = Math.max(service.unsent().length, files); return n ? `<div class="box warn"><p><strong>${n} ${n === 1 ? 'record is' : 'records are'} on this device and not sent yet.</strong></p><button class="btn two" data-send>Send now</button></div>` : ''; };
async function home(live) {
  const j = job(); let files = await service.filesWaiting(); if (service.unsent().length || files) { notices.push(...(await service.sendWaiting()).filter((r) => r.state !== 'waiting').map(answer)); files = await service.filesWaiting(); }
  const x = await context(); if (!live()) return;
  const list = waiting(x.work, x), groups = {}; for (const t of x.rights) if (FORMS[t]?.group) (groups[FORMS[t].group] ??= []).push(t);
  const order = Object.keys(FORMS); for (const g of Object.values(groups)) g.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  if (j.admin && x.work.held) list.push(['held', '', `${x.work.held} ${x.work.held === 1 ? 'record needs' : 'records need'} your decision`, 'Held because something did not add up']);
  paint(`<p class="job">${h(ROLES[j.role] ?? j.role)}<br><strong>${h(j.organisation)}</strong></p>${noticeList()}${unsentBox(files)}
  <h1>Waiting for you</h1>${list.length ? `<ul class="todo">${list.map(([t, i, a, b]) => `<li><a href="#${t === 'held' ? 'held' : `do-${t}${i ? '/' + h(encodeURIComponent(i)) : ''}`}"><strong>${h(a)}</strong><small>${h(b)}</small></a></li>`).join('')}</ul>` : '<p>Nothing is waiting. New work appears here when someone sends it to you.</p>'}
  ${x.work.offered.length ? `<p class="soft">${x.work.offered.length} of your handovers ${x.work.offered.length === 1 ? 'has' : 'have'} not been answered yet.</p>` : ''}
  ${Object.entries(groups).map(([g, l]) => `<h2>${h(g)}</h2><div class="grid">${l.map((t) => `<a class="btn two" href="#do-${t}">${h(FORMS[t].title)}</a>`).join('')}</div>`).join('')}`);
}

/* ---------- recording ---------- */
const herd = (a) => `${h(a.breed || '')}${a.breed && (a.group || a.sex) ? ', ' : ''}${a.group ? `${a.head_left} head` : h(a.sex ?? '')}`;
async function record(type, id, live, preset) {
  const form = FORMS[type]; if (!form) return go('#');
  const x = await context(); if (!live()) return; x.id = id; if (!x.rights.includes(type)) { paint('<h1>Not part of this job</h1><p>This kind of record belongs to another role.</p><div class="acts"><a class="btn" href="#">Back to today</a></div>'); return; }
  if (form.find) { x.item = form.find(x.work, id); if (!x.item) { paint('<h1>Already done</h1><p>This is no longer waiting. Someone may have recorded it already.</p><div class="acts"><a class="btn" href="#">Back to today</a></div>'); return; } }
  const fields = form.fields(x), needs = (k) => fields.some((f) => f.kind === k);
  let herdList = [], directory = [];
  if (needs('animal') || needs('animals')) { const wide = ['vet', 'driver', 'inspector'].includes(x.role); herdList = (await service.get('/v1/animals')).filter((a) => (wide || a.held_by_us) && a.status === 'farm' && a.head_left > 0); }
  if (needs('place')) directory = await service.get('/v1/directory');
  const trail = needs('trail') ? (await service.get('/v1/batches/' + id))[0]?.halal_trail : null; if (!live()) return;
  x.heads = (codes) => herdList.filter((a) => codes.includes(a.code)).reduce((n, a) => n + a.head_left, 0);

  const animalRows = (f) => { const l = herdList.filter((a) => (!f.groups || a.group && a.head_left > 1) && (f.lost ? a.missing : !a.missing || f.kind === 'animals' && ['feed', 'treat', 'vaccinate'].includes(type))), many = f.kind === 'animals', on = preset ?? id; return l.length ? `${l.length > 6 ? '<input class="filter" type="search" placeholder="Search by code, breed or kind" aria-label="Search animals">' : ''}<div class="rows">${l.map((a) => `<label data-find="${h(`${a.code} ${show(a.code)} ${a.breed ?? ''} ${x.name(a.species)}`.toLowerCase())}"><input type="${many ? 'checkbox' : 'radio'}" name="${f.k}" value="${h(a.code)}" ${a.code === on || l.length === 1 && !many ? 'checked' : ''}><span><strong>${h(x.name(a.species))} ${h(show(a.code))}</strong><small>${herd(a)}</small></span></label>`).join('')}</div><button type="button" class="btn two small" data-scanfor="${f.k}">Scan a tag</button>` : `<p class="soft">${f.lost ? 'No animal is reported missing.' : 'No animal is here yet.'}</p>`; };
  const placeOptions = (f) => { const l = directory.flatMap((o) => o.places.filter((p) => f.kinds.includes(p.kind) && (f.self || o.id !== x.org)).map((p) => ({ p, o }))); return `<option value="">Choose</option>${l.map(({ p, o }) => `<option value="${h(o.id)}|${h(p.id)}">${h(p.name)}${p.name === o.name ? '' : ` (${h(o.name)})`}, ${h([p.region, country(p.country)].filter(Boolean).join(', '))}</option>`).join('')}`; };
  const draw1 = (f) => {
    const opt = f.optional ? ' <span class="opt">(optional)</span>' : '', wrap = (inner, group) => `<div class="f" data-k="${f.k ?? ''}">${group ? `<fieldset><legend>${h(f.label)}${opt}</legend>${inner}</fieldset>` : `<label for="v-${f.k}">${h(f.label)}${opt}</label>${inner}`}${f.hint ? `<small>${h(f.hint)}</small>` : ''}</div>`;
    const v = f.value ?? '';
    switch (f.kind) {
      case 'note': return `<p class="box">${h(f.text)}</p>`;
      case 'facts': return facts(f.facts);
      case 'trail': return `<h2>Halal trail so far</h2><ol class="checks">${trailList(trail)}</ol>`;
      case 'text': return wrap(`<input id="v-${f.k}" maxlength="120" value="${h(v)}" autocomplete="off">`);
      case 'code': return wrap(`<div class="line"><input id="v-${f.k}" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="btn two small" data-scanfor="${f.k}">Scan</button></div>`);
      case 'number': return wrap(`<input id="v-${f.k}" type="number" inputmode="decimal" step="${f.step ?? 'any'}" ${f.min === undefined ? '' : `min="${f.min}"`} ${f.max === undefined ? '' : `max="${f.max}"`} value="${h(v)}">`);
      case 'date': return wrap(`<input id="v-${f.k}" type="date" ${f.past ? `max="${new Date().toISOString().slice(0, 10)}"` : ''} ${f.future ? `min="${new Date().toISOString().slice(0, 10)}"` : ''}>`);
      case 'select': return f.options.length ? wrap(`<select id="v-${f.k}">${f.options.length > 1 && !v ? '<option value="">Choose</option>' : ''}${f.options.map(([k, l]) => `<option value="${h(k)}" ${k === v || k === id ? 'selected' : ''}>${h(l)}</option>`).join('')}</select>`) : `<p class="box warn">${h(f.empty ?? 'No place is set up for this yet. Ask your administrator.')}</p>`;
      case 'choice': return wrap(`<div class="choice">${f.options.map(([k, l]) => `<label><input type="radio" name="${f.k}" value="${h(k)}" ${k === v ? 'checked' : ''}><span>${h(l)}</span></label>`).join('')}</div>`, true);
      case 'checks': return wrap(`<div class="rows">${f.options.map(([k, l]) => `<label><input type="checkbox" name="${f.k}" value="${h(k)}"><span>${h(l)}</span></label>`).join('')}</div>`, true);
      case 'inputs': return f.options.length ? wrap(`<div class="rows">${f.options.map((o) => `<label><input type="checkbox" name="${f.k}" value="${h(o.key)}"><span><strong>${h(o.text)}</strong><small>${h(o.small)}</small></span></label>`).join('')}</div>`, true) : `<p class="box warn">${h(f.empty)}</p>`;
      case 'place': return wrap(`<select id="v-${f.k}">${placeOptions(f)}</select><details><summary>A farm that is not in the list</summary><div class="line"><input id="farmname" aria-label="Exact name of the farm" placeholder="Exact name of the farm" maxlength="120"><button type="button" class="btn two small" data-farm>Find</button></div><p class="soft" id="farmmsg" role="status"></p></details>`);
      default: return wrap(animalRows(f), true);
    }
  };
  paint(`<div class="narrow"><a class="back" href="#">Back to today</a><h1>${h(form.title)}</h1><form novalidate>${fields.map(draw1).join('')}
  <details class="when"><summary>It happened earlier</summary><div class="f"><label for="when">Date and time</label><input id="when" type="datetime-local"></div></details>
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Sign and save</button>${form.other ? `<a class="btn two" href="#do-${form.other[0]}/${h(encodeURIComponent(id))}">${h(form.other[1])}</a>` : ''}</div></form></div>`);

  const el = page.querySelector('form'), box = (f) => el.querySelector(`[data-k="${f.k}"]`), raw = (f) => {
    const picked = () => [...el.querySelectorAll(`input[name="${f.k}"]:checked`)].map((i) => i.value);
    if (f.kind === 'choice' || f.kind === 'animal') return picked()[0] ?? ''; if (['animals', 'checks', 'inputs'].includes(f.kind)) return picked(); return $('v-' + f.k)?.value.trim() ?? '';
  };
  const asks = fields.filter((f) => f.k), values = () => Object.fromEntries(asks.map((f) => [f.k, raw(f)]));
  const refresh = () => { const v = values(); for (const f of asks) if (f.when && box(f)) box(f).hidden = !f.when(v); }; el.addEventListener('change', refresh); el.addEventListener('input', refresh); refresh();
  el.addEventListener('input', (e) => { if (e.target.className !== 'filter') return; const q = e.target.value.trim().toLowerCase(); for (const r of e.target.nextElementSibling.children) r.hidden = !r.dataset.find.includes(q); });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button'), s = b?.dataset ?? {}, f = asks.find((z) => z.k === s.scanfor);
    if (f) scan((code) => { if (f.kind === 'code') { $('v-' + f.k).value = show(code); return; } const i = el.querySelector(`input[name="${f.k}"][value="${code}"]`); if (i) { i.checked = true; i.closest('label').hidden = false; i.focus(); refresh(); } else el.querySelector('.err').textContent = `${show(code)} is not in your list.`; });
    if ('farm' in s) { const p = fields.find((z) => z.kind === 'place'); try { directory = await service.get('/v1/directory?name=' + encodeURIComponent($('farmname').value)); const hit = directory.find((o) => o.name.toLowerCase() === $('farmname').value.trim().toLowerCase()); $('v-' + p.k).innerHTML = placeOptions(p); const at = hit?.places.find((z) => p.kinds.includes(z.kind)); if (at) $('v-' + p.k).value = `${hit.id}|${at.id}`; $('farmmsg').textContent = at ? `${hit.name} is chosen.` : 'No business has exactly that name.'; } catch (z) { $('farmmsg').textContent = z.message; } }
  });

  onSubmit(async () => {
    const v = values(), out = {};
    for (const f of asks) {
      if (f.when && !f.when(v)) continue; const target = $('v-' + f.k) ?? el.querySelector(`input[name="${f.k}"]`); let a = v[f.k];
      if (!box(f)) throw new Problem('Something is missing before this can be saved. Read the message above.');
      if (!a.length) { if (f.optional) { if (f.kind === 'number') continue; out[f.k] = f.kind === 'text' || f.kind === 'code' ? undefined : a; if (out[f.k] === '') delete out[f.k]; continue; } if ($('v-' + f.k)?.validity.badInput) throw new Problem(`${f.label}: type a number`, target); throw new Problem(`Fill in “${f.label.replace(/\?$/, '')}”`, target); }
      if (f.kind === 'number') { a = Number(a); if (f.step === 1 && !Number.isInteger(a)) throw new Problem(`${f.label}: use a whole number`, target); if (a < (f.min ?? -Infinity)) throw new Problem(`${f.label}: at least ${f.min}`, target); if (a > (f.max ?? Infinity)) throw new Problem(`${f.label}: at most ${f.max}`, target); }
      if (f.kind === 'code') { a = codeIn(a); if (!a) throw new Problem('That tag code has a typing mistake', target); }
      if (f.kind === 'checks' && a.length < f.options.length) throw new Problem(`Every step must be seen and ticked: ${f.label.toLowerCase()}`, target);
      if (f.kind === 'date') { const d = new Date().toISOString().slice(0, 10); if (f.past && a > d) throw new Problem(`${f.label}: this cannot be in the future`, target); if (f.future && a < d) throw new Problem(`${f.label}: this date has passed`, target); }
      if (f.kind === 'place') { const [to_org, to_location] = a.split('|'); a = { to_org, to_location }; } if (f.kind === 'inputs') a = a.map((k) => f.options.find((o) => o.key === k).input);
      out[f.k] = a;
    }
    const earlier = $('when').value, at = earlier ? new Date(earlier) : new Date(Date.now() + offset); if (at - Date.now() - offset > 6e4) throw new Problem('The date and time cannot be in the future', $('when'));
    const d = JSON.parse(JSON.stringify(form.d(out, x)));
    const r = await service.record({ type, title: form.title, d, at: at.toISOString(), org: x.org, role: x.role });
    if (r.outcome === 'rejected') throw new Problem(r.reason);
    saved(form, d, r);
  });
}
async function saved(form, d, r) {
  const code = form.code && d[form.code === 'tag' ? 'code' : form.code], made = code ? null : form.made?.(d), good = r.outcome === 'accepted';
  const text = { accepted: 'The record is signed and saved.', accepted_with_warning: `The record is saved. ${(r.warnings ?? []).join('. ')}`, held: `An administrator must decide first. ${r.reason}`, waiting: 'There is no connection. The record is signed and kept on this device, and will be sent when you are back online.' }[r.outcome];
  history.replaceState(null, '', location.pathname + '#saved'); visit++;
  paint(`<div class="narrow"><section class="result ${good ? 'verified' : 'partly_verified'}" role="status"><div><h1>${{ held: 'Waiting for a decision', waiting: 'Not sent yet' }[r.outcome] ?? 'Saved'}</h1><p class="what">${h(form.title)}</p></div></section><p>${h(text)}</p>
  ${made ? `<div class="label"><strong>${h(made[0])}</strong><div class="no">${h(made[1])}</div></div><p>${h(made[2])}</p>` : ''}${code && r.outcome !== 'held' ? await labelFor(code) : ''}
  <div class="acts noprint"><a class="btn" href="#">Back to today</a>${code && r.outcome !== 'held' ? `<button class="btn two" data-print>Print the label</button>` : ''}</div></div>`);
  scrollTo(0, 0); page.focus({ preventScroll: true });
}
async function labelFor(code) {
  try { if (!window.qrcode) await load('../lib/qrcode.js'); } catch { return `<div class="label"><div class="no">${h(show(code))}</div></div>`; }
  const q = window.qrcode(0, 'M'); q.addData(`${new URL('../', location.href).href}#v-${code}`); q.make();
  return `<div class="label"><span class="stamp">Sample label</span>${q.createSvgTag({ scalable: true, margin: 4 })}<div class="no">${h(show(code))}</div><p>Anyone can scan this to see the public record.</p></div>`;
}

/* ---------- looking things up ---------- */
const trailList = (l) => (l ?? []).map((t) => `<li>${t.ok === true ? TICK : t.ok === false ? CROSS : WAIT}<span>${h(t.check)}${t.ok === true ? '' : `<small>${t.ok === false ? 'Failed' : 'Not recorded yet'}</small>`}</span></li>`).join('');
async function animalsPage(live) {
  const l = await service.get('/v1/animals'); if (!live()) return; const own = l.some((a) => a.held_by_us), rank = ['farm', 'transit', 'slaughtered', 'dead'], list = (own ? l.filter((a) => a.held_by_us) : l).sort((a, b) => rank.indexOf(a.status) - rank.indexOf(b.status));
  const state = (a) => a.missing ? 'Missing' : { farm: a.group ? `${a.head_left} head` : 'Alive', transit: 'On the road', slaughtered: 'Slaughtered', dead: 'Dead' }[a.status];
  paint(`<h1>Animals</h1>${finder()}${list.length ? `<ul class="packs">${list.map((a) => `<li><a href="#code-${h(a.code)}">${draw(species.find((s) => s.id === a.species)?.label ?? '')}<span><strong>${h(species.find((s) => s.id === a.species)?.label ?? a.species)}</strong>${h(show(a.code))}<br><small>${h([a.breed, state(a)].filter(Boolean).join(', '))}</small></span></a></li>`).join('')}</ul>` : '<p>No animal yet. Animals appear here when you register them or accept them.</p>'}`); wireFinder();
}
async function meatPage(live) {
  const l = await service.get('/v1/batches'); if (!live()) return;
  paint(`<h1>Meat batches</h1>${finder()}${l.length ? `<ul class="todo">${l.map((b) => `<li><a href="#code-${h(b.code)}"><strong>${h(b.product)}</strong><small>${h(show(b.code))}, ${Number(b.kg_left)} of ${Number(b.kg)} kg left${b.recalled_why ? ', recalled' : ''}</small></a></li>`).join('')}</ul>` : '<p>No batch yet.</p>'}`); wireFinder();
}
const finder = () => `<form class="type" novalidate><label for="find">Open a code</label><div><input id="find" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24"><button class="btn">Open</button><button type="button" class="btn two" data-find>Scan</button></div><p class="err" role="alert"></p></form>`;
const wireFinder = () => onSubmit(async () => { const c = codeIn($('find').value); if (!c) throw new Problem('That code has a typing mistake', $('find')); go('#code-' + c); });
async function codePage(code, live) {
  const x = await context(); let a = null, b = null;
  try { a = await service.get('/v1/animals/' + code); } catch (e) { if (e.status !== 404) throw e; [b] = await service.get('/v1/batches/' + code); }
  if (!live()) return; const outside = `<a class="btn two" href="../#v-${code}">Open the public page</a>`;
  if (!a && !b) { paint(`<h1>Not in your records</h1><p>${h(show(code))} does not exist, or it belongs to another business.</p><div class="acts"><a class="btn" href="#">Back to today</a>${outside}</div>`); return; }
  const act = (t, id = code) => x.rights.includes(t) ? `<a class="btn two" href="#do-${t}/${h(id)}">${h(FORMS[t].title)}</a>` : '';
  if (a) {
    const alive = a.status === 'farm' && a.head_left > 0, first = a.history.find((e) => e.type === 'register'), hold = !a.clear_for_slaughter;
    const acts = alive ? (a.missing ? ['found'] : ['weigh', 'feed', 'vaccinate', 'treat', 'offer', 'depart', 'identify', 'retag', ...(a.group ? ['split'] : []), 'missing', 'died']).map((t) => act(t)).join('') : '';
    paint(`<h1>${h(x.name(a.species))} ${h(show(a.code))}</h1>${noticeList()}${a.missing ? '<p class="box bad">Reported missing or stolen</p>' : ''}${alive ? `<p class="box ${hold ? 'warn' : 'good'}">${hold ? 'Not clear for slaughter: medicine waiting period' : 'No medicine hold'}</p>` : ''}
    <div class="cols"><div>${facts([['State', { farm: 'Alive', transit: 'On the road', slaughtered: 'Slaughtered', dead: 'Dead' }[a.status]], ['Animals left', a.group ? `${a.head_left} of ${a.head}` : ''], ['Breed', a.breed], ['Sex', a.sex], ['Born', a.born ? `${day(a.born)}${a.born_estimated ? ' (estimate)' : ''}` : ''], ['Ear tag', a.visual], ['Official numbers', a.official.map((o) => `${o.value} (${o.issuer})`).join(', ')]])}
    ${a.treatments.length ? `<h2>Medicine</h2>${facts(a.treatments.map((t) => [day(t.at), `${t.medicine}, ${t.approved ? `clear on ${day(t.clear_at)}` : 'waiting for a vet'}`]))}` : ''}${a.vaccinations.length ? `<h2>Vaccines</h2>${facts(a.vaccinations.map((t) => [day(t.at), `${t.product}, ${t.lot}`]))}` : ''}</div>
    <div><h2>History</h2><ol class="trip">${a.history.map((e) => `<li><strong>${h(PAST[e.type] ?? e.type)}</strong><small>${h(day(e.at))}, ${h(ROLES[e.by] ?? e.by)}${e.warnings.length ? `. ${h(e.warnings.join('. '))}` : ''}</small></li>`).join('')}</ol></div></div>
    <h2>Record something</h2><div class="grid">${acts}${first && a.held_by_us && alive ? act('correct', first.event) : ''}${outside}</div>${filesBox(code, x.rights.includes('attach') && (a.held_by_us || ['vet', 'inspector', 'halal', 'driver'].includes(x.role)))}${await labelFor(a.code)}`); showFiles(code, live);
  } else {
    const mine = x.work.stock.find((s) => s.batch === code);
    paint(`<h1>${h(b.product)}</h1>${noticeList()}${b.recalled_why ? `<p class="box bad">Recalled: ${h(b.recalled_why)}</p>` : ''}${facts([['Batch', show(code)], ['Kind', x.name(b.species)], ['Packed', Number(b.kg) + ' kg'], ['Left', Number(b.kg_left) + ' kg'], ['Traced', b.traced === 'group' ? 'To a flock or herd' : 'To single animals']])}
    <h2>Halal trail</h2><ol class="checks">${trailList(b.halal_trail)}</ol><div id="trace"></div>
    <div class="acts"><button class="btn two" data-trace="${h(code)}">Trace both ways</button>${b.recalled_why ? '' : `${mine?.org === x.org && b.kg_left > 0 ? act('ship') : ''}${x.work.to_certify.some((c) => c.batch === code) ? act('halal') : ''}${x.work.deliveries.some((s) => s.batch === code && s.accepted) ? act('shelf') : ''}${mine?.made_by === x.org ? act('recall') : ''}`}${outside}</div>${filesBox(code, x.rights.includes('attach'))}${await labelFor(code)}`); showFiles(code, live);
  }
}

/* ---------- photos and documents ---------- */
const filesBox = (code, may) => `<section id="files"><h2>Photos and documents</h2><p class="soft" id="filelist" role="status">Loading</p>${may ? `<div class="acts"><a class="btn two" href="#file-${h(code)}">Add a photo or document</a></div>` : ''}</section>`;
let shown = [];
async function showFiles(code, live) {
  shown.forEach((u) => URL.revokeObjectURL(u)); shown = []; const box = $('filelist'); if (!box) return;
  let l; try { l = await service.get('/v1/files/' + code); } catch (e) { if (live()) box.textContent = e.message; return; } if (!live()) return;
  if (!l.length) { box.textContent = 'None yet.'; return; }
  const list = document.createElement('ul'); list.className = 'files'; box.replaceWith(list); list.id = 'filelist';
  list.innerHTML = l.map((f) => `<li data-file="${h(f.id)}"><div class="pic">${f.kind === 'photo' ? '' : f.mime === 'application/pdf' ? 'PDF' : 'Paper'}</div><div><strong>${h(f.name)}</strong><small>${h(f.kind === 'photo' ? 'Photo' : 'Document')}, ${h(day(f.at))}${f.state === 'waiting' ? '. The file has not arrived yet' : f.state === 'removed' ? '. Removed. Its signed record stays' : ''}</small>
  ${f.state === 'stored' ? `<button class="btn two small" data-open="${h(f.id)}" data-pdf="${f.mime === 'application/pdf' ? 1 : ''}" data-name="${h(f.name)}">${f.mime === 'application/pdf' ? 'Download' : 'Open'}</button>${f.ours ? `<details><summary>Remove</summary><div class="line"><input maxlength="200" aria-label="Reason" placeholder="Reason"><button class="btn two small" data-unfile="${h(f.id)}">Remove</button></div></details>` : ''}` : ''}<p class="err" role="alert"></p></div></li>`).join('');
  for (const f of l) if (f.state === 'stored' && f.kind === 'photo') {
    try { const b = await service.get('/v1/files/' + f.id); if (!live()) return; const u = URL.createObjectURL(b), i = new Image(); shown.push(u); i.alt = f.name; i.src = u; list.querySelector(`[data-file="${f.id}"] .pic`).append(i); } catch (e) { if (live()) list.querySelector(`[data-file="${f.id}"] .err`).textContent = e.message; }
  }
}
async function fileAction(s, b) {
  const row = b.closest('li'), err = row.querySelector('.err'); err.textContent = '';
  try {
    if (s.open) { const u = URL.createObjectURL(await service.get('/v1/files/' + s.open)); if (s.pdf) { const a = document.createElement('a'); a.href = u; a.download = s.name.replace(/[^\w -]/g, '_') + '.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); } else { shown.push(u); const i = new Image(); i.alt = s.name; i.src = u; $('viewer').replaceChildren(i, Object.assign(document.createElement('button'), { className: 'btn two', textContent: 'Close', onclick: () => $('viewer').close() })); $('viewer').showModal(); } }
    if (s.unfile) { const why = row.querySelector('input').value.trim(); if (!why) { err.textContent = 'Write a reason first'; return; } await service.call('DELETE', `/v1/files/${s.unfile}?why=${encodeURIComponent(why)}`); route(); }
  } catch (e) { err.textContent = e.message; }
}
async function filePage(code, live) {
  const x = await context(); let batch = false; try { await service.get('/v1/animals/' + code); } catch (e) { if (e.status !== 404) throw e; batch = true; } if (!live()) return;
  paint(`<div class="narrow"><a class="back" href="#code-${h(code)}">Back to ${h(show(code))}</a><h1>Add a photo or document</h1><form novalidate>
  <div class="f"><fieldset><legend>What is it?</legend><div class="choice"><label><input type="radio" name="kind" value="photo" checked><span>Photo</span></label><label><input type="radio" name="kind" value="document"><span>Document</span></label></div></fieldset></div>
  ${field('upload', 'Choose the file', '<input id="upload" type="file" accept="image/*">', 'Pictures are made small, and the place they were taken is removed.')}<div id="preview"></div>
  ${field('filename', 'Short name', '<input id="filename" maxlength="80" autocomplete="off">', 'For example left side, or health paper')}
  <p class="box">Only your business and those you work with can see it. The public page never shows it.</p><p class="err" role="alert"></p><div class="acts"><button class="btn">Sign and save</button></div></form></div>`);
  const kind = () => page.querySelector('input[name=kind]:checked').value, up = $('upload');
  page.querySelectorAll('input[name=kind]').forEach((r) => { r.onchange = () => { up.accept = kind() === 'photo' ? 'image/*' : 'application/pdf,image/*'; up.value = ''; $('preview').replaceChildren(); }; });
  up.onchange = () => { $('preview').replaceChildren(); const f = up.files[0]; if (!f?.type.startsWith('image/')) return; const i = new Image(), u = URL.createObjectURL(f); shown.push(u); i.alt = 'The picture you chose'; i.src = u; $('preview').append(i); };
  onSubmit(async () => {
    const f = up.files[0], n = $('filename'); if (!f) throw new Problem('Choose a file first', up); if (kind() === 'photo' && f.type === 'application/pdf') throw new Problem('Choose Document for a PDF', up); if (!n.value.trim()) throw new Problem('Give it a short name', n);
    const r = await add({ file: f, kind: kind(), name: n.value.trim(), target: batch ? { batch: code } : { code }, org: x.org, role: x.role, at: new Date(Date.now() + offset).toISOString() });
    if (r.outcome === 'rejected') throw new Problem(r.reason);
    if (r.file === 'refused') throw new Problem('The record was saved, but the file was refused. Try another file.');
    if (r.file === 'sent') { notices.push({ good: true, text: `${n.value.trim()}: signed and saved` }); return go('#code-' + code); }
    paint(`<div class="narrow"><section class="result partly_verified" role="status"><div><h1>Not sent yet</h1><p class="what">${h(n.value.trim())}</p></div></section><p>It is signed and kept on this device. Open this page again when you are online and it will be sent.</p><div class="acts"><a class="btn" href="#code-${h(code)}">Back to ${h(show(code))}</a><a class="btn two" href="#">Back to today</a></div></div>`);
  });
}

/* ---------- administrator ---------- */
async function heldPage(live) {
  const l = await service.get('/v1/review'); if (!live()) return; const mine = job();
  paint(`<div class="narrow"><h1>Records to decide</h1>${noticeList()}${l.length ? l.map((r) => `<form class="card" data-held="${h(r.id)}" novalidate><h2>${h(FORMS[r.record.type]?.title ?? r.record.type)}</h2><p>${h(r.reason)}</p>${facts([['Recorded', day(r.record.at)], ['By', ROLES[r.record.role] ?? r.record.role]])}<div class="f"><label for="n-${h(r.id)}">Why did you decide this?</label><input id="n-${h(r.id)}" maxlength="500"></div><p class="err" role="alert"></p><div class="acts"><button class="btn" value="accept">Accept it</button><button class="btn two" value="dismiss">Dismiss it</button></div></form>`).join('') : '<p>Nothing needs a decision.</p>'}${mine.admin ? '' : '<p>Only an administrator can decide.</p>'}</div>`);
}
page.addEventListener('submit', async (e) => {
  const id = e.target.dataset.held; if (!id) return; e.preventDefault(); const err = e.target.querySelector('.err'), note = e.target.querySelector('input').value.trim(), decision = e.submitter?.value ?? 'accept'; if (!note) { err.textContent = 'Write a reason first'; return; }
  e.submitter && (e.submitter.disabled = true); try { const r = await service.call('POST', '/v1/review/' + id, { decision, note }); if (r.outcome === 'rejected') throw Error(r.reason); notices.push({ good: true, text: decision === 'accept' ? 'Accepted and saved' : 'Dismissed' }); route(); } catch (x) { err.textContent = x.message; } finally { e.submitter && (e.submitter.disabled = false); }
});
let newLink = null;
/** A one-time link that was just made. It is shown once. */
function linkBox() {
  const made = newLink; newLink = null; if (!made) return ''; const url = `${location.origin}${location.pathname}#join-${made.token}`;
  return `<section class="box good" role="status"><p><strong>Send this link to ${h(made.who)}.</strong> It works once, until ${h(day(made.expires_at))}. Anyone who has it can use it, so send it only to them.</p><p><code id="made">${h(url)}</code></p><div class="acts"><button class="btn" data-copy>Copy the link</button>${navigator.share ? '<button class="btn two" data-share>Share</button>' : ''}</div></section>`;
}
const licenceFields = `<div id="licence" hidden>${field('licence_no', 'Licence number', '<input id="licence_no" maxlength="60">')}${field('licence_issuer', 'Who issued the licence', '<input id="licence_issuer" maxlength="60">')}${field('valid_until', 'Licence ends on', '<input id="valid_until" type="date">')}</div>`;
const licenceGiven = () => {
  if ($('licence').hidden) return {}; const given = {};
  for (const [k, text] of [['licence_no', 'Type the licence number'], ['licence_issuer', 'Type who issued the licence'], ['valid_until', 'Choose the day the licence ends']]) { given[k] = $(k).value.trim(); if (!given[k]) throw new Problem(text, $(k)); }
  return given;
};
async function teamPage(live) {
  const j = job(); if (!j.admin) return go('#'); const [t, dir] = await Promise.all([service.get('/v1/team/' + j.org_id), service.get('/v1/directory')]); if (!live()) return;
  const helpers = dir.filter((o) => ['vet', 'inspector', 'certifier'].includes(o.kind) && !t.partners.some((p) => p.id === o.id));
  paint(`<div class="narrow"><h1>People</h1>${noticeList()}${linkBox()}
  <ul class="team">${t.people.map((p) => `<li><div><strong>${h(p.label)}</strong><small>${h([...p.roles.map((r) => ROLES[r] ?? r), p.admin ? 'Administrator' : ''].filter(Boolean).join(', '))}${p.username ? `. Signs in as ${h(p.username)}` : '. No sign-in yet'}${p.licence_until ? `. Licence until ${h(day(p.licence_until))}` : ''}</small></div>${p.id === me.user ? '' : `<div class="acts">${p.username ? `<button class="btn two small" data-reset="${h(p.id)}" data-who="${h(p.label)}">New password link</button>` : ''}<button class="btn two small" data-remove="${h(p.id)}" data-who="${h(p.label)}">Remove</button></div>`}</li>`).join('')}
  ${t.invites.map((i) => `<li><div><strong>${h(i.label ?? 'New password link')}</strong><small>Link sent, not used yet</small></div><div class="acts"><button class="btn two small" data-cancel="${h(i.id)}">Cancel the link</button></div></li>`).join('')}</ul>
  <h2>Add a person</h2><form novalidate>${field('label', 'Name', '<input id="label" maxlength="60" autocomplete="off">', 'Use an invented name for this demonstration.')}
  <div class="f"><label for="role">Job</label><select id="role">${t.roles.map((r) => `<option value="${h(r)}">${h(ROLES[r] ?? r)}</option>`).join('')}</select></div>
  ${licenceFields}
  <label class="tick"><input type="checkbox" id="admin"><span>Also an administrator</span></label><p class="err" role="alert"></p><div class="acts"><button class="btn">Make the link</button></div></form>
  <h2>Businesses you work with</h2><p>These can see your animals and batches and do their own part, such as approving a treatment.</p>${t.partners.length ? `<ul class="team">${t.partners.map((p) => `<li><div><strong>${h(p.name)}</strong><small>${h(KINDS[p.kind] ?? p.kind)}</small></div><div class="acts"><button class="btn two small" data-ungrant="${h(p.id)}">Stop access</button></div></li>`).join('')}</ul>` : '<p class="soft">None yet.</p>'}
  ${helpers.length ? `<div class="f"><label for="partner">Give access to</label><div class="line"><select id="partner">${helpers.map((o) => `<option value="${h(o.id)}">${h(o.name)}, ${h(KINDS[o.kind])}, ${h(country(o.country))}</option>`).join('')}</select><button class="btn two" type="button" data-grant>Give access</button></div></div>` : ''}</div>`);
  const licence = () => { $('licence').hidden = !['vet', 'inspector', 'halal'].includes($('role').value); }; $('role').onchange = licence; licence();
  onSubmit(async () => { const who = $('label').value.trim(); if (!who) throw new Problem('Type a name', $('label')); const r = await service.call('POST', '/v1/invites', { org_id: j.org_id, label: who, role: $('role').value, admin: $('admin').checked, ...licenceGiven() }); newLink = { ...r, who }; route(); });
}
async function teamAction(s, b) {
  const org = job().org_id, sure = (text) => { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = text; return false; };
  if (s.reset) { newLink = { ...await service.call('POST', '/v1/invites', { org_id: org, user: s.reset }), who: s.who }; return route(); }
  if (s.remove) { if (!sure(`Tap again to remove ${s.who}`)) return; await service.call('DELETE', `/v1/team/${org}/${s.remove}`); notices.push({ good: true, text: `${s.who} can no longer work for you here. Their records stay.` }); return route(); }
  if (s.cancel) { await service.call('DELETE', '/v1/invites/' + s.cancel); return route(); }
  if (s.ungrant) { if (!sure('Tap again to stop')) return; await service.call('DELETE', '/v1/grants', { grantor_org: org, grantee_org: s.ungrant }); return route(); }
  if ('grant' in s) { await service.call('POST', '/v1/grants', { grantor_org: org, grantee_org: $('partner').value }); return route(); }
}

/* ---------- platform operator ---------- */
const COUNTRIES = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const PRO = ['vet', 'inspector', 'certifier'], NO_PLACE = [...PRO, 'exporter', 'transport'];
const standing = (o) => !o.active ? 'Suspended' : o.administrators ? `${o.administrators} ${o.administrators === 1 ? 'administrator' : 'administrators'}` : o.link_open ? 'Link sent, not used yet' : 'No administrator yet';
async function businessesPage(live) {
  const l = await service.get('/v1/businesses'); if (!live()) return;
  paint(`<div class="narrow"><h1>Businesses</h1>${noticeList()}<div class="acts"><a class="btn" href="#newbusiness">Add a business</a></div>
  ${l.length > 6 ? field('search', 'Search', '<input id="search" class="filter" type="search" placeholder="Name, kind or country">') : ''}
  ${l.length ? `<ul class="todo">${l.map((o) => `<li data-find="${h(`${o.name} ${KINDS[o.kind] ?? o.kind} ${country(o.country)}`.toLowerCase())}"><a href="#business-${h(o.id)}"><strong>${h(o.name)}</strong><small>${h(KINDS[o.kind] ?? o.kind)}, ${h(country(o.country))}. ${h(standing(o))}</small></a></li>`).join('')}</ul>` : '<p>No business is registered yet.</p>'}</div>`);
  const f = page.querySelector('.filter'); if (f) f.oninput = () => { const q = f.value.trim().toLowerCase(); for (const r of page.querySelectorAll('li[data-find]')) r.hidden = !r.dataset.find.includes(q); };
}
async function newBusinessPage() {
  const places = COUNTRIES.map((c) => [c, country(c)]).sort((a, b) => a[1].localeCompare(b[1]));
  paint(`<div class="narrow"><a class="back" href="#businesses">Back to businesses</a><h1>Add a business</h1><form novalidate>
  ${field('bname', 'Name of the business', '<input id="bname" maxlength="100" autocomplete="off">', 'Use an invented name for this demonstration.')}
  ${field('kind', 'Kind of business', `<select id="kind"><option value="">Choose</option>${Object.entries(KINDS).map(([k, l]) => `<option value="${k}">${h(l)}</option>`).join('')}</select>`)}
  ${field('country', 'Country', `<select id="country"><option value="">Choose</option>${places.map(([k, l]) => `<option value="${k}">${h(l)}</option>`).join('')}</select>`)}
  <div id="where">${field('region', 'State or region (optional)', '<input id="region" maxlength="80" autocomplete="off">')}${field('place', 'Name of the place (optional)', '<input id="place" maxlength="120" autocomplete="off">', 'Only if it differs from the name of the business.')}</div>
  <h2>First administrator</h2><p>This person gets a one-time link, chooses a password, and adds the other people.</p>
  ${field('label', 'Name', '<input id="label" maxlength="60" autocomplete="off">')}${licenceFields}
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Add and make the link</button></div></form></div>`);
  const kind = $('kind'), fit = () => { $('licence').hidden = !PRO.includes(kind.value); $('where').hidden = NO_PLACE.includes(kind.value); }; kind.onchange = fit; fit();
  onSubmit(async () => {
    const need = (k, text) => { const v = $(k).value.trim(); if (!v) throw new Problem(text, $(k)); return v; };
    const b = { name: need('bname', 'Type the name of the business'), kind: need('kind', 'Choose the kind of business'), country: need('country', 'Choose the country') }, who = need('label', 'Type the name of the first administrator');
    if (!$('where').hidden) { b.region = $('region').value.trim(); b.place = $('place').value.trim(); }
    const r = await service.call('POST', '/v1/businesses', { ...b, administrator: { label: who, ...licenceGiven() } }); newLink = { ...r.link, who }; notices.push({ good: true, text: `${b.name} is added` }); go('#business-' + r.id);
  });
}
async function businessPage(id, live) {
  const o = (await service.get('/v1/businesses')).find((x) => x.id === id); if (!live()) return; if (!o) return go('#businesses');
  paint(`<div class="narrow"><a class="back" href="#businesses">Back to businesses</a><h1>${h(o.name)}</h1>${noticeList()}${linkBox()}${facts([['Kind', KINDS[o.kind] ?? o.kind], ['Country', country(o.country)], ['Added', day(o.created_at)], ['State', standing(o)]])}
  ${o.active ? `<h2>New administrator link</h2><p>${o.administrators ? 'This adds one more administrator. Those already there keep their sign-in.' : 'Use this when the first link was lost or ran out. An earlier unused link stops working.'}</p><form novalidate>${field('label', 'Name of the administrator', '<input id="label" maxlength="60" autocomplete="off">')}${licenceFields}<p class="err" role="alert"></p><div class="acts"><button class="btn">Make a new link</button></div></form>
  <h2>Suspend this business</h2><p>Its people can no longer record anything. Records already made stay.</p>${field('why', 'Reason', '<input id="why" maxlength="200" autocomplete="off">')}<p class="err" id="whyerr" role="alert"></p><div class="acts"><button class="btn two" data-suspend="${h(o.id)}">Suspend</button></div>` : `<p class="box warn">This business is suspended. Its records stay.</p><div class="acts"><button class="btn" data-restore="${h(o.id)}">Let it back in</button></div>`}</div>`);
  if (!o.active) return; $('licence').hidden = !PRO.includes(o.kind);
  onSubmit(async () => { const who = $('label').value.trim(); if (!who) throw new Problem('Type a name', $('label')); newLink = { ...(await service.call('POST', `/v1/businesses/${o.id}/link`, { administrator: { label: who, ...licenceGiven() } })).link, who }; route(); });
}
async function businessAction(s) {
  if (s.restore) { await service.call('POST', `/v1/businesses/${s.restore}/active`, { active: true }); notices.push({ good: true, text: 'This business can work again' }); return route(); }
  const why = $('why').value.trim(); if (!why) { $('whyerr').textContent = 'Write a reason first'; $('why').focus(); return; }
  await service.call('POST', `/v1/businesses/${s.suspend}/active`, { active: false, why }); route();
}

/* ---------- start ---------- */
let visit = 0, moved = false;
const go = (hash) => { if (location.hash === hash || hash === '#' && !location.hash) route(); else location.hash = hash; };
async function route() {
  const mine = ++visit, live = () => mine === visit, at = decodeURIComponent(location.hash.slice(1)), join = /^join-([\w-]{20,100})$/.exec(at)?.[1];
  if (moved) { scrollTo(0, 0); page.focus({ preventScroll: true }); } moved = true;
  const top = () => { const p = service.current(), w = $('who'); w.hidden = !p || !!join; w.textContent = p ? p.username : ''; $('tabs').hidden = !p || !me || !!join; if (!p || !me) return; const j = job(), works = me.roles.length > 0, tabs = [...(works ? [['', 'Today'], ['animals', 'Animals'], ['meat', 'Meat']] : []), ...(j.admin ? [['team', 'People']] : []), ...(me.operator ? [['businesses', 'Businesses']] : [])]; $('tabs').firstElementChild.innerHTML = tabs.map(([k, l]) => `<a href="#${k}" ${at === k || !works ? 'aria-current="page"' : ''}>${l}</a>`).join('') + (works ? '<a href="reports/">Reports</a>' : ''); };
  top(); if (join) return joinPage(join, live); if (!service.current()) return signInPage(service.people().length ? '' : notices.splice(0).map((n) => n.text).join(' '));
  if (!page.querySelector('.wrap') || page.querySelector('.narrow form')) paint('<p role="status" class="lead">Loading</p>');
  try {
    if (!await ready() || !live()) return; top(); if (!me.roles.length && !me.operator) return paint('<h1>No job is set up</h1><p>This account is not linked to a business now. Ask your administrator.</p>');
    const [name, id] = at.split(/\/(.*)/s);
    if (me.operator && name === 'newbusiness') await newBusinessPage(); else if (me.operator && name.startsWith('business-')) await businessPage(name.slice(9), live); else if (me.operator && (name === 'businesses' || !me.roles.length)) await businessesPage(live);
    else if (name.startsWith('do-')) await record(name.slice(3), id, live); else if (name.startsWith('code-')) { const c = codeIn(name.slice(5)); if (c) await codePage(c, live); else go('#'); }
    else if (name.startsWith('file-')) { const c = codeIn(name.slice(5)); if (c) await filePage(c, live); else go('#'); }
    else if (name === 'animals') await animalsPage(live); else if (name === 'meat') await meatPage(live); else if (name === 'team') await teamPage(live); else if (name === 'held') await heldPage(live); else await home(live);
  } catch (e) {
    if (!live()) return; if (e.status === 401) { me = null; top(); return signInPage('You were signed out. Sign in again.'); }
    if (!(e instanceof service.Refused || e instanceof service.Offline)) console.error(e);
    paint(`<h1>This did not open</h1>${unsentBox()}<p>${h(e instanceof service.Refused || e instanceof service.Offline ? e.message : 'Something went wrong on this page.')}</p><div class="acts"><button class="btn" data-again>Try again</button></div>`);
  }
}
$('who').onclick = peopleBox;
page.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
  if ('again' in s) route(); if ('print' in s) print(); if ('find' in s) scan((c) => go('#code-' + c));
  if ('send' in s) { b.disabled = true; route(); }
  if ('copy' in s) { try { await navigator.clipboard.writeText($('made').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('made')); b.textContent = 'Press copy on your keyboard'; } }
  if ('share' in s) navigator.share({ text: 'Your LivestockTrace sign-in link', url: $('made').textContent }).catch(() => {});
  if (s.open || s.unfile) { b.disabled = true; await fileAction(s, b); b.disabled = false; return; }
  try {
    if (s.trace) { const t = await service.get('/v1/trace/' + s.trace), line = (k, l) => `<h3>${k}</h3><p>${l.length ? l.map((c) => k === 'Packs in shops' ? `<a href="../#v-${h(c)}">${h(show(c))}</a>` : link(c)).join(', ') : 'None you can see'}</p>`; $('trace').innerHTML = `<h2>Trace</h2>${line('Animals it came from', t.animals)}${line('Batches', t.batches)}${line('Packs in shops', t.packs)}`; }
    if (s.suspend || s.restore) await businessAction(s);
    if (s.reset || s.remove || s.cancel || s.ungrant || 'grant' in s) await teamAction(s, b);
  } catch (x) { notices.push({ bad: true, text: x.message }); route(); }
});
addEventListener('hashchange', route);
addEventListener('online', () => { if (service.current() && !location.hash.startsWith('#do-')) route(); });
document.addEventListener('click', (e) => { if (e.target.closest('[data-shut]')) $('people').close(); });
route();
