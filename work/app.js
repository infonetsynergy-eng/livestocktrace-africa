// The frame of the platform: which module is open, the navigation, the look-up box and the person who is signed in.
import { codeIn } from './codes.js';
import { FORMS, ROLES, waiting } from './forms.js';
import { MODULES, mine } from './modules.js';
import { joinPage, peopleBox, signInPage } from './pages/account.js';
import { businessPage, businessesPage, heldPage, newBusinessPage, teamPage } from './pages/admin.js';
import { abattoirPage } from './pages/abattoir.js';
import { analyticsPage } from './pages/analytics.js';
import { codePage } from './pages/code.js';
import { auditPage, proofPage } from './pages/audit.js';
import { distributionPage } from './pages/distribution.js';
import { exportPage } from './pages/export.js';
import { filePage } from './pages/files.js';
import { halalPage } from './pages/halal.js';
import { healthPage } from './pages/health.js';
import { meatPage } from './pages/meat.js';
import { movementPage } from './pages/movement.js';
import { overviewPage } from './pages/overview.js';
import { centresPage, farmsPage, newPlacePage } from './pages/places.js';
import { identificationPage, registryPage } from './pages/registry.js';
import { reportsPage } from './pages/reports.js';
import { settingsPage } from './pages/settings.js';
import { tracePage } from './pages/trace.js';
import { workPage } from './pages/work.js';
import { record } from './record.js';
import { scan } from './scan.js';
import * as service from './service.js';
import { context, forget, job, ready, who } from './session.js';
import { $, again, go, h, head, known, many, noticeList, notices, page, paint } from './ui.js';

const PAGES = { overview: overviewPage, work: workPage, registry: registryPage, identification: identificationPage, farms: farmsPage, health: healthPage, movement: movementPage, centres: centresPage, abattoir: abattoirPage, halal: halalPage, meat: meatPage, trace: tracePage, distribution: distributionPage, export: exportPage, audit: auditPage, analytics: analyticsPage, reports: reportsPage, team: teamPage, businesses: businessesPage, settings: settingsPage };
// An address from before the modules.
const OLD = { animals: 'registry' };
const shell = $('shell'), phone = matchMedia('(max-width:700px)'), narrow = matchMedia('(max-width:900px)');

/* ---------- the frame ---------- */
let counts = {}, counted = '';
/** The numbers beside the navigation: what waits for this person. Asked at most twice a minute. */
async function count(force) {
  const j = job(), key = `${who().user} ${j.org_id} ${j.role} ${Math.floor(Date.now() / 30000)}`; if (!j.org_id || key === counted && !force) return; counted = key;
  try { const x = await context(); counts = { work: waiting(x.work, x).length + (j.admin && x.work.held ? 1 : 0), team: j.admin ? x.work.held : 0 }; if (service.current()?.user === who()?.user) for (const [k, n] of Object.entries(counts)) for (const b of document.querySelectorAll(`[data-count="${k}"]`)) { b.textContent = n || ''; b.hidden = !n; } } catch { counted = ''; }
}
const countMark = (k) => ['work', 'team'].includes(k) ? `<b data-count="${k}" ${counts[k] ? '' : 'hidden'}>${counts[k] || ''}</b>` : '';
function frame(open) {
  const p = service.current(), inside = !!p && !!who() && open !== null; shell.classList.toggle('out', !inside); shell.classList.remove('open'); $('menu').setAttribute('aria-expanded', false);
  for (const k of ['side', 'bar', 'tabbar']) $(k).hidden = !inside; if (!inside) return;
  const j = job(), list = mine(j); let group = '';
  $('side').querySelector('nav').innerHTML = list.map((m) => `${m.group === group ? '' : `<h2>${h(group = m.group)}</h2>`}<a href="#${m.k}" ${m.k === open ? 'aria-current="page"' : ''}>${h(m.name)}${countMark(m.k)}</a>`).join('');
  $('who').innerHTML = `<strong>${h(p.username)}</strong><small>${h(j.role ? `${ROLES[j.role] ?? j.role}, ${j.organisation}` : 'Platform operator')}</small>`;
  $('new').hidden = !j.org_id;
  const has = (k) => list.some((m) => m.k === k), second = ['registry', 'meat', 'halal', 'businesses'].find(has);
  $('tabbar').innerHTML = `<a href="#${j.org_id ? 'work' : 'overview'}" ${['work', 'overview'].includes(open) ? 'aria-current="page"' : ''}>${j.org_id ? 'Work' : 'Overview'}</a><a href="#${second}" ${open === second ? 'aria-current="page"' : ''}>${{ registry: 'Registry', meat: 'Batches', halal: 'Halal', businesses: 'Businesses' }[second]}</a>${j.org_id ? '<button type="button" class="rec" data-new>Record</button>' : '<a href="#audit">Audit</a>'}<button type="button" data-scan>Scan</button><button type="button" data-menu>Menu</button>`;
  count();
}
let files = 0;
function net() {
  const n = Math.max(service.unsent().length, files), off = !navigator.onLine; $('net').className = off || n ? 'on' : '';
  $('net').innerHTML = off ? '<span class="st warn">Offline</span>' : n ? `<span class="st warn">${n} not sent</span>` : '';
  $('notes').innerHTML = noticeList() + (n && who() ? `<div class="box warn"><p><strong>${many(n, 'record is', 'records are')} on this device and not sent yet.</strong></p><button class="btn two small" data-send>Send now</button></div>` : '');
}
const answer = (r) => r.file ? (r.state === 'refused' ? { bad: true, text: `${r.title}: the file was refused. ${r.reason}` } : { good: true, text: `${r.title}: file sent` }) : r.outcome === 'accepted' ? { good: true, text: `${r.title}: saved` } : r.outcome === 'accepted_with_warning' ? { text: `${r.title}: saved. ${r.warnings.join('. ')}` } : r.outcome === 'held' ? { text: `${r.title}: waiting for your administrator. ${r.reason}` } : { bad: true, text: `${r.title}: refused. ${r.reason}` };
async function sendKept() { files = await service.filesWaiting(); if (service.unsent().length || files) { notices.push(...(await service.sendWaiting()).filter((r) => r.state !== 'waiting').map(answer)); files = await service.filesWaiting(); } }

