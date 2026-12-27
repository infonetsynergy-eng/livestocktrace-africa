// The public page: scan or type a pack's code and see its record.
import { draw } from './art.js';
import { bitcoinCheck, fromBase64, recordsMatch } from './verify.js';
import { LANGUAGES, translate } from './words.js';

const API = 'https://clulubtmmxaawjqdgief.supabase.co/functions/v1/api';
const BITCOIN_SITES = ['https://blockstream.info', 'https://mempool.space'];
// The invented packs that were loaded into the service. Change these if the sample data is loaded again.
const SAMPLES = [
  { code: '5V2TR2K6JT4', product: 'Beef', species: 'Cattle', from: 'NG', to: 'AE' },
  { code: '4RUR46U2ZW3', product: 'Lamb', species: 'Sheep', from: 'AU', to: 'GB' },
  { code: '3KPESGZFWYD', product: 'Chicken', species: 'Chicken', from: 'BR', to: 'AE' },
];
const STEPS = { register: 'Registered on the farm', vaccinate: 'Vaccinated', treat: 'Treated with medicine', feed: 'Fed', accept: 'Handed over', depart: 'Left by road', arrive: 'Arrived and counted', ante: 'Health check before slaughter', slaughter: 'Slaughter recorded', inspect: 'Meat inspected', batch: 'Cut and packed into a batch', halal: 'Halal certificate recorded', halalstop: 'Halal certificate stopped', export: 'Export documents recorded', ship: 'Sent to the shop', receive: 'Received by the shop', shelf: 'Put on the shelf', recall: 'Recalled', missing: 'Reported missing', found: 'Found again', correct: 'A record was corrected' };

