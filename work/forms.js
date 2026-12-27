// Every kind of record: what the screen asks for, and how the answers become the record that is signed.
import { newCode } from './codes.js';

const ref = (p) => `${p}-${newCode()}`;
const day = (v, end) => v ? `${v}T${end ? '23:59:59' : '00:00:00'}Z` : undefined;
const some = (v) => v === '' || v === undefined ? undefined : v;
const animal = { k: 'code', kind: 'animal', label: 'Animal' }, animals = { k: 'animals', kind: 'animals', label: 'Animals' };
const why = (label = 'Reason') => ({ k: 'why', kind: 'text', label });
const receiver = (label, kinds, self) => ({ k: 'to', kind: 'place', label, kinds, self });
const yes = (k, label, a, b) => ({ k, kind: 'choice', label, options: [['yes', a], ['no', b]] });
const LIVE = ['farm', 'market', 'slaughterhouse', 'port', 'other'], MEAT = ['store', 'processor', 'market', 'port', 'other'];

/*  title: the button. group: where it sits. item: which waiting item it answers (find it, then name it).
    fields(x): x has the waiting item, the organisation's places, species and stock. d(v, x): the record's details. */
export const FORMS = {
  register: { title: 'Register an animal', group: 'Animals', code: 'tag', fields: (x) => [
    { k: 'species', kind: 'select', label: 'Kind of animal', options: x.species.map((s) => [s.id, s.label]) },
    { k: 'group', kind: 'choice', label: 'What are you registering?', options: [['one', 'One animal'], ['group', 'A flock or herd']], value: 'one' },
    { k: 'head', kind: 'number', label: 'How many animals', min: 2, step: 1, when: (v) => v.group === 'group' },
    { k: 'sex', kind: 'choice', label: 'Sex', options: [['Female', 'Female'], ['Male', 'Male']], when: (v) => v.group === 'one' },
    { k: 'breed', kind: 'text', label: 'Breed', optional: true },
    { k: 'born', kind: 'date', label: 'Born on', past: true, optional: true },
    { k: 'exact', kind: 'choice', label: 'Is that date certain?', options: [['yes', 'Yes'], ['no', 'It is an estimate']], value: 'no', when: (v) => v.born },
    { k: 'visual', kind: 'text', label: 'Number on the ear tag', optional: true },
    { k: 'tag', kind: 'code', label: 'Code on a blank printed tag', hint: 'Leave this empty to get a new code.', optional: true },
    { k: 'location', kind: 'select', label: 'Where it is', options: x.places.filter((p) => ['farm', 'market', 'other'].includes(p.kind)).map((p) => [p.id, p.name]) }],
    d: (v) => ({ code: v.tag || newCode(), species: v.species, location: v.location, breed: some(v.breed), born: day(v.born), born_estimated: v.born ? v.exact !== 'yes' : undefined, visual: some(v.visual), ...(v.group === 'group' ? { group: true, head: v.head } : { sex: v.sex }) }) },
  identify: { title: 'Add an official number', group: 'Animals', fields: () => [animal, { k: 'issuer', kind: 'text', label: 'Who issued it' }, { k: 'type', kind: 'text', label: 'Kind of number', hint: 'For example ear tag or chip' }, { k: 'value', kind: 'text', label: 'The number' }], d: (v) => v },
  weigh: { title: 'Weigh', group: 'Animals', fields: () => [animal, { k: 'kg', kind: 'number', label: 'Weight in kg', min: 0.1 }], d: (v) => v },
  feed: { title: 'Record feed', group: 'Animals', fields: () => [animals, { k: 'feed', kind: 'text', label: 'What they were fed' }], d: (v) => v },
  split: { title: 'Split a flock or herd', group: 'Animals', code: 'new_code', fields: () => [{ ...animal, groups: true, label: 'Flock or herd' }, { k: 'head', kind: 'number', label: 'How many go into the new group', min: 1, step: 1 }], d: (v) => ({ ...v, new_code: newCode() }) },
  retag: { title: 'Replace a lost tag', group: 'Animals', code: 'new_code', fields: () => [animal, why('What happened to the old tag')], d: (v) => ({ ...v, new_code: newCode() }) },
  died: { title: 'Record a death', group: 'Animals', fields: () => [animal, { k: 'head', kind: 'number', label: 'How many died', min: 1, step: 1, value: 1 }, why('Cause')], d: (v) => v },
  missing: { title: 'Report missing or stolen', group: 'Animals', fields: () => [animal, { kind: 'note', text: 'Anyone who scans the tag will see a warning at once.' }], d: (v) => ({ code: v.code }) },
  found: { title: 'Mark as found', group: 'Animals', fields: () => [{ ...animal, lost: true }], d: (v) => ({ code: v.code }) },

  vaccinate: { title: 'Vaccinate', group: 'Health', fields: () => [animals, { k: 'product', kind: 'text', label: 'Vaccine' }, { k: 'lot', kind: 'text', label: 'Batch number on the bottle' }, { k: 'dose', kind: 'text', label: 'Dose' }, { k: 'expires', kind: 'date', label: 'Vaccine expires on', optional: true }], d: (v) => ({ ...v, expires: day(v.expires, true) }) },
  treat: { title: 'Give medicine', group: 'Health', fields: (x) => [animals, { k: 'medicine', kind: 'text', label: 'Medicine' }, { k: 'dose', kind: 'text', label: 'Dose' }, { k: 'days', kind: 'number', label: 'Waiting period before slaughter, in days', hint: 'Copy it from the medicine label.', min: 0, max: 3650, step: 1 },
    ...(x.role === 'vet' ? [] : [{ kind: 'note', text: 'A vet must approve this. Until then the animals cannot be slaughtered.' }])], d: (v) => ({ ref: ref('M'), ...v }) },
  approve: { title: 'Approve a treatment', find: (w, id) => w.treatments.find((t) => t.ref === id), fields: (x) => [{ kind: 'facts', facts: [['Medicine', x.item.medicine], ['Dose', x.item.dose], ['Given', x.day(x.item.at)], ['Animals', x.item.animals.map(x.show).join(', ')]] },
    { k: 'days', kind: 'number', label: 'Waiting period before slaughter, in days', min: 0, max: 3650, step: 1, value: Math.round((new Date(x.item.clear_at) - new Date(x.item.at)) / 864e5) }], d: (v, x) => ({ ref: x.item.ref, days: v.days }) },
  lab: { title: 'Record a lab result', group: 'Health', fields: () => [animal, { k: 'test', kind: 'text', label: 'Test' }, { k: 'sample', kind: 'text', label: 'Sample number' }, { k: 'result', kind: 'text', label: 'Result' }], d: (v) => v },

  offer: { title: 'Hand over or sell', group: 'Moving', fields: () => [animals, receiver('Who receives them', LIVE), yes('own', 'Do they become the owner?', 'Yes, sold or given', 'No, only looking after them'), { kind: 'note', text: 'Nothing changes until they accept.' }], d: (v) => ({ ref: ref('H'), animals: v.animals, ...v.to, ownership: v.own === 'yes' }) },
  depart: { title: 'Send by road', group: 'Moving', fields: () => [animals, receiver('Where they are going', LIVE, true), { k: 'vehicle', kind: 'text', label: 'Vehicle' }, { k: 'permit', kind: 'text', label: 'Movement permit number', optional: true }], d: (v, x) => ({ trip: ref('T'), animals: v.animals, ...v.to, vehicle: v.vehicle, permit: some(v.permit), count: x.heads(v.animals) }) },
  accept: { title: 'Accept a handover', find: (w, id) => w.handovers.find((t) => t.ref === id), other: ['dispute', 'Something is wrong'], fields: (x) => [{ kind: 'facts', facts: handover(x) }, { kind: 'note', text: 'Check the tags before you accept.' }], d: (v, x) => ({ ref: x.item.ref }) },
  dispute: { title: 'Refuse a handover', find: (w, id) => w.handovers.find((t) => t.ref === id), fields: (x) => [{ kind: 'facts', facts: handover(x) }, why('What is wrong')], d: (v, x) => ({ ref: x.item.ref, why: v.why }) },
  arrive: { title: 'Count animals in', find: (w, id) => w.trips.find((t) => t.trip === id), fields: (x) => [{ kind: 'facts', facts: [['From', x.item.from], ['Vehicle', x.item.vehicle], ['Tags', x.item.animals.map((a) => x.show(a.code)).join(', ')]] }, { k: 'count', kind: 'number', label: 'How many did you count?', hint: 'Count them yourself before you look at the papers.', min: 0, step: 1 }], d: (v, x) => ({ trip: x.item.trip, count: v.count }) },

  ante: { title: 'Check before slaughter', find: (w, id) => w.at_slaughterhouse.find((a) => a.code === id), fields: (x) => [{ kind: 'facts', facts: live(x) }, yes('fit', 'Is it alive, healthy and fit?', 'Fit for slaughter', 'Not fit')], d: (v, x) => ({ code: x.item.code, fit: v.fit === 'yes' }) },
  override: { title: 'Override the medicine hold', find: (w, id) => w.at_slaughterhouse.find((a) => a.code === id), fields: (x) => [{ kind: 'facts', facts: live(x) }, { kind: 'note', text: 'Shoppers will see that an inspector overrode the waiting period.' }, why()], d: (v, x) => ({ code: x.item.code, why: v.why }) },
  slaughter: { title: 'Record slaughter', find: (w, id) => w.at_slaughterhouse.find((a) => a.code === id), fields: (x) => [{ kind: 'facts', facts: live(x) },
    ...(x.item.group ? [{ k: 'head', kind: 'number', label: 'How many were slaughtered', min: 1, max: x.item.head, step: 1, value: x.item.head }] : []),
    { k: 'kg', kind: 'number', label: x.item.group ? 'Total carcass weight in kg' : 'Carcass weight in kg', min: 0.1 },
    ...(x.item.halal_possible ? [yes('halal', 'Is this a halal slaughter?', 'Yes', 'No'),
      { k: 'man', kind: 'text', label: 'Slaughterer’s name or number', when: (v) => v.halal === 'yes' },
      { k: 'steps', kind: 'checks', label: 'Tick each step you saw', options: [['alive', 'The animal was alive and healthy'], ['name', 'The name of Allah was said'], ['cut', 'The cut was correct'], ['bleed', 'The blood drained fully']], when: (v) => v.halal === 'yes' }] : [{ kind: 'note', text: 'This kind of animal can never be recorded as halal.' }]),
    { k: 'stun', kind: 'select', label: 'Stunning', options: [['None', 'None'], ['Before the cut', 'Before the cut'], ['After the cut', 'After the cut']], value: 'None' }],
    d: (v, x) => ({ code: x.item.code, carcass: ref('C'), kg: v.kg, head: v.head, halal: v.halal === 'yes', stun: v.stun, ...(v.halal === 'yes' && { man: v.man, steps: v.steps }) }), made: (d) => ['Carcass number', d.carcass, 'Write it on the carcass before the ear tag comes off.'] },
  inspect: { title: 'Inspect the meat', find: (w, id) => w.carcasses.find((c) => c.carcass === id), fields: (x) => [{ kind: 'facts', facts: [['Carcass', x.item.carcass], ['Kind', x.name(x.item.species)], ['Weight', x.item.kg + ' kg'], ['Slaughterhouse', x.item.at]] }, yes('pass', 'Result', 'Passed', 'Failed')], d: (v, x) => ({ carcass: x.item.carcass, at_org: x.item.org, pass: v.pass === 'yes' }) },

  batch: { title: 'Pack a meat batch', group: 'Meat', code: 'code', fields: (x) => [
    { k: 'inputs', kind: 'inputs', label: 'What goes in', options: [...x.work.carcasses.filter((c) => c.passed && c.org === x.org).map((c) => ({ key: 'c:' + c.carcass, text: c.carcass, small: `${x.name(c.species)}, ${c.kg} kg${c.halal ? ', halal' : ''}`, kg: c.kg, input: { carcass: c.carcass, org: c.org } })), ...x.work.stock.filter((b) => b.org === x.org && !b.recalled && b.kg_left > 0).map((b) => ({ key: 'b:' + b.batch, text: x.show(b.batch), small: `${b.product}, ${b.kg_left} kg left`, kg: b.kg_left, input: { batch: b.batch, kg: b.kg_left } }))], empty: 'No inspected carcass is ready yet.' },
    { k: 'product', kind: 'text', label: 'Product name' }, { k: 'kg', kind: 'number', label: 'Weight packed in kg', min: 0.1 }, yes('apart', 'Kept apart from non-halal meat?', 'Yes', 'No'),
    { k: 'location', kind: 'select', label: 'Where', options: x.places.filter((p) => ['slaughterhouse', 'processor'].includes(p.kind)).map((p) => [p.id, p.name]) }], d: (v) => ({ code: newCode(), location: v.location, product: v.product, kg: v.kg, apart: v.apart === 'yes', inputs: v.inputs }) },
  ship: { title: 'Send meat', group: 'Meat', fields: (x) => [stock(x), receiver('Who receives it', MEAT), { k: 'kg', kind: 'number', label: 'Weight in kg', min: 0.1 }, { k: 'limit', kind: 'number', label: 'Warmest allowed, in °C', value: 4 }, { k: 'vehicle', kind: 'text', label: 'Vehicle' }, yes('apart', 'Kept apart from non-halal meat?', 'Yes', 'No')], d: (v) => ({ ship: ref('D'), batch: v.batch, kg: v.kg, ...v.to, limit: v.limit, vehicle: v.vehicle, apart: v.apart === 'yes' }) },
  recall: { title: 'Recall a batch', group: 'Meat', fields: (x) => [{ ...stock(x, true), label: 'Batch' }, why(), { kind: 'note', text: 'Every shopper who scans a pack from this batch will see “Do not eat it”. This cannot be undone.' }], d: (v) => v },
  receive: { title: 'Receive a delivery', find: (w, id) => w.deliveries.find((s) => s.ship === id), fields: (x) => [{ kind: 'facts', facts: [['Product', x.item.product], ['Weight', x.item.kg + ' kg'], ['From', x.item.from], ['Warmest allowed', x.item.limit + ' °C']] }, { k: 'temp', kind: 'number', label: 'Temperature on arrival, in °C' }, yes('ok', 'Is it clean and undamaged?', 'Yes', 'No')], d: (v, x) => ({ ship: x.item.ship, temp: v.temp, ok: v.ok === 'yes' }) },
  shelf: { title: 'Put packs on the shelf', group: 'Meat', code: 'code', fields: (x) => [{ k: 'batch', kind: 'select', label: 'Batch', options: [...new Map(x.work.deliveries.filter((s) => s.accepted && !s.recalled && s.org === x.org).map((s) => [s.batch, `${s.product}, ${x.show(s.batch)}`]))], empty: 'No accepted delivery yet.' }, { k: 'packs', kind: 'number', label: 'How many packs', min: 1, step: 1 }, { k: 'useby', kind: 'date', label: 'Use by', future: true }, yes('apart', 'Kept apart from non-halal meat?', 'Yes', 'No')], d: (v) => ({ code: newCode(), batch: v.batch, packs: v.packs, useby: day(v.useby, true), apart: v.apart === 'yes' }) },

  halal: { title: 'Certify a batch', find: (w, id) => w.to_certify.find((b) => b.batch === id), fields: (x) => [{ kind: 'facts', facts: [['Product', x.item.product], ['Weight', x.item.kg + ' kg'], ['Made by', x.item.from], ['Batch', x.show(x.item.batch)]] }, { kind: 'trail', batch: x.item.batch }, { k: 'no', kind: 'text', label: 'Certificate number' }, { k: 'until', kind: 'date', label: 'Valid until', future: true }], d: (v, x) => ({ batch: x.item.batch, no: v.no, until: day(v.until, true) }) },
  halalstop: { title: 'Suspend a certificate', group: 'Halal', fields: (x) => [{ k: 'no', kind: 'select', label: 'Certificate', options: x.work.certificates.map((c) => [c.no, `${c.no}, ${c.product}`]), empty: 'You have no live certificate.' }, why(), { kind: 'note', text: 'Shoppers see the change at once.' }], d: (v) => v },
  export: { title: 'Record export documents', group: 'Export', fields: (x) => [{ k: 'batch', kind: 'select', label: 'Meat batch', options: (x.ready ?? []).map((b) => [b.code, `${b.product}, ${x.show(b.code)}, ${b.kg_left} kg left`]), empty: 'No batch is open to you yet. The business that holds the meat must give you access first.' },
    { k: 'to_country', kind: 'select', label: 'Destination', options: x.countries ?? [] }, { k: 'docs', kind: 'docs', label: 'Documents' },
    { kind: 'note', text: 'The files stay with you. Only the name and the fingerprint of each file are recorded, so that a changed copy can be recognised. A new record replaces the list that is shown for this batch, and the earlier one stays in its history.' }], d: (v) => v },
  correct: { title: 'Correct a detail', fields: () => [{ k: 'field', kind: 'select', label: 'What is wrong', options: [['breed', 'Breed'], ['sex', 'Sex'], ['visual', 'Number on the ear tag'], ['born', 'Birth date']] },
    { k: 'text', kind: 'text', label: 'Correct value', when: (v) => v.field === 'breed' || v.field === 'visual' }, { k: 'sex', kind: 'choice', label: 'Correct value', options: [['Female', 'Female'], ['Male', 'Male']], when: (v) => v.field === 'sex' }, { k: 'born', kind: 'date', label: 'Correct value', past: true, when: (v) => v.field === 'born' },
    why('Why it was wrong'), { kind: 'note', text: 'The first record stays in the history.' }], d: (v, x) => ({ event: x.id, field: v.field, value: v.text ?? v.sex ?? day(v.born), why: v.why }) },
};
const handover = (x) => [['From', x.item.from], ['To', x.item.place], ['Kind', x.item.ownership ? 'You become the owner' : 'You only look after them'], ['Animals', x.item.animals.map((a) => `${x.show(a.code)} ${x.name(a.species)}${a.group ? ` (${a.head})` : ''}`).join(', ')]];
const live = (x) => [['Animal', `${x.name(x.item.species)}${x.item.group ? `, ${x.item.head} head` : ''}`], ['Code', x.show(x.item.code)], ['Slaughterhouse', x.item.at], ['Medicine', x.item.medicine_hold ? 'Waiting period not over' : 'No hold']];
const stock = (x, made) => ({ k: 'batch', kind: 'select', label: 'Batch', options: x.work.stock.filter((b) => !b.recalled && (made ? b.made_by === x.org : b.org === x.org && b.kg_left > 0)).map((b) => [b.batch, `${b.product}, ${x.show(b.batch)}, ${b.kg_left} kg left`]), empty: 'No batch yet.' });

