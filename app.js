// The public page: scan or type a pack's code and see its record.
import { bitcoinCheck, fromBase64, recordsMatch } from './verify.js';
import { LANGUAGES, translate } from './words.js';

const API = 'https://clulubtmmxaawjqdgief.supabase.co/functions/v1/api', DETAIL = 'https://clulubtmmxaawjqdgief.supabase.co/functions/v1/screens/p/';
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
const HOLDS = [['Origin', 'The farm region and country the animals came from, and the batch the pack was cut from.'], ['Health and inspection', 'Vaccines, medicine waiting periods, the check before slaughter and the meat inspection.'], ['Halal reference', 'The certificate number and the body that issued it, so that you can confirm it with them.'], ['Packing and distribution', 'Where and when it was packed, how cold it was kept on the road and when the shop received it.'], ['Record integrity', 'A seal over the records that your own phone checks against Bitcoin.']];
function home() {
  $('page').innerHTML = `<div class="lookup"><div class="wrap"><section><h1>${t('See where your meat comes from')}</h1><p>${t('Scan the code on a pack to follow it from the farm to the shop.')}</p><button class="btn tag" data-scan>${t('Scan a pack')}</button>
  <form class="type" id="type" novalidate><label for="code">${t('Or type the code')}</label><div><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" dir="ltr" aria-describedby="hint codeerr"><button class="btn two">${t('Show the record')}</button></div><small id="hint">${t('The code has 11 letters and digits.')}</small><p class="err" id="codeerr" role="alert"></p></form></section>
  <section><h2>${t('No pack in your hand? Try one of these')}</h2><ul class="packs">${SAMPLES.map((s) => `<li><a href="#v-${s.code}"><strong>${t(s.product)}</strong><span>${h(country(s.from))} ${lang === 'ar' ? '←' : '→'} ${h(country(s.to))}</span><span class="no" dir="ltr">${show(s.code)}</span></a></li>`).join('')}</ul><p><a href="#labels">${t('Print labels to scan')}</a></p></section></div></div>
  <div class="wrap"><section class="part"><h2>${t('What a passport shows')}</h2><dl class="holds">${HOLDS.map(([k, x]) => `<div><dt>${t(k)}</dt><dd>${t(x)}</dd></div>`).join('')}</dl></section>
  <section class="part"><h2>${t('See how the records are made')}</h2><div><p>${t('Follow invented animals yourself, from the farm to the supermarket. What you add stays in your browser.')}</p><a class="btn two" href="app/">${t('Open the walk-through')}</a></div></section></div>`;
}

async function labels(current) {
  if (!window.qrcode) await load('lib/qrcode.js');
  if (!current()) return;
  const square = (text) => { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ scalable: true, margin: 4 }); };
  const base = location.href.split('#')[0];
  $('page').innerHTML = `<div class="wrap"><div class="noprint"><h1 id="top">${t('Labels to scan')}</h1><p>${t('Print this page, or open it on a second screen, and scan a label with any phone camera.')}</p><div class="acts"><button class="btn" data-print>${t('Print')}</button></div></div>
  <div class="labels">${SAMPLES.map((s) => `<div class="label"><span class="stamp">${t('Sample label')}</span><strong>${t(s.product)}</strong>${square(`${base}#v-${s.code}`)}<div class="no" dir="ltr">${show(s.code)}</div></div>`).join('')}</div></div>`;
}