const $ = (id) => document.getElementById(id);
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICON = { y: '<path d="M4 13l5 5L20 6"/>', n: '<path d="M6 6l12 12M18 6L6 18"/>', w: '<path d="M12 5v9M12 19v.01"/>' };
const icon = (k) => `<svg class="i ${k}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- language ---------- */
let lang = 'en';
try { lang = localStorage.getItem('lang') ?? navigator.languages?.map((l) => l.slice(0, 2)).find((l) => LANGUAGES[l]) ?? 'en'; } catch { /* storage may be blocked */ }
if (!LANGUAGES[lang]) lang = 'en';
const t = (s, values) => h(translate(s, lang, values));
const locale = () => (lang === 'en' ? 'en-GB' : lang);
const day = (d, options = { day: 'numeric', month: 'short', year: 'numeric' }) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString(locale(), { ...options, timeZone: 'UTC' }); };
const country = (c) => { try { return new Intl.DisplayNames([locale()], { type: 'region' }).of(c); } catch { return c; } };
const place = (p) => [p?.name, p?.region, p?.country && country(p.country)].filter(Boolean).join(', ');

/* ---------- codes: ten letters or digits and a check letter ---------- */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const clean = (s) => String(s).toUpperCase().replace(/[^0-9A-Z]/g, '');
const valid = (c) => c.length === 11 && [...c].every((x) => ALPHABET.includes(x)) && ALPHABET[[...c.slice(0, 10)].reduce((a, x, i) => a + (i + 2) * ALPHABET.indexOf(x), 0) % 31] === c[10];
const show = (c) => `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
/** Only ever takes a code out of a QR. The page never opens an address that a QR code holds. */
/** The walk-through in app/ has its own invented packs, marked #d-CODE. They are not in the service, so they open there. */
const appCodeIn = (text) => { const c = clean(/#d-([0-9a-z-]+)$/i.exec(text)?.[1] ?? ''); return valid(c) ? c : null; };
const codeIn = (text) => { const c = clean(/#v-([0-9a-z-]+)$/i.exec(text)?.[1] ?? text); return valid(c) ? c : null; };

/* ---------- pages ---------- */
function home() {
  $('page').innerHTML = `<section class="hero"><div class="wrap"><div class="txt"><h1>${t('See where your meat comes from')}</h1><p>${t('Scan the code on a pack to follow it from the farm to the shop.')}</p><button class="btn tag" data-scan>${t('Scan a pack')}</button></div><div class="big">${draw('Cattle')}</div></div></section>
  <div class="wrap"><form class="type" id="type" novalidate><label for="code">${t('Or type the code')}</label><div><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" dir="ltr" aria-describedby="hint codeerr"><button class="btn">${t('Show the record')}</button></div><small id="hint">${t('The code has 11 letters and digits.')}</small><p class="err" id="codeerr" role="alert"></p></form>
  <h2>${t('No pack in your hand? Try one of these')}</h2><ul class="packs">${SAMPLES.map((s) => `<li><a href="#v-${s.code}">${draw(s.species)}<span><strong>${t(s.product)}</strong>${h(country(s.from))} ${lang === 'ar' ? '←' : '→'} ${h(country(s.to))}<br><small dir="ltr">${show(s.code)}</small></span></a></li>`).join('')}</ul>
  <div class="acts"><a class="btn two" href="#labels">${t('Print labels to scan')}</a></div>
  <h2>${t('See how the records are made')}</h2><p>${t('Follow invented animals yourself, from the farm to the supermarket. What you add stays in your browser.')}</p><div class="acts"><a class="btn two" href="app/">${t('Open the walk-through')}</a></div></div>`;
}

async function labels(current) {
  if (!window.qrcode) await load('lib/qrcode.js');
  if (!current()) return;
  const square = (text) => { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ scalable: true, margin: 4 }); };
  const base = location.href.split('#')[0];
  $('page').innerHTML = `<div class="wrap"><div class="noprint"><h1 id="top">${t('Labels to scan')}</h1><p>${t('Print this page, or open it on a second screen, and scan a label with any phone camera.')}</p><div class="acts"><button class="btn" data-print>${t('Print')}</button></div></div>
  <div class="labels">${SAMPLES.map((s) => `<div class="label"><span class="stamp">${t('Sample label')}</span><strong>${t(s.product)}</strong>${square(`${base}#v-${s.code}`)}<div class="no" dir="ltr">${show(s.code)}</div></div>`).join('')}</div></div>`;
}

const message = (title, text, retry) => { $('page').innerHTML = `<div class="wrap"><section class="result plain"><div><h1>${t(title)}</h1><p>${t(text)}</p></div></section><div class="acts">${retry ? `<button class="btn" data-again>${t('Try again')}</button>` : ''}<button class="btn ${retry ? 'two' : ''}" data-scan>${t('Scan another pack')}</button></div></div>`; };

const ask = async (path) => { const r = await fetch(API + path, { signal: AbortSignal.timeout(20000) }); return { status: r.status, body: await r.json() }; };

/** Everything the visitor's phone can check for itself. */
async function inspect(code, seal) {
  const { status, body } = await ask(`/p/${code}/proof`); if (status !== 200) throw Error('No proof');
  if (!body.seal) return { state: 'unsealed' };
  if (body.seal !== seal || !await recordsMatch(body)) return { state: 'mismatch', proof: body };
  const bitcoin = await bitcoinCheck(body, BITCOIN_SITES).catch((e) => ({ unread: true, block: e.block }));
  return { state: 'match', proof: body, bitcoin };
}

let proofFile = null;
async function record(code, current) {
  $('page').innerHTML = `<div class="wrap"><section class="result plain" role="status"><div><h1>${t('Looking up the record')}</h1><p>${t('Checking the seal on your phone')}</p></div></section></div>`;
  let view, checked;
  try {
    const r = await ask('/p/' + code); if (!current()) return;
    if (r.status === 404) return message('No record found', 'Nothing is recorded under this code. If it came from a pack, treat the pack as not verified.');
    if (r.status === 429) return message('The record could not be opened', 'Too many look-ups in one minute. Wait a minute and try again.', true);
    if (r.status !== 200 || !['verified', 'partly_verified', 'warning'].includes(r.body.result)) throw Error('Unexpected answer');
    view = r.body;
  } catch { if (current()) message('The record could not be opened', 'We could not reach the record service. This says nothing about the pack. Check your connection and try again.', true); return; }
  checked = await inspect(code, view.blockchain.seal).catch(() => ({ state: 'unknown' }));
  if (current()) paint(view, checked);
}

function paint(v, c) {
  // The phone's own check can only lower the service's answer, never raise it.
  const bad = [...v.warnings], limits = [...v.limits];
  if (c.state === 'mismatch') bad.unshift('The records do not match their seal. Something may have been changed.');
  if (c.bitcoin === false) bad.unshift('The Bitcoin block does not hold this seal');
  if (c.state === 'unknown') limits.push('Your phone could not check the seal this time');
  if (c.state === 'unsealed') limits.push('The newest records are not sealed yet');
  const result = bad.length ? 'warning' : limits.length ? 'partly_verified' : v.result;
  const animal = v.kind === 'animal', facts = [];
  const fact = (name, value) => value && facts.push(`<div><dt>${t(name)}</dt><dd>${value}</dd></div>`);
  if (animal) {
    fact('Breed', h(v.breed)); fact('Sex', v.sex && t(v.sex)); fact('Born about', v.born_about && h(day(v.born_about, { month: 'long', year: 'numeric' }))); fact('Comes from', h(place(v.origin)));
    if (v.group) fact('Animals left', h(v.head)); fact('Times it changed hands', h(v.handovers)); fact('Vaccines', v.vaccinations.length ? v.vaccinations.map((x) => `${h(x.product)}, ${h(day(x.date))}`).join('<br>') : t('None recorded'));
  } else {
    fact('Comes from', (v.origins ?? []).map((x) => h(place(x))).join('<br>')); fact(v.traced === 'group' ? 'Flocks or herds in this pack’s batch' : 'Animals in this pack’s batch', h(v.animals));
    fact('Slaughtered', (v.slaughter ?? []).map((x) => `${h(day(x.date))}<br>${h(place({ name: x.place, country: x.country }))}`).join('<br>'));
    fact('Sold at', h(place(v.shop))); fact('Use by', v.use_by && h(day(v.use_by)));
  }
  fact('Code', `<span dir="ltr">${show(v.code)}</span>`);

  const halal = animal ? '' : `<h2>${t('Halal trail')}</h2>` + (v.halal?.certifier
    ? `<ol class="checks">${v.halal.trail.map((x) => `<li>${icon(x.ok === true ? 'y' : x.ok === false ? 'n' : 'w')}<span>${t(x.check)}${x.ok === true ? '' : `<small>${t(x.ok === false ? 'Failed' : 'Not recorded yet')}</small>`}</span></li>`).join('')}</ol><p class="soft">${t('Certificate')} <bdi>${h(v.halal.certificate)}</bdi>, ${h(v.halal.certifier)}, ${t('valid until')} ${h(day(v.halal.valid_until))}</p>`
    : `<p>${t('No halal certificate is recorded for this product.')}</p>`);

  const trip = []; for (const r of c.proof?.records ?? []) { if (r.type === 'offer') continue; const d = r.at.slice(0, 10), last = trip.find((x) => x.type === r.type && x.d === d); if (last) last.n++; else trip.push({ type: r.type, d, at: r.at, n: 1 }); }
  trip.sort((a, b) => (a.at < b.at ? -1 : 1));
  const journey = trip.length ? `<h2>${t('The journey')}</h2><ol class="trip">${trip.map((x) => `<li><strong>${t(STEPS[x.type] ?? 'Other record')}${x.n > 1 ? ` (${x.n})` : ''}</strong><small>${h(day(x.at))}</small></li>`).join('')}</ol>` : '';

  const line = (k, title, more = '') => `<li>${icon(k)}<span>${title}${more ? `<small>${more}</small>` : ''}</span></li>`, seals = [];
  if (c.state === 'match') seals.push(line('y', t('{n} records match their seal', { n: c.proof.records.length })));
  if (c.state === 'mismatch') seals.push(line('n', t('The records do not match their seal. Something may have been changed.')));
  if (c.state === 'unknown') seals.push(line('w', t('Your phone could not check the seal this time')));
  if (c.state === 'unsealed') seals.push(line('w', t('The newest records are not sealed yet')));
  if (c.state === 'match') {
    if (c.bitcoin?.unread) seals.push(line('w', t('The Bitcoin website could not be reached to check the block'), c.bitcoin.block ? `${t('The proof names Bitcoin block {n}. Try again later.', { n: c.bitcoin.block })} <a href="https://mempool.space/block/${c.bitcoin.block}" target="_blank" rel="noopener noreferrer">${t('See the block')}</a>` : ''));
    else if (c.bitcoin) seals.push(line('y', t('The seal is in Bitcoin block {n}', { n: c.bitcoin.block }), `${t('Written {d}. Your phone checked this with a public Bitcoin website.', { d: day(c.bitcoin.time) })} <a href="${c.bitcoin.site}/block/${c.bitcoin.id}" target="_blank" rel="noopener noreferrer">${t('See the block')}</a>`));
    else if (c.bitcoin === false) seals.push(line('n', t('The Bitcoin block does not hold this seal')));
    else if (c.proof.bitcoin?.length) seals.push(line('w', t('The seal has been sent and is waiting for a Bitcoin block'), t('This can take some hours. Until then it is not proven on the blockchain.')));
    else seals.push(line('w', t('The seal has not been sent to Bitcoin yet')));
  }
  const ots = c.proof?.bitcoin?.find((b) => b.state === 'confirmed') ?? c.proof?.bitcoin?.[0];
  proofFile = ots ? { name: c.proof.seal + '.ots', data: ots.ots } : null;

  $('page').innerHTML = `<div class="wrap"><section class="result ${result}"><div><h1>${t({ verified: 'Verified', partly_verified: 'Partly verified', warning: 'Warning' }[result])}</h1><p class="what">${t(v.product ?? v.species)}</p></div><span class="stamp">${t('Sample data')}</span>
  <ul>${[...bad.map((x) => ['n', x]), ...limits.map((x) => ['w', x]), ...(bad.length ? [] : v.confirmed.map((x) => ['y', x]))].map(([k, x]) => `<li>${icon(k)}<span>${t(x)}</span></li>`).join('')}</ul></section>
  <div class="cols"><div><h2>${t('What we know')}</h2><dl>${facts.join('')}</dl>${halal}</div><div>${journey}</div></div>
  <h2>${t('Blockchain check, done on your phone')}</h2><ul class="checks">${seals.join('')}</ul>${c.proof?.seal ? `<p><code dir="ltr">${h(c.proof.seal)}</code></p>` : ''}
  <p class="soft">${t('A seal shows that records were not changed after they were written. It cannot show that they were true to begin with.')}</p><p class="soft">${t(v.note)}</p>
  <div class="acts"><button class="btn" data-scan>${t('Scan another pack')}</button>${proofFile ? `<button class="btn two" data-proof>${t('Download the proof file')}</button>` : ''}</div></div>`;
}

/* ---------- scanning ---------- */
const load = (src) => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = () => { s.remove(); no(Error('Could not load ' + src)); }; document.head.append(s); });
let stream = null, scanning = 0;
function read(source, w, height, max) {
  const k = Math.min(1, max / Math.max(w, height)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, c.width, c.height); const i = x.getImageData(0, 0, c.width, c.height); return window.jsQR(i.data, i.width, i.height)?.data ?? null;
}
function stopCamera() { scanning++; stream?.getTracks().forEach((x) => x.stop()); stream = null; $('video').srcObject = null; }
/** Opens the pack that a QR code names. False if the QR code is not ours. */
function follow(text) { const inApp = appCodeIn(text), code = inApp ? null : codeIn(text); if (inApp) location.href = 'app/#d-' + inApp; else if (code) open(code); return !!(inApp || code); }
function open(code) { $('scanner').close(); if (location.hash === '#v-' + code) route(); else location.hash = 'v-' + code; }
async function scan() {
  stopCamera(); const mine = scanning, box = $('scanner'), video = $('video'); $('scanmsg').textContent = ''; box.classList.remove('off'); if (!box.open) box.showModal();
  try {
    const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    if (mine !== scanning) { got.getTracks().forEach((x) => x.stop()); return; }
    stream = got; video.srcObject = stream; await video.play(); if (!window.jsQR) await load('lib/jsQR.js');
  } catch { if (mine === scanning) { stopCamera(); box.classList.add('off'); $('scanmsg').innerHTML = t('The camera could not be opened. Allow it in your browser, use a photo, or type the code.'); } return; }
  const look = () => {
    if (mine !== scanning) return;
    const text = video.videoWidth ? read(video, video.videoWidth, video.videoHeight, 640) : null;
    if (text) { if (follow(text)) return stopCamera(); $('scanmsg').innerHTML = t('That QR code is not from LivestockTrace.'); }
    setTimeout(look, 150);
  };
  look();
}
async function photo(file) {
  try {
    if (!window.jsQR) await load('lib/jsQR.js');
    const b = await createImageBitmap(file); let text = null; for (const max of [900, 1600, 500]) if ((text = read(b, b.width, b.height, max))) break;
    if (text && follow(text)) return;
    $('scanmsg').innerHTML = t(text ? 'That QR code is not from LivestockTrace.' : 'No QR code found in that photo. Move closer and keep it sharp.');
  } catch { $('scanmsg').innerHTML = t('No QR code found in that photo. Move closer and keep it sharp.'); }
}

