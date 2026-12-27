// The form for every kind of record, and what is shown after it is signed.
import { codeIn, show } from './codes.js';
import { FORMS, ROLES } from './forms.js';
import { scan } from './scan.js';
import * as service from './service.js';
import { clockOffset, context, screen } from './session.js';
import { $, Problem, country, facts, go, h, head, load, mark, onSubmit, page, paint } from './ui.js';

export const COUNTRIES = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
export const countryList = () => COUNTRIES.map((c) => [c, country(c)]).sort((a, b) => a[1].localeCompare(b[1]));
export const trailList = (l) => (l ?? []).map((t) => `<li>${mark(t.ok)}<span>${h(t.check)}${t.ok === true ? '' : `<small>${t.ok === false ? 'Failed' : 'Not recorded yet'}</small>`}</span></li>`).join('');
/** A button for one kind of record, only when this job may make it. */
export const act = (x, type, id = '', cls = 'btn two small', label) => x.rights.includes(type) ? `<a class="${cls}" href="#do-${type}${id ? '/' + h(encodeURIComponent(id)) : ''}">${h(label ?? FORMS[type].title)}</a>` : '';

const HOME = '<a class="back" href="#work">Work queue</a>';
const herd = (a) => `${h(a.breed || '')}${a.breed && (a.group || a.sex) ? ', ' : ''}${a.group ? `${a.head_left} head` : h(a.sex ?? '')}`;
const hex = (b) => [...new Uint8Array(b)].map((z) => z.toString(16).padStart(2, '0')).join('');
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

