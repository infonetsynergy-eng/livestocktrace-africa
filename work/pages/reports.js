// Business reports: choose one, read it, print it or download it as a spreadsheet file.
import { show } from '../codes.js';
import * as service from '../service.js';
import { who } from '../session.js';
import { $, clicks, csv, go, h, none, page, paint as draw, save } from '../ui.js';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const date = (d, time) => d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(time && { hour: '2-digit', minute: '2-digit' }), timeZone: tz }) : '';
const plainDay = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const num = (n) => n === null || n === undefined ? '' : Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const count = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;

/* ---------- the five reports ----------
   cols: heading, value, and how it looks. A date is written out on the page and as year-month-day in the file. */
const DAY = 'day', NUM = 'n', CODE = 'c';
const PLACE = { farm: 'Here', transit: 'On the road', slaughtered: 'Slaughtered', dead: 'Died', missing: 'Reported missing', left: 'Left' };
const CERT = { none: 'No certificate yet', valid: 'Valid', stopped: 'Stopped', expired: 'Expired' };
const TRIP = { on_the_road: 'On the road', arrived: 'Arrived', count_differs: 'Count differs', refused: 'Refused', offered: 'Waiting for an answer', accepted: 'Accepted', disputed: 'Refused' };
const KIND = { animals: 'Animals by road', handover: 'Handover', meat: 'Meat' };
const PART = { made: 'Packed here', certified: 'Certified here', received: 'Received' };
const steps = (r) => { const bad = r.steps.filter((s) => s.ok === false), wait = r.steps.filter((s) => s.ok === null), l = (x) => x.map((s) => s.check.toLowerCase()).join(', '); return [bad.length && `Broken: ${l(bad)}`, wait.length && `Not recorded yet: ${l(wait)}`].filter(Boolean).join('. ') || `All ${r.steps.length} steps recorded`; };

