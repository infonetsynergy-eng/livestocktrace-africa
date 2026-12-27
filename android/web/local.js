// Shows records that are still on this phone as if they had already arrived. The service decides in the end.
const copy = (x) => JSON.parse(JSON.stringify(x));
const EMPTY = { handovers: [], offered: [], trips: [], treatments: [], at_slaughterhouse: [], carcasses: [], to_certify: [], stock: [], deliveries: [], certificates: [], rights: [], held: 0 };

/** animals and work are the last answers from the service. queue holds the records it had not seen by then, oldest first. */
export function overlay({ animals, work }, queue) {
  const list = copy(animals ?? []), w = { ...copy(EMPTY), ...copy(work ?? {}) }, by = new Map(list.map((a) => [a.code, a]));
  for (const { record: { type, d } } of queue) {
    const a = by.get(d.code), all = (d.animals ?? []).map((c) => by.get(c)).filter(Boolean);
    const add = (row) => { if (!by.has(row.code)) { list.unshift(row); by.set(row.code, row); } };
    if (a) a.unsent = true; for (const x of all) x.unsent = true;
    if (type === 'register') add({ code: d.code, species: d.species, breed: d.breed ?? null, sex: d.sex ?? null, group: !!d.group, head_left: d.head ?? 1, status: 'farm', missing: false, held_by_us: true, unsent: true });
    else if (type === 'split' && a) { a.head_left -= d.head; add({ ...a, code: d.new_code, head_left: d.head, unsent: true }); }
    else if (type === 'retag' && a) { by.delete(a.code); a.code = d.new_code; by.set(a.code, a); }
    else if (type === 'died' && a) { a.head_left -= d.head ?? 1; if (a.head_left <= 0) { a.head_left = 0; a.status = 'dead'; } }
    else if (type === 'missing' && a) a.missing = true;
    else if (type === 'found' && a) a.missing = false;
    else if (type === 'offer') for (const x of all) x.offered = true;
    else if (type === 'depart') for (const x of all) x.status = 'transit';
    else if (type === 'accept' || type === 'dispute' || type === 'arrive') {
      const [from, key] = type === 'arrive' ? ['trips', 'trip'] : ['handovers', 'ref'], item = w[from].find((t) => t[key] === d[key]); w[from] = w[from].filter((t) => t !== item);
      if (item && type !== 'dispute') for (const x of item.animals) { const have = by.get(x.code); if (have) Object.assign(have, { held_by_us: true, status: 'farm', unsent: true }); else add({ code: x.code, species: x.species, breed: null, sex: null, group: !!x.group, head_left: x.head ?? 1, status: 'farm', missing: false, held_by_us: true, unsent: true }); }
    } else if (type === 'approve') w.treatments = w.treatments.filter((t) => t.ref !== d.ref);
  }
  for (const o of w.offered) for (const c of o.animals ?? []) { const x = by.get(c.code ?? c); if (x) x.offered = true; }
  return { animals: list, work: w };
}

/** One animal's page: the kept history, if there is one, with the unsent records added. */
export function passport(kept, row, queue, code) {
  const names = new Set([code]); for (const { record: { type, d } } of [...queue].reverse()) if (type === 'retag' && names.has(d.new_code)) names.add(d.code);
  const mine = queue.filter(({ record: { d } }) => names.has(d.code) || names.has(d.new_code) || d.animals?.some((c) => names.has(c)));
  if (!kept && !row) return null;
  const made = mine.find((q) => q.record.type === 'register')?.record, first = made?.d ?? {};
  const a = kept ? copy(kept) : { head: row.head_left, born: first.born, born_estimated: first.born_estimated, visual: first.visual, official: [], treatments: [], vaccinations: [], history: [], partial: !made };
  if (!kept) a.clear_for_slaughter = made ? true : null;
  if (row) Object.assign(a, { species: row.species, breed: row.breed ?? a.breed, sex: row.sex ?? a.sex, group: row.group, head_left: row.head_left, status: row.status, missing: row.missing, held_by_us: row.held_by_us, offered: row.offered });
  a.code = code;
  for (const { record: { type, at, role, d } } of mine) {
    a.history.push({ type, at, by: role, warnings: [], unsent: true });
    if (type === 'treat') { a.treatments.push({ at, medicine: d.medicine, approved: role === 'vet', clear_at: new Date(+new Date(at) + d.days * 864e5).toISOString() }); a.clear_for_slaughter = false; }
    if (type === 'vaccinate') a.vaccinations.push({ at, product: d.product, lot: d.lot });
    if (type === 'identify') a.official.push({ issuer: d.issuer, value: d.value });
  }
  return a;
}
/** When this animal was registered, if this phone knows. A record dated before that would be refused. */
export const registered = (kept, queue, code) => kept?.history?.find((e) => e.type === 'register')?.at ?? queue.find(({ record: r }) => r.type === 'register' && r.d.code === code)?.record.at ?? null;