/* ---------- which page ---------- */
let visit = 0, moved = false;
async function route() {
  const turn = ++visit, live = () => turn === visit; let at = location.hash.slice(1); try { at = decodeURIComponent(at.split('?')[0]) + (at.includes('?') ? '?' + at.split('?').slice(1).join('?') : ''); } catch { at = ''; }
  const join = /^join-([\w-]{20,100})$/.exec(at)?.[1]; page.onclick = null; for (const d of ['record', 'viewer']) if ($(d).open) $(d).close();
  if (join) { frame(null); $('notes').replaceChildren(); return joinPage(join, live); }
  if (!service.current()) { frame(null); $('notes').replaceChildren(); return signInPage(notices.splice(0).map((n) => n.text).join(' ')); }
  if (!who()) paint('<p role="status" class="lead">Loading</p>'); page.setAttribute('aria-busy', 'true');
  let failed = null, open = null;
  try {
    if (!await ready() || !live()) return; const j = job();
    if (!j.org_id && !j.operator) { frame(''); return paint(head('No job is set up', 'This account is not linked to a business now. Ask your administrator.')); }
    const [path, ask = ''] = at.split('?'), params = new URLSearchParams(ask), [first, id] = path.split(/\/(.*)/s), start = !j.org_id ? 'overview' : narrow.matches ? 'work' : 'overview';
    const deep = /^(do|code|file|business|record)-(.+)$/.exec(first), name = OLD[first] ?? first; let run;
    if (deep) {
      const [, kind, rest] = deep, code = codeIn(rest);
      if (kind === 'do' && j.org_id) { open = 'work'; run = () => record(rest, id, live); }
      if (kind === 'code' && code) { open = mine(j).some((m) => m.k === 'registry') ? 'registry' : 'meat'; run = () => codePage(code, live); }
      if (kind === 'file' && code && j.org_id) { open = 'registry'; run = () => filePage(code, live); }
      if (kind === 'record' && /^[0-9a-f-]{36}$/.test(rest)) { open = 'audit'; run = () => proofPage(rest, live); }
      if (kind === 'business' && j.operator) { open = 'businesses'; run = () => businessPage(rest, live); }
    } else if (first === 'held' && j.admin) { open = 'team'; run = () => heldPage(live); } else if (first === 'newplace' && j.admin) { open = 'farms'; run = () => newPlacePage(params); } else if (first === 'newbusiness' && j.operator) { open = 'businesses'; run = () => newBusinessPage(); }
    else if (PAGES[name]) { open = name; if (mine(j).some((m) => m.k === name)) run = () => PAGES[name](live, params, id, j); else run = () => paint(head('Not part of this job', `${MODULES.find((m) => m.k === name).name} is not used by ${j.organisation ? 'this kind of business' : 'the platform operator'}.`)); }
    if (!run) { open = start; run = () => PAGES[start](live, params); }
    frame(open); if (['work', 'overview'].includes(open) && !deep) await sendKept(); if (!live()) return;
    await run();
  } catch (e) { if (!live()) return; failed = e; } finally { if (live()) page.removeAttribute('aria-busy'); }
  if (!live()) return;
  if (failed?.status === 401) { forget(); frame(null); $('notes').replaceChildren(); return signInPage('You were signed out. Sign in again.'); }
  if (failed) { if (!known(failed)) console.error(failed); if (!who()) shell.classList.remove('out'); paint(`${head('This did not open')}<p>${h(known(failed) ? failed.message : 'Something went wrong on this page.')}</p><div class="acts"><button class="btn" data-again>Try again</button></div>`); }
  const parent = page.querySelector('.back')?.getAttribute('href'); if (parent && !failed) for (const a of document.querySelectorAll('#side nav a,#tabbar a')) a.toggleAttribute('aria-current', a.getAttribute('href') === parent);
  net(); const title = page.querySelector('h1')?.textContent; document.title = `${title ? title + ' · ' : ''}LivestockTrace Africa (demonstration)`;
  if (moved) { scrollTo(0, 0); page.focus({ preventScroll: true }); } moved = true;
}