/** What is waiting for this role: [form, id, headline, detail]. */
export function waiting(w, x) {
  const out = [], may = (t) => x.rights.includes(t), plural = (n, a, b) => `${n} ${n === 1 ? a : b}`, heads = (l) => l.reduce((n, a) => n + a.head, 0);
  if (may('accept')) for (const o of w.handovers) if (o.org === x.org) out.push(['accept', o.ref, `${plural(heads(o.animals), 'animal', 'animals')} offered to you`, `From ${o.from}`]);
  if (may('arrive')) for (const t of w.trips) if (t.org === x.org) out.push(['arrive', t.trip, 'Animals are on their way to you', `From ${t.from}, vehicle ${t.vehicle}`]);
  if (may('approve')) for (const t of w.treatments) if (!t.mine) out.push(['approve', t.ref, `Approve ${t.medicine}`, `${plural(t.animals.length, 'animal', 'animals')}, given ${x.day(t.at)}`]);
  for (const a of w.at_slaughterhouse) {
    const line = `${x.show(a.code)}, ${a.at}`; if (a.missing) continue;
    if (may('ante') && a.fit === null) out.push(['ante', a.code, `Check a ${x.name(a.species).toLowerCase()} before slaughter`, line]);
    if (may('slaughter') && a.fit && !a.medicine_hold && a.org === x.org) out.push(['slaughter', a.code, `${x.name(a.species)} ready for slaughter`, line]);
    if (may('override') && a.medicine_hold) out.push(['override', a.code, `${x.name(a.species)} held for medicine`, line]);
  }
  if (may('inspect')) for (const c of w.carcasses) if (c.passed === null) out.push(['inspect', c.carcass, `Inspect ${x.name(c.species).toLowerCase()} carcass`, `${c.carcass}, ${c.kg} kg`]);
  if (may('batch')) { const n = w.carcasses.filter((c) => c.passed && c.org === x.org).length; if (n) out.push(['batch', '', `${plural(n, 'carcass', 'carcasses')} ready to pack`, 'Passed meat inspection']); }
  if (may('halal')) for (const b of w.to_certify) out.push(['halal', b.batch, `Certify ${b.product}`, `${b.kg} kg from ${b.from}`]);
  if (may('receive')) for (const s of w.deliveries) if (s.accepted === null && s.org === x.org) out.push(['receive', s.ship, `${s.product} is on its way`, `${s.kg} kg from ${s.from}`]);
  if (may('shelf')) for (const s of w.deliveries) if (s.accepted && !s.shelved && !s.recalled && s.org === x.org) out.push(['shelf', s.batch, `${s.product} is ready for the shelf`, `${s.kg} kg received`]);
  return out;
}
export const ROLES = { farm: 'Farm manager', officer: 'Livestock officer', vet: 'Vet', market: 'Market agent', driver: 'Driver', slaughterhouse: 'Slaughterhouse operator', processor: 'Meat processing', inspector: 'Meat inspector', halal: 'Halal certifier', export: 'Export officer', store: 'Shop manager', admin: 'Administrator' };
export const KINDS = { farm: 'Farm', vet: 'Vets', slaughterhouse: 'Slaughterhouse', processor: 'Meat processor', inspector: 'Meat inspectors', certifier: 'Halal certifier', store: 'Shop', market: 'Market', exporter: 'Exporter', transport: 'Transport' };
export const PAST = { register: 'Registered', identify: 'Official number added', weigh: 'Weighed', feed: 'Fed', split: 'Group split', retag: 'Tag replaced', died: 'Death recorded', missing: 'Reported missing', found: 'Found again', vaccinate: 'Vaccinated', treat: 'Medicine given', approve: 'Treatment approved', lab: 'Lab result', offer: 'Offered to another business', depart: 'Left by road', accept: 'Handed over', dispute: 'Handover refused', arrive: 'Arrived and counted', ante: 'Checked before slaughter', override: 'Medicine hold overridden', slaughter: 'Slaughter recorded', inspect: 'Meat inspected', batch: 'Packed into a batch', correct: 'Detail corrected', halal: 'Halal certificate', halalstop: 'Certificate suspended', ship: 'Meat sent', receive: 'Meat received', shelf: 'On the shelf', recall: 'Recalled', export: 'Export papers', attach: 'Photo or document added' };
