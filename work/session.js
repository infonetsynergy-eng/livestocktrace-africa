// Who is signed in, for which business and job, and what that job may record.
import { show } from './codes.js';
import * as service from './service.js';
import { day } from './ui.js';

let me = null, species = null, offset = 0;
export const who = () => me;
export const forget = () => { me = null; };
export const clockOffset = () => offset;
export const kindName = (s) => species?.find((z) => z.id === s)?.label ?? s;
export const allSpecies = () => species ?? [];
/** Which organisation and job the person is working as. Almost everyone has one. The platform operator may have none. */
export function job() {
  const jobs = me.roles.filter((r) => r.role !== 'admin'), list = jobs.length ? jobs : me.roles; let i = 0;
  try { i = Number(localStorage.getItem('work.job.' + me.user)) || 0; } catch { /* first one */ }
  const now = list[i] ?? list[0] ?? {};
  return { ...now, jobs: list, admin: me.roles.some((r) => r.role === 'admin' && r.org_id === now.org_id), operator: me.operator };
}
export async function context() {
  const j = job(); if (!j.org_id) return { work: null, rights: [], places: [], species, day, show, name: kindName, operator: true };
  const work = await service.get('/v1/work'); offset = new Date(work.now) - Date.now();
  return { work, org: j.org_id, orgName: j.organisation, orgKind: j.kind, role: j.role, admin: j.admin, operator: me.operator, rights: work.rights.find((r) => r.org === j.org_id && r.role === j.role)?.types ?? [], places: me.places.filter((p) => p.org_id === j.org_id), species, day, show, name: kindName };
}
export async function ready() {
  const p = service.current(); if (!p) { me = null; return false; }
  if (me?.user !== p.user) { const [m, s] = await Promise.all([service.get('/v1/me'), species ?? service.get('/v1/species')]); species = s; me = m; }
  return true;
}
export async function reload() { me = await service.get('/v1/me'); }
export const screen = (name, ask) => service.get(`/v1/screens/${name}${ask ? '?' + new URLSearchParams(ask) : ''}`);