/* ---------- the parts that stay ---------- */
const recordBox = async () => {
  const box = $('record'), draw = (html) => { box.innerHTML = `<h2 id="recordtitle">New record</h2>${html}<div class="acts"><button class="btn two" data-close>Close</button></div>`; }; draw('<p class="soft" role="status">Loading</p>'); box.showModal();
  try {
    const x = await context(), groups = {}; for (const t of Object.keys(FORMS)) if (x.rights.includes(t) && FORMS[t].group) (groups[FORMS[t].group] ??= []).push(t);
    draw(Object.keys(groups).length ? `<div class="menu">${Object.entries(groups).map(([g, l]) => `<section><h3>${h(g)}</h3>${l.map((t) => `<a href="#do-${t}">${h(FORMS[t].title)}</a>`).join('')}</section>`).join('')}</div>` : '<p>This job records only what is sent to it. Open the work queue to see what is waiting.</p>');
  } catch (e) { draw(`<p class="err" role="alert">${h(known(e) ? e.message : 'Something went wrong.')}</p>`); }
};
const menu = (open) => { shell.classList.toggle('open', open); $('menu').setAttribute('aria-expanded', open); if (open) $('side').querySelector('nav a')?.focus(); };
const openCode = () => scan((c) => go('#code-' + c));
$('who').onclick = peopleBox; $('new').onclick = recordBox; $('menu').onclick = () => menu(!shell.classList.contains('open')); $('aimscan').onclick = openCode;
$('tabbar').onclick = (e) => { const s = e.target.closest('button')?.dataset ?? {}; if ('new' in s) recordBox(); if ('scan' in s) openCode(); if ('menu' in s) menu(!shell.classList.contains('open')); };
$('look').onsubmit = (e) => { e.preventDefault(); const t = $('find').value.trim(), c = codeIn(t); if (!t) return $('find').focus(); $('find').value = ''; if (c) return go('#code-' + c); const k = ['registry', 'meat', 'businesses'].find((m) => mine(job()).some((z) => z.k === m)) ?? 'halal'; go(`#${k}?q=${encodeURIComponent(t)}`); };
shell.addEventListener('click', (e) => { if (shell.classList.contains('open') && !e.target.closest('#side,#menu')) menu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && shell.classList.contains('open')) { menu(false); (phone.matches ? $('tabbar').querySelector('[data-menu]') : $('menu')).focus(); } });
document.addEventListener('click', async (e) => {
  for (const d of ['record', 'people']) if ($(d).open && (e.target.closest(d === 'record' ? '[data-close],a' : '[data-shut]'))) $(d).close();
  const b = e.target.closest('button'), s = b?.dataset ?? {};
  if ('again' in s) again(); if ('print' in s) print(); if ('find' in s) openCode();
  if ('send' in s) { b.disabled = true; await sendKept(); again(); }
  if ('copy' in s) { try { await navigator.clipboard.writeText($('made').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('made')); b.textContent = 'Press copy on your keyboard'; } }
  if ('share' in s) navigator.share({ text: 'Your LivestockTrace sign-in link', url: $('made').textContent }).catch(() => {});
});
addEventListener('hashchange', route);
addEventListener('settled', () => { visit++; page.removeAttribute('aria-busy'); count(true); files || service.filesWaiting().then((n) => { files = n; net(); }); });
addEventListener('online', () => { if (service.current() && !/^#(do|file)-/.test(location.hash)) again(); else net(); }); addEventListener('offline', net);
route();
