// People and access, records that wait for a decision, and the businesses on the platform.
import { FORMS, KINDS, ROLES } from '../forms.js';
import { codeIn, show } from '../codes.js';
import { countryList } from '../record.js';
import * as service from '../service.js';
import { job, who } from '../session.js';
import { $, Problem, again, clicks, country, day, facts, field, go, h, head, ledger, none, notices, onSubmit, options, page, paint, st, tabs } from '../ui.js';

/* ---------- administrator ---------- */
const parts = (now, held) => tabs([['#team', 'People and partners'], ['#held', 'Records to decide', held]], now);
export async function heldPage(live) {
  const l = await service.get('/v1/review'); if (!live()) return;
  paint(`${head('Records to decide', 'The service held these because something did not add up. Your decision and reason are kept with the record.')}${parts('#held', l.length)}${l.length ? `<div class="narrow">${l.map((r) => `<form class="card" data-held="${h(r.id)}" novalidate><h2>${h(FORMS[r.record.type]?.title ?? r.record.type)}</h2><p>${h(r.reason)}</p>${facts([['Recorded', day(r.record.at)], ['By', ROLES[r.record.role] ?? r.record.role], ...said(r.record.d)])}<div class="f"><label for="n-${h(r.id)}">Why did you decide this?</label><input id="n-${h(r.id)}" maxlength="500"></div><p class="err" role="alert"></p><div class="acts"><button class="btn" value="accept">Accept it</button><button class="btn two" value="dismiss">Dismiss it</button></div></form>`).join('')}</div>` : none('Nothing needs a decision', 'A record appears here when, for example, a birth date or a count cannot be right.')}`);
}
/** The plain values of a held record, so that the administrator can judge it. */
const said = (d = {}) => Object.entries(d).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)).slice(0, 10).map(([k, v]) => [k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), /^\d{4}-\d\d-\d\dT/.test(v) ? day(v) : v === true ? 'Yes' : v === false ? 'No' : codeIn(String(v)) ? show(v) : v]);
page.addEventListener('submit', async (e) => {
  const id = e.target.dataset.held; if (!id) return; e.preventDefault(); const err = e.target.querySelector('.err'), note = e.target.querySelector('input').value.trim(), decision = e.submitter?.value ?? 'accept'; if (!note) { err.textContent = 'Write a reason first'; return; }
  e.submitter && (e.submitter.disabled = true); try { const r = await service.call('POST', '/v1/review/' + id, { decision, note }); if (r.outcome === 'rejected') throw Error(r.reason); notices.push({ good: true, text: decision === 'accept' ? 'Accepted and saved' : 'Dismissed' }); again(); } catch (x) { err.textContent = x.message; } finally { e.submitter && (e.submitter.disabled = false); }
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
export async function teamPage(live) {
  const j = job(); if (!j.admin) return go('#'); const [t, dir] = await Promise.all([service.get('/v1/team/' + j.org_id), service.get('/v1/directory')]); if (!live()) return;
  const helpers = dir.filter((o) => ['vet', 'inspector', 'certifier'].includes(o.kind) && !t.partners.some((p) => p.id === o.id));
  const jobs = (p) => [...p.roles.map((r) => ROLES[r] ?? r), p.admin ? 'Administrator' : ''].filter(Boolean).join(', ');
  paint(`${head('People and access', `${h(j.organisation)}. Each person signs with their own name, and may do only their own job.`)}${linkBox()}${parts('#team', undefined)}<div class="duo"><div>
  <section class="sec"><h2>People<small>${t.people.length}</small></h2><div class="scroll"><table class="ledger"><thead><tr><th>Name</th><th>Job</th><th>Signs in as</th><th>Licence until</th><th></th></tr></thead><tbody>${t.people.map((p) => `<tr><td class="p1"><strong>${h(p.label)}</strong></td><td class="p3">${h(jobs(p))}</td><td class="p3">${p.username ? h(p.username) : st('off', 'No sign-in yet')}</td><td class="p3" ${p.licence_until ? 'data-h="Licence until"' : ''}>${p.licence_until ? h(day(p.licence_until)) : ''}</td><td class="p3">${p.id === who().user ? '<span class="soft">You</span>' : `<div class="acts tight">${p.username ? `<button class="btn two small" data-reset="${h(p.id)}" data-who="${h(p.label)}">New password link</button>` : ''}<button class="btn two small" data-remove="${h(p.id)}" data-who="${h(p.label)}">Remove</button></div>`}</td></tr>`).join('')}${t.invites.map((i) => `<tr><td class="p1"><strong>${h(i.label ?? 'New password link')}</strong></td><td class="p3"></td><td class="p3">${st('warn', 'Link sent, not used yet')}</td><td class="p3"></td><td class="p3"><button class="btn two small" data-cancel="${h(i.id)}">Cancel the link</button></td></tr>`).join('')}</tbody></table></div></section>
  <section class="sec"><h2>Businesses with access</h2><p>These can see your animals and batches and do their own part, such as approving a treatment.</p>${t.partners.length ? `<ul class="team">${t.partners.map((p) => `<li><div><strong>${h(p.name)}</strong><small>${h(KINDS[p.kind] ?? p.kind)}</small></div><div class="acts"><button class="btn two small" data-ungrant="${h(p.id)}">Stop access</button></div></li>`).join('')}</ul>` : '<p class="soft">None yet.</p>'}
  ${helpers.length ? `<div class="f"><label for="partner">Give access to</label><div class="line"><select id="partner">${helpers.map((o) => `<option value="${h(o.id)}">${h(o.name)}, ${h(KINDS[o.kind])}, ${h(country(o.country))}</option>`).join('')}</select><button class="btn two" type="button" data-grant>Give access</button></div></div>` : ''}</section></div>
  <section class="sec"><h2>Add a person</h2><form novalidate>${field('label', 'Name', '<input id="label" maxlength="60" autocomplete="off">', 'Use an invented name for this demonstration.')}
  <div class="f"><label for="role">Job</label><select id="role">${t.roles.map((r) => `<option value="${h(r)}">${h(ROLES[r] ?? r)}</option>`).join('')}</select></div>
  ${licenceFields}
  <label class="tick"><input type="checkbox" id="admin"><span>Also an administrator</span></label><p class="err" role="alert"></p><div class="acts"><button class="btn">Make the link</button></div></form></section></div>`);
  clicks(teamAction);
  const licence = () => { $('licence').hidden = !['vet', 'inspector', 'halal'].includes($('role').value); }; $('role').onchange = licence; licence();
  onSubmit(async () => { const who = $('label').value.trim(); if (!who) throw new Problem('Type a name', $('label')); const r = await service.call('POST', '/v1/invites', { org_id: j.org_id, label: who, role: $('role').value, admin: $('admin').checked, ...licenceGiven() }); newLink = { ...r, who }; again(); });
}
async function teamAction(s, b) {
  const org = job().org_id, sure = (text) => { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = text; return false; };
  if (s.reset) { newLink = { ...await service.call('POST', '/v1/invites', { org_id: org, user: s.reset }), who: s.who }; return again(); }
  if (s.remove) { if (!sure(`Tap again to remove ${s.who}`)) return; await service.call('DELETE', `/v1/team/${org}/${s.remove}`); notices.push({ good: true, text: `${s.who} can no longer work for you here. Their records stay.` }); return again(); }
  if (s.cancel) { await service.call('DELETE', '/v1/invites/' + s.cancel); return again(); }
  if (s.ungrant) { if (!sure('Tap again to stop')) return; await service.call('DELETE', '/v1/grants', { grantor_org: org, grantee_org: s.ungrant }); return again(); }
  if ('grant' in s) { await service.call('POST', '/v1/grants', { grantor_org: org, grantee_org: $('partner').value }); return again(); }
}

/* ---------- platform operator ---------- */
const PRO = ['vet', 'inspector', 'certifier'], NO_PLACE = [...PRO, 'exporter', 'transport'];
const standing = (o) => !o.active ? 'Suspended' : o.administrators ? `${o.administrators} ${o.administrators === 1 ? 'administrator' : 'administrators'}` : o.link_open ? 'Link sent, not used yet' : 'No administrator yet';
export async function businessesPage(live, params) {
  const l = await service.get('/v1/businesses'); if (!live()) return; const state = (o) => !o.active ? ['bad', 'Suspended'] : o.administrators ? ['ok', 'Working'] : ['warn', o.link_open ? 'Link sent, not used yet' : 'No administrator yet'];
  paint(`${head('Businesses', 'You see who is on the platform and whether they can work. Their animals, batches and records stay closed to you.', '<a class="btn small" href="#newbusiness">Add a business</a>')}<div id="list"></div>`);
  ledger($('list'), { name: 'businesses', rows: l, sort: ['name', 1], preset: params.get('q') ? { q: params.get('q') } : undefined, search: (o) => `${o.name} ${KINDS[o.kind] ?? o.kind} ${country(o.country)}`, href: (o) => '#business-' + o.id, empty: ['No business is registered yet', 'Add the first one and send its administrator a link.'],
    cols: [{ k: 'name', label: 'Business', p: 1, html: (o) => `<a href="#business-${h(o.id)}">${h(o.name)}</a>` }, { k: 'state', label: 'State', p: 2, get: (o) => state(o)[1], html: (o) => st(...state(o)) }, { k: 'kind', label: 'Kind', tag: false, get: (o) => KINDS[o.kind] ?? o.kind }, { k: 'country', label: 'Country', tag: false, get: (o) => country(o.country) }, { k: 'administrators', label: 'Administrators', num: true }, { k: 'created_at', label: 'Added', html: (o) => h(day(o.created_at)) }],
    filters: [{ k: 'kind', label: 'Kind', options: options(l, (o) => o.kind, (k) => KINDS[k] ?? k), test: (o, v) => o.kind === v }, { k: 'country', label: 'Country', options: options(l, (o) => o.country, country), test: (o, v) => o.country === v }, { k: 'state', label: 'State', options: options(l, (o) => state(o)[1]), test: (o, v) => state(o)[1] === v }] });
}
export async function newBusinessPage() {
  const places = countryList();
  paint(`<div class="narrow">${head('Add a business', '', '', '<a class="back" href="#businesses">Businesses</a>')}<form novalidate>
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
export async function businessPage(id, live) {
  const o = (await service.get('/v1/businesses')).find((x) => x.id === id); if (!live()) return; if (!o) return go('#businesses');
  paint(`<div class="narrow">${head(o.name, '', '', '<a class="back" href="#businesses">Businesses</a>')}${linkBox()}${facts([['Kind', KINDS[o.kind] ?? o.kind], ['Country', country(o.country)], ['Added', day(o.created_at)], ['State', standing(o)]])}
  ${o.active ? `<h2>New administrator link</h2><p>${o.administrators ? 'This adds one more administrator. Those already there keep their sign-in.' : 'Use this when the first link was lost or ran out. An earlier unused link stops working.'}</p><form novalidate>${field('label', 'Name of the administrator', '<input id="label" maxlength="60" autocomplete="off">')}${licenceFields}<p class="err" role="alert"></p><div class="acts"><button class="btn">Make a new link</button></div></form>
  <h2>Suspend this business</h2><p>Its people can no longer record anything. Records already made stay.</p>${field('why', 'Reason', '<input id="why" maxlength="200" autocomplete="off">')}<p class="err" id="whyerr" role="alert"></p><div class="acts"><button class="btn two" data-suspend="${h(o.id)}">Suspend</button></div>` : `<p class="box warn">This business is suspended. Its records stay.</p><div class="acts"><button class="btn" data-restore="${h(o.id)}">Let it back in</button></div>`}</div>`);
  clicks(businessAction); if (!o.active) return; $('licence').hidden = !PRO.includes(o.kind);
  onSubmit(async () => { const who = $('label').value.trim(); if (!who) throw new Problem('Type a name', $('label')); newLink = { ...(await service.call('POST', `/v1/businesses/${o.id}/link`, { administrator: { label: who, ...licenceGiven() } })).link, who }; again(); });
}
async function businessAction(s) {
  if (!s.restore && !s.suspend) return;
  if (s.restore) { await service.call('POST', `/v1/businesses/${s.restore}/active`, { active: true }); notices.push({ good: true, text: 'This business can work again' }); return again(); }
  const why = $('why').value.trim(); if (!why) { $('whyerr').textContent = 'Write a reason first'; $('why').focus(); return; }
  await service.call('POST', `/v1/businesses/${s.suspend}/active`, { active: false, why }); again();
}

