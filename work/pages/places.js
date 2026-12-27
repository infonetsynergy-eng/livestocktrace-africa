// Farms and producers, collection centres, and the form that adds a place.
import { act, countryList } from '../record.js';
import * as service from '../service.js';
import { context, kindName, screen } from '../session.js';
import { $, Problem, brief, country, field, go, h, head, ledger, many, none, notices, num, onSubmit, options, paint, spot, st } from '../ui.js';

export const PLACES = { farm: 'Farm', market: 'Market or collection centre', slaughterhouse: 'Slaughterhouse', processor: 'Processing plant', store: 'Shop', port: 'Port', other: 'Other place' };
const addLink = (x, kind) => x.admin ? `<a class="btn two small" href="#newplace?kind=${kind}">Add a place</a>` : '';
/** What stands at one place now, by kind of animal. */
const stockTable = (p) => p.stock.length ? `<table><thead><tr><th>Kind</th><th class="num">Head</th><th class="num">Medicine hold</th></tr></thead><tbody>${p.stock.map((s) => `<tr><td><a href="#registry?place=${h(p.id)}&kind=${h(s.species)}">${h(kindName(s.species))}</a></td><td class="num"><strong>${num(s.head)}</strong></td><td class="num ${s.hold ? 'wait' : ''}">${num(s.hold ?? 0)}</td></tr>`).join('')}</tbody></table>` : '<p class="soft">No animal is here now.</p>';
const placeBox = (p) => `<section class="place"><div><h2>${h(p.name)}</h2><p>${h([p.region, country(p.country)].filter(Boolean).join(', '))}${p.organisation && p.organisation !== p.name ? `<br><small>${h(p.organisation)}</small>` : ''}</p><p class="soft">${p.approval_no ? `Approval ${h(p.approval_no)}` : 'No approval number recorded'}<br>${many(p.registered, 'animal or group', 'animals and groups')} first registered here</p></div>${stockTable(p)}</section>`;

export async function farmsPage(live) {
  const [x, p, r] = await Promise.all([context(), screen('places'), screen('registry')]); if (!live()) return;
  const farms = p.rows.filter((l) => l.kind === 'farm'), own = farms.filter((l) => l.ours), others = farms.filter((l) => !l.ours), by = new Map();
  for (const a of r.rows) { const k = [a.origin.name, a.origin.region, a.origin.country].join('|'), o = by.get(k) ?? { ...a.origin, records: 0, head: 0, live: 0, gone: 0, missing: 0, vaccinated: 0, kinds: new Set(), last: '' }; o.records++; o.head += a.head; if (['farm', 'transit'].includes(a.status)) o.live += a.head_left; else o.gone += 1; if (a.missing_since) o.missing++; if (a.vaccinations) o.vaccinated++; o.kinds.add(kindName(a.species)); if (a.registered_at > o.last) o.last = a.registered_at; by.set(k, o); }
  paint(`${head('Farms and producers', 'Where your animals stand now, and which farms they first came from.', `${act(x, 'register', '', 'btn small')}${addLink(x, 'farm')}`)}
  ${own.length ? own.map(placeBox).join('') : ''}${others.length ? `<section class="sec"><h2>Farms that work with you</h2>${others.map(placeBox).join('')}</section>` : ''}${farms.length ? '' : '<p class="soft">Your business has no farm of its own. The producers below come from the animals you can see.</p>'}
  <section class="sec"><h2>Producers</h2><p class="soft">Each farm of origin, counted from the animals open to you.</p><div id="list"></div></section>`);
  ledger($('list'), { name: 'producers', rows: [...by.values()], search: (o) => [o.name, o.region, o.country && country(o.country)].join(' '), sort: ['head', -1], href: (o) => o.name && `#registry?q=${encodeURIComponent(o.name)}`, empty: ['No producer yet', 'Producers appear when animals are registered or handed over to you.'],
    cols: [{ k: 'name', label: 'Farm of origin', p: 1, get: (o) => o.name ?? 'Another farm', html: (o) => `${h(o.name ?? 'Another farm')}<small> ${h([o.region, o.country && country(o.country)].filter(Boolean).join(', '))}</small>` }, { k: 'kinds', label: 'Kinds', tag: false, get: (o) => [...o.kinds].join(', ') }, { k: 'head', label: 'Animals registered', num: true, p: 3 }, { k: 'live', label: 'Alive now', num: true, p: 2 }, { k: 'share', label: 'Records with a vaccine', num: true, get: (o) => o.vaccinated, html: (o) => `${num(o.vaccinated)} of ${num(o.records)}` }, { k: 'missing', label: 'Missing', num: true, html: (o) => o.missing ? st('bad', num(o.missing)) : '0' }, { k: 'last', label: 'Last registered', html: (o) => h(brief(o.last)) }],
    filters: [{ k: 'country', label: 'Country', options: options([...by.values()], (o) => o.country, country), test: (o, v) => o.country === v }] });
}