const message = (title, text, retry) => { $('page').innerHTML = `<div class="wrap"><section class="result plain"><h1>${t(title)}</h1><p>${t(text)}</p></section><div class="acts">${retry ? `<button class="btn" data-again>${t('Try again')}</button>` : ''}<button class="btn ${retry ? 'two' : ''}" data-scan>${t('Scan another pack')}</button></div></div>`; };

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
    const more = fetch(DETAIL + code, { signal: AbortSignal.timeout(15000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null); // the page still works without the extra facts
    const r = await ask('/p/' + code); if (!current()) return;
    if (r.status === 404) return message('No record found', 'Nothing is recorded under this code. If it came from a pack, treat the pack as not verified.');
    if (r.status === 429) return message('The record could not be opened', 'Too many look-ups in one minute. Wait a minute and try again.', true);
    if (r.status !== 200 || !['verified', 'partly_verified', 'warning'].includes(r.body.result)) throw Error('Unexpected answer');
    view = { ...r.body, detail: await more };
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
  const animal = v.kind === 'animal', d = v.detail ?? {}, on = (x) => x && h(day(x));
  const list = (rows) => `<dl>${rows.filter((r) => r[1]).map(([name, value]) => `<div><dt>${t(name)}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  const part = (title, body) => `<section class="part"><h2>${t(title)}</h2><div>${body}</div></section>`;
  const status = (k, word) => `<span class="st ${k}">${t(word)}</span>`;

  const slaughter = v.slaughter ?? [], parts = [];
  if (animal) {
    parts.push(part('Identity', list([['Breed', h(v.breed)], ['Sex', v.sex && t(v.sex)], ['Born about', v.born_about && h(day(v.born_about, { month: 'long', year: 'numeric' }))], ['Comes from', h(place(v.origin))], ['Registered on', on(d.registered_on)], ['Animals left', v.group && h(v.head)], ['Times it changed hands', h(v.handovers)]])));
    parts.push(part('Health and inspection', list([['Vaccines', v.vaccinations.length ? v.vaccinations.map((x) => `${h(x.product)}, ${on(x.date)}`).join('<br>') : t('None recorded')], ['Medicine treatments', d.treatments != null && h(d.treatments)], ['Laboratory tests', d.lab_tests != null && h(d.lab_tests)], ['Health check before slaughter', d.inspection && `${status(d.inspection.fit ? 'ok' : 'bad', d.inspection.fit ? 'Fit' : 'Not fit')}, ${on(d.inspection.date)}`]])));
  } else {
    const origins = (v.origins ?? []).map((x) => h(place(x))).join('<br>'), g = d.health;
    const stops = [['Farm', origins, ''], ['Slaughter and packing', slaughter.map((x) => h(place({ name: x.place, country: x.country }))).join('<br>'), slaughter.map((x) => on(x.date)).join(', ')], ['Shop', h(place(v.shop)), on(d.shelved_on)]].filter((x) => x[1]);
    parts.push(part('Where it has been', `<ol class="route">${stops.map(([k, where, when]) => `<li><small>${t(k)}</small><strong>${where}</strong>${when ? `<span>${when}</span>` : ''}</li>`).join('')}</ol>`));
    parts.push(part('Origin and animals', list([['Comes from', origins], [v.traced === 'group' ? 'Flocks or herds in this pack’s batch' : 'Animals in this pack’s batch', h(v.animals)], ['Animals vaccinated', g && t('{n} of {d}', { n: g.vaccinated, d: g.animals })], ['Animals given medicine', g && t('{n} of {d}', { n: g.treated, d: g.animals })]])));
    parts.push(part('Health and inspection', list([['Health check before slaughter', on(g?.checked_on)], ['Slaughtered on', slaughter.map((x) => on(x.date)).join('<br>')], ['Slaughtered at', slaughter.map((x) => h(place({ name: x.place, country: x.country }))).join('<br>')], ['Meat inspected', on(g?.inspected_on)], ['Carcasses that passed inspection', g?.carcasses && t('{n} of {d}', { n: g.passed, d: g.carcasses })]])));
    const steps = (v.halal?.trail ?? []).map((x) => `<li>${icon(x.ok === true ? 'y' : x.ok === false ? 'n' : 'w')}<span>${t(x.check)}${x.ok === true ? '' : `<small>${t(x.ok === false ? 'Failed' : 'Not recorded yet')}</small>`}</span></li>`).join('');
    parts.push(part('Halal reference', v.halal?.certifier
      ? `<div class="ref">${list([['Certificate number', `<bdi>${h(v.halal.certificate)}</bdi>`], ['Issued by', h(v.halal.certifier)], ['Recorded on', on(d.certificate_recorded_on)], ['Valid until', on(v.halal.valid_until)], ['Status of the reference', v.halal.live ? status('seal', 'In date, to be confirmed with the issuer') : new Date(v.halal.valid_until) < new Date() ? status('bad', 'Out of date') : status('bad', 'Stopped by the certifier')]])}<p>${t('LivestockTrace records this reference. It does not certify halal. Confirm the number with the body named here.')}</p></div><h3>${t('Steps recorded for this product')}</h3><ol class="checks two">${steps}</ol>`
      : `<p>${t('No halal certificate is recorded for this product.')}</p>`));
    const sent = (d.deliveries ?? []).map((x) => `<tr><td data-t="${t('Delivered to')}">${h(place(x.to))}</td><td data-t="${t('Sent')}">${on(x.sent_on)}</td><td data-t="${t('Received')}">${x.ok === false ? status('bad', 'Refused') : x.received_on ? on(x.received_on) : status('warn', 'On the road')}</td><td data-t="${t('Temperature on arrival')}"><span>${x.temp_c == null ? '' : `<span class="st ${x.temp_c <= x.limit_c ? 'ok' : 'bad'}"><bdi dir="ltr">${h(x.temp_c.toLocaleString(locale()))} °C</bdi></span> `}<small>${t('limit {n} °C', { n: x.limit_c.toLocaleString(locale()) })}</small></span></td></tr>`).join('');
    parts.push(part('Packing and distribution', list([['Batch', d.batch && `<span class="no" dir="ltr">${show(d.batch)}</span>`], ['Packed on', on(d.packed_on)], ['Packed at', d.facility && h(place(d.facility))], ['Sold at', h(place(v.shop))], ['On the shelf since', on(d.shelved_on)], ['Use by', on(v.use_by)], ['Export documents', d.export && t('{n} recorded for {d}', { n: d.export.documents, d: country(d.export.to_country) })]])
      + (!v.detail ? '' : sent ? `<table class="legs"><thead><tr><th>${t('Delivered to')}</th><th>${t('Sent')}</th><th>${t('Received')}</th><th>${t('Temperature on arrival')}</th></tr></thead><tbody>${sent}</tbody></table>` : `<p class="soft">${t('No delivery is recorded yet.')}</p>`)));
  }

  const trip = []; for (const r of c.proof?.records ?? []) { if (r.type === 'offer') continue; const at = r.at.slice(0, 10), last = trip.find((x) => x.type === r.type && x.d === at); if (last) last.n++; else trip.push({ type: r.type, d: at, at: r.at, n: 1 }); }
  trip.sort((a, b) => (a.at < b.at ? -1 : 1));
  if (trip.length) parts.push(part('The journey', `<ol class="trip">${trip.map((x) => `<li><small>${on(x.at)}</small><strong>${t(STEPS[x.type] ?? 'Other record')}${x.n > 1 ? ` (${x.n})` : ''}</strong></li>`).join('')}</ol>`));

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

  $('page').innerHTML = `<article class="wrap pass"><div class="head"><p class="soft">${t(animal ? 'Animal passport' : 'Product passport')}</p><h1>${t(v.product ?? v.species)}</h1><span class="no" dir="ltr">${show(v.code)}</span><span class="stamp">${t('Sample data')}</span></div>
  <section class="result ${result}"><h2>${t({ verified: 'Verified', partly_verified: 'Partly verified', warning: 'Warning' }[result])}</h2>
  <ul>${[...bad.map((x) => ['n', x]), ...limits.map((x) => ['w', x]), ...(bad.length ? [] : v.confirmed.map((x) => ['y', x]))].map(([k, x]) => `<li>${icon(k)}<span>${t(x)}</span></li>`).join('')}</ul></section>
  ${parts.join('')}
  ${part('Record integrity', `<h3>${t('Blockchain check, done on your phone')}</h3><ul class="checks">${seals.join('')}</ul>${c.proof?.seal ? `<p><code dir="ltr">${h(c.proof.seal)}</code></p>` : ''}<p class="soft">${t('A seal shows that records were not changed after they were written. It cannot show that they were true to begin with.')}</p>${proofFile ? `<button class="btn two small" data-proof>${t('Download the proof file')}</button>` : ''}`)}
  <p class="soft">${t(v.note)}</p>
  <div class="acts"><button class="btn" data-scan>${t('Scan another pack')}</button></div></article>`;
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
  $('demo').innerHTML = t('Demonstration only. Every animal, farm, shop and certificate here is invented.'); $('signin').innerHTML = t('Sign in'); $('lang').setAttribute('aria-label', translate('Language', lang));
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