const REPORTS = {
  animals: { title: 'Animals', empty: 'No animal was here in this period.',
    sums: (t) => [['Here today', t.now.reduce((n, s) => n + s.here, 0)], ['On the road today', t.now.reduce((n, s) => n + s.on_the_road, 0)], ['Registered in the period', t.registered], ['Died in the period', t.died], ['Reported missing', t.now.reduce((n, s) => n + s.missing, 0), true]],
    extra: (t) => t.now.length > 1 ? table('Held today', [['Kind', (r) => r.species], ['Here', (r) => r.here, NUM], ['On the road', (r) => r.on_the_road, NUM]], t.now, 'small') : '',
    list: 'Every animal that was here in the period', cols: [['Code', (r) => r.code && show(r.code), CODE], ['Kind', (r) => r.species], ['Breed', (r) => r.breed], ['Sex', (r) => r.group ? 'Flock or herd' : r.sex], ['Animals', (r) => r.head, NUM], ['Came', (r) => r.came, DAY], ['Left or ended', (r) => r.left_at, DAY], ['Today', (r) => PLACE[r.status], (r) => r.status === 'missing' ? 'look' : '']] },
  vaccinations: { title: 'Vaccinations', empty: 'No vaccination was recorded in this period.', sums: (t) => [['Vaccination records', t.visits], ['Animals or flocks vaccinated', t.animals]],
    list: 'Every vaccination in the period', cols: [['Date', (r) => r.at, DAY], ['Vaccine', (r) => r.product], ['Number on the bottle', (r) => r.lot], ['Dose', (r) => r.dose], ['Vaccine expires', (r) => r.expires, DAY], ['Animals or flocks', (r) => r.animals, NUM], ['Codes', (r) => r.codes.map(show).join(', ')], ['Given by', (r) => r.given_by], ['By a vet', (r) => r.by_vet ? 'Yes' : 'No']] },
  slaughter: { title: 'Slaughter', empty: 'No slaughter was recorded in this period.', sums: (t) => [['Animals slaughtered', t.head], ['Carcass weight in kg', t.kg], ['Halal slaughter', t.halal], ['Waiting for inspection', t.waiting], ['Failed inspection', t.failed, true]],
    extra: (t) => t.species.length > 1 ? table('By kind of animal', [['Kind', (r) => r.species], ['Animals', (r) => r.head, NUM], ['Weight in kg', (r) => r.kg, NUM]], t.species, 'small') : '',
    list: 'Every carcass in the period', cols: [['Date', (r) => r.at, DAY], ['Carcass', (r) => r.carcass], ['Animal code', (r) => r.code && show(r.code), CODE], ['Kind', (r) => r.species], ['Animals', (r) => r.head, NUM], ['Weight in kg', (r) => r.kg, NUM], ['Halal slaughter', (r) => r.halal ? 'Yes' : 'No'], ['Slaughterer', (r) => r.slaughterer], ['Meat inspection', (r) => r.passed === null ? 'Waiting' : r.passed ? 'Passed' : 'Failed', (r) => r.passed === false ? 'look' : r.passed === null ? 'wait' : ''], ['Slaughterhouse', (r) => r.slaughterhouse]] },
  halal: { title: 'Halal checks', empty: 'No halal meat batch in this period.', sums: (t) => [['Halal batches', t.batches], ['With a valid certificate', t.valid], ['Need attention', t.attention, true]],
    extra: (t) => t.no_claim ? `<p>${count(t.no_claim, 'other batch has', 'other batches have')} no halal claim and ${t.no_claim === 1 ? 'is' : 'are'} not listed.</p>` : '',
    list: 'Every halal batch in the period, as it stands today', cols: [['Date', (r) => r.at, DAY], ['Batch', (r) => show(r.batch), CODE], ['Product', (r) => r.product], ['Weight in kg', (r) => r.kg, NUM], ['Your part', (r) => PART[r.part]], ['Certifier', (r) => r.certifier], ['Certificate', (r) => r.certificate], ['Valid until', (r) => r.valid_until, DAY], ['Certificate today', (r) => CERT[r.state] + (r.stopped_why ? `: ${r.stopped_why}` : ''), (r) => ['stopped', 'expired'].includes(r.state) ? 'look' : r.state === 'none' ? 'wait' : ''],
      ['Halal steps', steps, (r) => r.steps.some((s) => s.ok === false) ? 'look' : ''], ['Recall', (r) => r.recalled_why && `Recalled: ${r.recalled_why}`, () => 'look']] },
  deliveries: { title: 'Deliveries', empty: 'Nothing was sent or received in this period.', sums: (t) => [['Sent', t.sent], ['Received', t.received], ['Meat sent in kg', t.kg_out], ['Meat received in kg', t.kg_in], ['Not finished', t.open], ['With a problem', t.problems, true]],
    list: 'Everything sent or received in the period', cols: [['Date sent', (r) => r.at, DAY], ['Direction', (r) => r.out ? 'Sent' : 'Received'], ['What', (r) => KIND[r.kind]], ['Goods', (r) => r.goods], ['To or from', (r) => r.party], ['Animals sent', (r) => r.sent, NUM], ['Animals counted in', (r) => r.arrived, NUM], ['Weight in kg', (r) => r.kg, NUM], ['Arrived at °C', (r) => r.temp, NUM], ['Limit °C', (r) => r.limit_c, NUM], ['Vehicle', (r) => r.vehicle], ['Permit', (r) => r.permit], ['Number', (r) => r.ref], ['Result', (r) => TRIP[r.state], (r) => ['count_differs', 'refused', 'disputed'].includes(r.state) ? 'look' : ['on_the_road', 'offered'].includes(r.state) ? 'wait' : '']] },
};
// Only the reports that a kind of business can have records for. Any other kind gets all five.
const FOR = { farm: ['animals', 'vaccinations', 'slaughter', 'deliveries'], market: ['animals', 'vaccinations', 'slaughter', 'deliveries'], vet: ['vaccinations'], slaughterhouse: ['slaughter', 'animals', 'halal', 'deliveries'], inspector: ['slaughter'], processor: ['halal', 'deliveries'], certifier: ['halal'], store: ['deliveries', 'halal'] };

