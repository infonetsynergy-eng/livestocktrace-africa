// Turns a record's details into one plain line for a history.
import { FORMS, PAST } from './forms.js';
import { country, day, many, num } from './ui.js';

const yes = (v, a, b) => v === true ? a : v === false ? b : '';
const join = (...l) => l.filter((v) => v !== undefined && v !== null && v !== '' && v !== false).join(', ');
const FIELD = { breed: 'Breed', sex: 'Sex', visual: 'Ear tag', born: 'Birth date' };
const LINES = {
  register: (d) => join(d.breed, d.head > 1 && many(d.head, 'head', 'head'), d.visual && `ear tag ${d.visual}`), identify: (d) => join(d.type, d.value, d.issuer && `issued by ${d.issuer}`), weigh: (d) => `${num(d.kg)} kg`, feed: (d) => d.feed,
  vaccinate: (d) => join(d.product, d.dose, d.lot && `lot ${d.lot}`), treat: (d) => join(d.medicine, d.dose, `${many(d.days, 'day', 'days')} before slaughter`), approve: (d) => d.days === undefined ? '' : `Waiting period ${many(d.days, 'day', 'days')}`, lab: (d) => join(d.test, d.result, d.sample && `sample ${d.sample}`),
  died: (d) => join(d.head > 1 && many(d.head, 'animal', 'animals'), d.why), retag: (d) => d.why, dispute: (d) => d.why, override: (d) => d.why, recall: (d) => d.why, halalstop: (d) => d.why, split: (d) => many(d.head, 'animal', 'animals') + ' moved to a new group',
  offer: (d) => yes(d.ownership, 'Sale or gift', 'For safekeeping'), depart: (d) => join(d.vehicle, d.permit ? `permit ${d.permit}` : 'no permit recorded', d.count > 1 && `${num(d.count)} animals`), arrive: (d) => d.count === undefined ? '' : `${num(d.count)} counted in`,
  ante: (d) => yes(d.fit, 'Fit for slaughter', 'Not fit'), slaughter: (d) => join(d.kg && `${num(d.kg)} kg`, d.halal === true && 'recorded as halal slaughter', d.carcass), inspect: (d) => join(yes(d.pass, 'Passed', 'Failed'), d.carcass),
  batch: (d) => join(d.product, d.kg && `${num(d.kg)} kg`), halal: (d) => join(d.no, d.until && `valid until ${day(d.until)}`), ship: (d) => join(d.kg && `${num(d.kg)} kg`, d.vehicle), receive: (d) => join(d.temp !== undefined && `${num(d.temp)} °C on arrival`, yes(d.ok, 'clean and undamaged', 'damaged')), shelf: (d) => join(d.packs && many(d.packs, 'pack', 'packs'), d.useby && `use by ${day(d.useby)}`),
  export: (d) => d.to_country && country(d.to_country), attach: (d) => d.name, correct: (d) => join(d.field && `${FIELD[d.field] ?? d.field} is now ${d.field === 'born' ? day(d.value) : d.value}`, d.why),
};
export const title = (type) => PAST[type] ?? FORMS[type]?.title ?? type;
export const told = (e) => LINES[e.type]?.(e.d ?? {}) || '';
const GROUP = { register: 'identity', identify: 'identity', retag: 'identity', split: 'identity', correct: 'identity', vaccinate: 'health', treat: 'health', approve: 'health', lab: 'health', died: 'health', weigh: 'health', feed: 'health', offer: 'movement', accept: 'movement', dispute: 'movement', depart: 'movement', arrive: 'movement', missing: 'movement', found: 'movement', ante: 'inspection', override: 'inspection', inspect: 'inspection' };
export const group = (type) => GROUP[type] ?? 'processing';
export const GROUPS = { identity: 'Identity', health: 'Health', movement: 'Movement', inspection: 'Inspection', processing: 'Processing' };