export async function centresPage(live) {
  const [x, p, m, dir] = await Promise.all([context(), screen('places'), screen('movement'), service.get('/v1/directory')]); if (!live()) return;
  const own = p.rows.filter((l) => l.kind === 'market'), toward = m.trips.filter((t) => t.place_kind === 'market'), coming = toward.filter((t) => t.arrived === null), all = dir.flatMap((o) => o.places.filter((l) => l.kind === 'market').map((l) => ({ ...l, organisation: o.name })));
  const load = (t) => `<tr><td><a href="#movement?trip=${encodeURIComponent(t.trip)}">${h(t.trip)}</a></td><td>${h(t.from)}</td><td>${h(t.place)}</td><td class="num">${num(t.count)}</td><td>${h(brief(t.at))}</td><td>${t.arrived === null ? t.in ? act(x, 'arrive', t.trip, 'btn two small', 'Count in') || st('warn', 'On the road') : st('warn', 'On the road') : t.arrived === t.count ? st('ok', 'Arrived') : st('bad', `${num(t.arrived)} of ${num(t.count)}`)}</td></tr>`;
  paint(`${head('Collection centres', own.length ? 'Animals gathered from many farms keep their own passport here. Each load is counted in and out.' : 'Your loads to centres, and the centres you can send animals to.', `${own.length ? act(x, 'depart', '', 'btn small') + act(x, 'offer') : act(x, 'depart', '', 'btn small')}${x.orgKind === 'market' ? addLink(x, 'market') : ''}`)}
  ${own.map(placeBox).join('')}
  <section class="sec"><h2>On the way to a centre${coming.length ? `<small>${many(coming.length, 'load', 'loads')}</small>` : ''}</h2>${coming.length ? `<div class="scroll"><table><thead><tr><th>Trip</th><th>From</th><th>To</th><th class="num">Animals</th><th>Left</th><th>State</th></tr></thead><tbody>${coming.map(load).join('')}</tbody></table></div>` : '<p class="soft">No load is on the road to a centre.</p>'}</section>
  <div class="duo even"><section class="sec"><h2>Recent arrivals</h2>${toward.length > coming.length ? `<div class="scroll"><table><tbody>${toward.filter((t) => t.arrived !== null).slice(0, 12).map(load).join('')}</tbody></table></div>` : '<p class="soft">No arrival is recorded yet.</p>'}</section>
  <section class="sec"><h2>Centres on the platform</h2>${all.length ? `<table><thead><tr><th>Centre</th><th>Region</th></tr></thead><tbody>${all.map((c) => `<tr><td>${h(c.name)}${c.organisation === c.name ? '' : `<small>${h(c.organisation)}</small>`}</td><td>${h(spot({ region: c.region, country: c.country }))}</td></tr>`).join('')}</tbody></table>` : none('No centre is registered yet', 'The platform operator adds businesses.')}</section></div>`);
}

export async function newPlacePage(params) {
  const x = await context(), first = params.get('kind') ?? 'farm';
  paint(`${head('Add a place', '', '', '<a class="back" href="#farms">Farms and producers</a>')}<div class="form"><form novalidate>
  ${field('kind', 'Kind of place', `<select id="kind">${Object.entries(PLACES).map(([k, l]) => `<option value="${k}" ${k === first ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}${field('name', 'Name', '<input id="name" maxlength="120" autocomplete="off">', 'Use an invented name for this demonstration.')}
  ${field('country', 'Country', `<select id="country"><option value="">Choose</option>${countryList().map(([k, l]) => `<option value="${k}" ${k === x.places[0]?.country ? 'selected' : ''}>${h(l)}</option>`).join('')}</select>`)}${field('region', 'State or region (optional)', '<input id="region" maxlength="80" autocomplete="off">')}
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Add the place</button></div></form><aside><h2>What a place is for</h2><p class="soft">Animals and meat are always recorded at a place. Others in your chain see its name and region. A place cannot be removed later, because records point to it.</p></aside></div>`);
  onSubmit(async () => {
    const name = $('name').value.trim(), land = $('country').value; if (!name) throw new Problem('Type the name of the place', $('name')); if (!land) throw new Problem('Choose the country', $('country'));
    await service.call('POST', '/v1/locations', { org_id: x.org, kind: $('kind').value, name, country: land, region: $('region').value.trim() }); notices.push({ good: true, text: `${name} is added` }); dispatchEvent(new Event('places')); go($('kind').value === 'farm' ? '#farms' : '#settings');
  });
}