const text = ([, get, look], r) => look === DAY ? date(get(r)) : look === NUM ? num(get(r)) : get(r) ?? '';
const css = ([, , look], r) => typeof look === 'function' ? look(r) : look === NUM ? 'num' : look === CODE || look === DAY ? 'c' : '';
// A column with nothing in it is left out of the page and the print, but stays in the file.
function table(caption, cols, rows, kind = 'list') {
  const used = cols.filter((c) => rows.some((r) => text(c, r) !== ''));
  return `<div class="scroll"><table class="${kind === 'list' ? 'ledger' : kind}"><caption>${h(caption)}</caption><thead><tr>${used.map((c) => `<th scope="col"${c[2] === NUM ? ' class="num"' : ''}>${h(c[0])}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${used.map((c) => `<td data-h="${h(c[0])}" class="p${c === used[0] ? 1 : 3} ${css(c, r)}">${h(text(c, r))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* ---------- the spreadsheet file ---------- */
const stamp = (d) => d ? new Date(d).toLocaleString('sv-SE', { timeZone: tz }).slice(0, 16) : '';
const file = (cols, rows) => csv([cols.map((c) => c[0]), ...rows.map((r) => cols.map((c) => c[2] === DAY ? stamp(c[1](r)) : c[1](r)))]);
const download = (r) => save(`demo-${r.kind}-${r.from}-to-${r.to}.csv`, file(REPORTS[r.kind].cols, r.rows));

/* ---------- the period ---------- */
const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const PERIODS = { month: 'This month', last: 'Last month', quarter: 'Last 90 days', year: 'Last 12 months', own: 'Choose the days' };
function days(p) {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), d = n.getDate();
  return p === 'month' ? [iso(y, m, 1), iso(y, m, d)] : p === 'last' ? [iso(y, m - 1, 1), iso(y, m, 0)] : p === 'year' ? [iso(y - 1, m, d + 1), iso(y, m, d)] : [iso(y, m, d - 89), iso(y, m, d)];
}

/* ---------- the page ---------- */
let period = 'quarter', own = days('quarter'), org = null, person = null;
const businesses = () => [...new Map(who().roles.map((r) => [r.org_id, { id: r.org_id, name: r.organisation, kind: r.kind }])).values()];
function askBox(list, kind) {
  const all = businesses(), option = (v, l, on) => `<option value="${h(v)}" ${on ? 'selected' : ''}>${h(l)}</option>`;
  return `<form class="ask noprint" novalidate><div class="f"><label for="kind">Report</label><select id="kind">${list.map((k) => option(k, REPORTS[k].title, k === kind)).join('')}</select></div>${all.length > 1 ? `<div class="f"><label for="org">Business</label><select id="org">${all.map((o) => option(o.id, o.name, o.id === org)).join('')}</select></div>` : ''}
  <div class="f"><label for="period">Period</label><select id="period">${Object.entries(PERIODS).map(([k, l]) => option(k, l, k === period)).join('')}</select></div>
  ${period === 'own' ? `<div class="f"><label for="from">First day</label><input id="from" type="date" value="${own[0]}"></div><div class="f"><label for="to">Last day</label><input id="to" type="date" value="${own[1]}"></div><button class="btn two">Show</button>` : ''}</form>`;
}
const reportHtml = (r) => {
  const R = REPORTS[r.kind], sums = R.sums(r.totals);
  return `<article class="report"><p class="printonly brand">LivestockTrace Africa</p><div class="head"><div><h1>${h(R.title)} report</h1><p>${h(r.organisation.name)}, ${h(plainDay(r.from))} to ${h(plainDay(r.to))}</p></div>${r.rows.length ? '<div class="acts noprint"><button class="btn small" data-print>Print or save as PDF</button><button class="btn two small" data-file>Download for Excel</button></div>' : ''}</div>
  ${r.cut ? `<p class="box warn">This period has more than ${num(r.rows.length)} lines. Only the first ${num(r.rows.length)} are listed and some totals are too low. Choose a shorter period.</p>` : ''}
  <dl class="sums">${sums.map(([k, v, look]) => `<div${look && v ? ' class="look"' : ''}><dt>${h(k)}</dt><dd>${num(v)}</dd></div>`).join('')}</dl>
  ${R.extra?.(r.totals) ?? ''}${r.rows.length ? table(R.list, R.cols, r.rows) : none(R.empty, 'Choose another period or another report.')}
  <div class="end"><p class="soft"><strong>Demonstration with invented data. Not an official document.</strong> Made on ${h(date(r.made_at, true))}. Days and times are for ${h(r.tz.replace(/_/g, ' '))}.</p>
  <p class="soft">Each line comes from a record that was signed when it was made.${r.sealed_at ? ` Records are sealed against quiet changes; the newest seal was made on ${h(date(r.sealed_at, true))}.` : ''}${r.bitcoin ? ` The newest seal confirmed by Bitcoin is in block ${num(r.bitcoin.block)}.` : ''} The seal shows that a record was not changed later. It cannot show that it was true.</p></div></article>`;
};
export async function reportsPage(live, params, asked, j) {
  if (person !== who().user + j.org_id) { person = who().user + j.org_id; org = j.org_id; }
  const o = businesses().find((x) => x.id === org), list = FOR[o.kind] ?? Object.keys(REPORTS), kind = list.includes(asked) ? asked : list[0], [from, to] = period === 'own' ? own : days(period);
  const r = await service.get(`/v1/reports/${kind}?${new URLSearchParams({ org, from, to, tz })}`); if (!live()) return;
  draw(askBox(list, kind) + reportHtml(r)); const f = page.querySelector('form.ask'), show1 = () => go(`#reports/${$('kind').value}`);
  f.onchange = (e) => { const t = e.target; if (t.id === 'kind') show1(); if (t.id === 'org') { org = t.value; show1(); } if (t.id === 'period') { if (t.value === 'own') own = period === 'own' ? own : days(period); period = t.value; show1(); } };
  f.onsubmit = (e) => { e.preventDefault(); own = [$('from').value, $('to').value]; show1(); };
  clicks((s) => { if ('file' in s) download(r); });
}