export async function record(type, id, live, preset) {
  const form = FORMS[type]; if (!form) return go('#work');
  const x = await context(); if (!live()) return; x.id = id; if (!x.rights.includes(type)) { paint(head('Not part of this job', 'This kind of record belongs to another role.', '', HOME)); return; }
  if (form.find) { x.item = form.find(x.work, id); if (!x.item) { paint(head('Already done', 'This is no longer waiting. Someone may have recorded it already.', '', HOME)); return; } }
  if (type === 'export') { x.ready = (await screen('exports')).ready; x.countries = countryList(); }
  const fields = form.fields(x), needs = (k) => fields.some((f) => f.kind === k);
  let herdList = [], directory = [];
  if (needs('animal') || needs('animals')) { const wide = ['vet', 'driver', 'inspector'].includes(x.role); herdList = (await service.get('/v1/animals')).filter((a) => (wide || a.held_by_us) && a.status === 'farm' && a.head_left > 0); }
  if (needs('place')) directory = await service.get('/v1/directory');
  const trail = needs('trail') ? (await service.get('/v1/batches/' + id))[0]?.halal_trail : null; if (!live()) return;
  x.heads = (codes) => herdList.filter((a) => codes.includes(a.code)).reduce((n, a) => n + a.head_left, 0);

  const animalRows = (f) => { const l = herdList.filter((a) => (!f.groups || a.group && a.head_left > 1) && (f.lost ? a.missing : !a.missing || f.kind === 'animals' && ['feed', 'treat', 'vaccinate'].includes(type))), many = f.kind === 'animals', on = preset ?? id; return l.length ? `${l.length > 6 ? '<input class="filter" type="search" placeholder="Search by code, breed or kind" aria-label="Search animals">' : ''}<div class="rows">${l.map((a) => `<label data-find="${h(`${a.code} ${show(a.code)} ${a.breed ?? ''} ${x.name(a.species)}`.toLowerCase())}"><input type="${many ? 'checkbox' : 'radio'}" name="${f.k}" value="${h(a.code)}" ${a.code === on || l.length === 1 && !many ? 'checked' : ''}><span><strong>${h(x.name(a.species))} ${h(show(a.code))}</strong><small>${herd(a)}</small></span></label>`).join('')}</div><button type="button" class="btn two small" data-scanfor="${f.k}">Scan a tag</button>` : `<p class="soft">${f.lost ? 'No animal is reported missing.' : 'No animal is here yet.'}</p>`; };
  const placeOptions = (f) => { const l = directory.flatMap((o) => o.places.filter((p) => f.kinds.includes(p.kind) && (f.self || o.id !== x.org)).map((p) => ({ p, o }))); return `<option value="">Choose</option>${l.map(({ p, o }) => `<option value="${h(o.id)}|${h(p.id)}">${h(p.name)}${p.name === o.name ? '' : ` (${h(o.name)})`}, ${h([p.region, country(p.country)].filter(Boolean).join(', '))}</option>`).join('')}`; };
  const docRow = () => '<div class="docrow"><input type="text" maxlength="120" placeholder="Name of the document" aria-label="Name of the document"><input type="file" aria-label="File"></div>';
  const draw1 = (f) => {
    const opt = f.optional ? ' <span class="opt">(optional)</span>' : '', wrap = (inner, group) => `<div class="f" data-k="${f.k ?? ''}">${group ? `<fieldset><legend>${h(f.label)}${opt}</legend>${inner}</fieldset>` : `<label for="v-${f.k}">${h(f.label)}${opt}</label>${inner}`}${f.hint ? `<small>${h(f.hint)}</small>` : ''}</div>`;
    const v = f.value ?? '';
    switch (f.kind) {
      case 'note': return `<p class="box">${h(f.text)}</p>`;
      case 'facts': return facts(f.facts);
      case 'trail': return `<h2>Halal steps recorded so far</h2><ol class="checks">${trailList(trail)}</ol>`;
      case 'text': return wrap(`<input id="v-${f.k}" maxlength="120" value="${h(v)}" autocomplete="off">`);
      case 'code': return wrap(`<div class="line"><input id="v-${f.k}" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="btn two" data-scanfor="${f.k}">Scan</button></div>`);
      case 'number': return wrap(`<input id="v-${f.k}" type="number" inputmode="decimal" step="${f.step ?? 'any'}" ${f.min === undefined ? '' : `min="${f.min}"`} ${f.max === undefined ? '' : `max="${f.max}"`} value="${h(v)}">`);
      case 'date': return wrap(`<input id="v-${f.k}" type="date" ${f.past ? `max="${today()}"` : ''} ${f.future ? `min="${today()}"` : ''}>`);
      case 'select': return f.options.length ? wrap(`<select id="v-${f.k}">${f.options.length > 1 && !v ? '<option value="">Choose</option>' : ''}${f.options.map(([k, l]) => `<option value="${h(k)}" ${k === v || k === id ? 'selected' : ''}>${h(l)}</option>`).join('')}</select>`) : `<p class="box warn">${h(f.empty ?? 'No place is set up for this yet. Ask your administrator.')}</p>`;
      case 'choice': return wrap(`<div class="choice">${f.options.map(([k, l]) => `<label><input type="radio" name="${f.k}" value="${h(k)}" ${k === v ? 'checked' : ''}><span>${h(l)}</span></label>`).join('')}</div>`, true);
      case 'checks': return wrap(`<div class="rows">${f.options.map(([k, l]) => `<label><input type="checkbox" name="${f.k}" value="${h(k)}"><span>${h(l)}</span></label>`).join('')}</div>`, true);
      case 'inputs': return f.options.length ? wrap(`<div class="rows">${f.options.map((o) => `<label><input type="checkbox" name="${f.k}" value="${h(o.key)}"><span><strong>${h(o.text)}</strong><small>${h(o.small)}</small></span></label>`).join('')}</div>`, true) : `<p class="box warn">${h(f.empty)}</p>`;
      case 'place': return wrap(`<select id="v-${f.k}">${placeOptions(f)}</select><details><summary>A farm that is not in the list</summary><div class="line"><input id="farmname" aria-label="Exact name of the farm" placeholder="Exact name of the farm" maxlength="120"><button type="button" class="btn two" data-farm>Find</button></div><p class="soft" id="farmmsg" role="status"></p></details>`);
      case 'docs': return wrap(`<div id="docs">${docRow()}</div><button type="button" class="btn two small" data-doc>Add another document</button>`, true);
      default: return wrap(animalRows(f), true);
    }
  };
  paint(`${head(form.title, '', '', HOME)}<div class="form"><form novalidate>${fields.map(draw1).join('')}
  <details class="when"><summary>It happened earlier</summary><div class="f"><label for="when">Date and time</label><input id="when" type="datetime-local"></div></details>
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Sign and save</button>${form.other ? `<a class="btn two" href="#do-${form.other[0]}/${h(encodeURIComponent(id))}">${h(form.other[1])}</a>` : ''}</div></form>
  <aside><h2>What you are signing</h2>${facts([['Business', x.orgName], ['Your job', ROLES[x.role] ?? x.role], ['Signed by', service.current()?.username]])}<p class="soft">This device signs the record. Once saved it can be added to, but never changed or removed.</p></aside></div>`);

  const el = page.querySelector('form'), box = (f) => el.querySelector(`[data-k="${f.k}"]`), raw = (f) => {
    const picked = () => [...el.querySelectorAll(`input[name="${f.k}"]:checked`)].map((i) => i.value);
    if (f.kind === 'docs') return [...el.querySelectorAll('.docrow')].map((r) => ({ name: r.children[0].value.trim(), file: r.children[1].files[0] })).filter((r) => r.name || r.file);
    if (f.kind === 'choice' || f.kind === 'animal') return picked()[0] ?? ''; if (['animals', 'checks', 'inputs'].includes(f.kind)) return picked(); return $('v-' + f.k)?.value.trim() ?? '';
  };
  const asks = fields.filter((f) => f.k), values = () => Object.fromEntries(asks.map((f) => [f.k, raw(f)]));
  const refresh = () => { const v = values(); for (const f of asks) if (f.when && box(f)) box(f).hidden = !f.when(v); }; el.addEventListener('change', refresh); el.addEventListener('input', refresh); refresh();
  el.addEventListener('input', (e) => { if (e.target.className !== 'filter') return; const q = e.target.value.trim().toLowerCase(); for (const r of e.target.nextElementSibling.children) r.hidden = !r.dataset.find.includes(q); });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button'), s = b?.dataset ?? {}, f = asks.find((z) => z.k === s.scanfor);
    if (f) scan((code) => { if (f.kind === 'code') { $('v-' + f.k).value = show(code); return; } const i = el.querySelector(`input[name="${f.k}"][value="${code}"]`); if (i) { i.checked = true; i.closest('label').hidden = false; i.focus(); refresh(); } else el.querySelector('.err').textContent = `${show(code)} is not in your list.`; });
    if ('doc' in s) { $('docs').insertAdjacentHTML('beforeend', docRow()); $('docs').lastElementChild.firstElementChild.focus(); }
    if ('farm' in s) { const p = fields.find((z) => z.kind === 'place'); try { directory = await service.get('/v1/directory?name=' + encodeURIComponent($('farmname').value)); const hit = directory.find((o) => o.name.toLowerCase() === $('farmname').value.trim().toLowerCase()); $('v-' + p.k).innerHTML = placeOptions(p); const at = hit?.places.find((z) => p.kinds.includes(z.kind)); if (at) $('v-' + p.k).value = `${hit.id}|${at.id}`; $('farmmsg').textContent = at ? `${hit.name} is chosen.` : 'No business has exactly that name.'; } catch (z) { $('farmmsg').textContent = z.message; } }
  });

  onSubmit(async () => {
    const v = values(), out = {};
    for (const f of asks) {
      if (f.when && !f.when(v)) continue; const target = $('v-' + f.k) ?? el.querySelector(`[data-k="${f.k}"] input`); let a = v[f.k];
      if (!box(f)) throw new Problem('Something is missing before this can be saved. Read the message above.');
      if (!a.length) { if (f.optional) { if (f.kind === 'number') continue; out[f.k] = f.kind === 'text' || f.kind === 'code' ? undefined : a; if (out[f.k] === '') delete out[f.k]; continue; } if ($('v-' + f.k)?.validity.badInput) throw new Problem(`${f.label}: type a number`, target); throw new Problem(`Fill in “${f.label.replace(/\?$/, '')}”`, target); }
      if (f.kind === 'number') { a = Number(a); if (f.step === 1 && !Number.isInteger(a)) throw new Problem(`${f.label}: use a whole number`, target); if (a < (f.min ?? -Infinity)) throw new Problem(`${f.label}: at least ${f.min}`, target); if (a > (f.max ?? Infinity)) throw new Problem(`${f.label}: at most ${f.max}`, target); }
      if (f.kind === 'code') { a = codeIn(a); if (!a) throw new Problem('That tag code has a typing mistake', target); }
      if (f.kind === 'checks' && a.length < f.options.length) throw new Problem(`Every step must be seen and ticked: ${f.label.toLowerCase()}`, target);
      if (f.kind === 'date') { const d = today(); if (f.past && a > d) throw new Problem(`${f.label}: this cannot be in the future`, target); if (f.future && a < d) throw new Problem(`${f.label}: this date has passed`, target); }
      if (f.kind === 'place') { const [to_org, to_location] = a.split('|'); a = { to_org, to_location }; } if (f.kind === 'inputs') a = a.map((k) => f.options.find((o) => o.key === k).input);
      if (f.kind === 'docs') { if (a.some((r) => !r.name || !r.file)) throw new Problem('Give each document a name and choose its file', target); a = await Promise.all(a.map(async (r) => ({ name: r.name, sha256: hex(await crypto.subtle.digest('SHA-256', await r.file.arrayBuffer())) }))); }
      out[f.k] = a;
    }
    const earlier = $('when').value, at = earlier ? new Date(earlier) : new Date(Date.now() + clockOffset()); if (at - Date.now() - clockOffset() > 6e4) throw new Problem('The date and time cannot be in the future', $('when'));
    const d = JSON.parse(JSON.stringify(form.d(out, x)));
    const r = await service.record({ type, title: form.title, d, at: at.toISOString(), org: x.org, role: x.role });
    if (r.outcome === 'rejected') throw new Problem(r.reason);
    await saved(form, type, d, r);
  });
}
async function saved(form, type, d, r) {
  const code = form.code && d[form.code === 'tag' ? 'code' : form.code], made = code ? null : form.made?.(d), good = r.outcome === 'accepted', subject = code || codeIn(d.code ?? '') || codeIn(d.batch ?? '');
  const text = { accepted: 'The record is signed and saved.', accepted_with_warning: `The record is saved. ${(r.warnings ?? []).join('. ')}`, held: `An administrator must decide first. ${r.reason}`, waiting: 'There is no connection. The record is signed and kept on this device, and will be sent when you are back online.' }[r.outcome];
  history.replaceState(null, '', location.pathname + '#saved'); dispatchEvent(new Event('settled'));
  const label = code && r.outcome !== 'held';
  paint(`<div class="narrow"><section class="result ${good ? 'verified' : 'partly_verified'}" role="status"><h1>${{ held: 'Waiting for a decision', waiting: 'Not sent yet' }[r.outcome] ?? 'Saved'}</h1><p class="what">${h(form.title)}</p></section><p>${h(text)}</p>
  ${made ? `<div class="label labelbox"><strong>${h(made[0])}</strong><div class="no">${h(made[1])}</div></div><p>${h(made[2])}</p>` : ''}${label ? await labelFor(code) : ''}
  <div class="acts noprint"><a class="btn" href="#work">Back to the work queue</a>${label ? '<button class="btn two" data-print>Print the label</button>' : ''}${subject && ['accepted', 'accepted_with_warning'].includes(r.outcome) ? `<a class="btn two" href="#code-${h(subject)}">Open ${h(show(subject))}</a>` : ''}${form.group && !form.find ? `<a class="btn two" href="#do-${h(type)}">Record another</a>` : ''}</div></div>`);
  scrollTo(0, 0); page.focus({ preventScroll: true });
}
export async function square(text) { if (!window.qrcode) await load('../lib/qrcode.js'); const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ scalable: true, margin: 4 }); }
export const address = (code) => `${new URL('../', location.href).href}#v-${code}`;
export async function labelFor(code, words = 'Anyone can scan this to see the public record.') {
  let picture = ''; try { picture = await square(address(code)); } catch { /* the code alone is still useful */ }
  return `<div class="label labelbox"><span class="stamp">Sample label</span>${picture}<div class="no">${h(show(code))}</div>${words ? `<p>${h(words)}</p>` : ''}</div>`;
}