/* ---------- start ---------- */
let visit = 0, moved = false;
function route() {
  const mine = ++visit, current = () => mine === visit, code = /^#v-(.+)$/i.exec(location.hash)?.[1];
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('demo').innerHTML = t('Demonstration only. Every animal, farm, shop and certificate here is invented.'); $('lang').setAttribute('aria-label', translate('Language', lang));
  $('foot').innerHTML = `<p><a href="work/">${t('Sign in to record work')}</a></p><p>${t('Pictures stay on your phone. We count each look-up by code, time and country.')}</p>${lang === 'en' ? '' : `<p>${t('This translation was made by computer and has not been checked by a native speaker.')}</p>`}`;
  $('aim').innerHTML = t('Point the camera at the QR code'); $('photolabel').innerHTML = t('Use a photo instead'); $('stop').innerHTML = t('Close');
  if (code) { const c = codeIn(code); if (c) record(c, current); else message('No record found', 'That code has a typing mistake. Check it against the pack.'); }
  else if (location.hash === '#labels') labels(current); else home();
  if (moved) { scrollTo(0, 0); $('page').focus({ preventScroll: true }); } moved = true;
}
$('lang').innerHTML = Object.entries(LANGUAGES).map(([k, v]) => `<option value="${k}" lang="${k}" ${k === lang ? 'selected' : ''}>${v}</option>`).join('');
$('lang').onchange = (e) => { lang = e.target.value; try { localStorage.setItem('lang', lang); } catch { /* storage may be blocked */ } moved = false; route(); };
$('stop').onclick = () => $('scanner').close();
$('scanner').addEventListener('close', stopCamera);
$('photo').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) photo(f); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if ('scan' in b.dataset) scan(); if ('again' in b.dataset) route(); if ('print' in b.dataset) print();
  if ('proof' in b.dataset && proofFile) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([fromBase64(proofFile.data)])); a.download = proofFile.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
});
document.addEventListener('submit', (e) => { if (e.target.id !== 'type') return; e.preventDefault(); const c = codeIn($('code').value); if (c) location.hash = 'v-' + c; else { $('codeerr').innerHTML = t('That code has a typing mistake. Check it against the pack.'); $('code').focus(); } });
// Let go of the camera while the page is hidden (choosing a photo also hides it on some phones).
document.addEventListener('visibilitychange', () => { if (!$('scanner').open) return; if (document.hidden) stopCamera(); else scan(); });
addEventListener('hashchange', route);
route();
