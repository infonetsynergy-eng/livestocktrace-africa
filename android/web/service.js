// The screens' only way to the phone: signing, the local copy, the queue and the connection are in the Java part (Core.java).
import { overlay, passport, registered } from './local.js';
const phone = window.Phone, jobs = new Map(); let count = 0;
export class Failed extends Error { constructor(x) { super(x.error); this.offline = x.offline; this.status = x.status; } }
const open = (answer) => { const x = typeof answer === 'string' ? JSON.parse(answer) : answer; if (x.error) throw new Failed(x); return x.ok; };
window.phoneDone = (n, x) => { const j = jobs.get(n); jobs.delete(n); try { j?.yes(open(x)); } catch (e) { j?.no(e); } };
const start = (what, a = '', b = '') => new Promise((yes, no) => { jobs.set(++count, { yes, no }); phone.start(count, what, a, b); });

export const online = () => phone.online();
export const state = () => open(phone.state());
export const choose = (user) => phone.choose(user ?? '');
export const seen = (id) => phone.seen(id);
export const outside = (url) => phone.open(url);
export const print = () => phone.print();
export const signIn = (name, password) => start('signIn', name, password);
export const signOut = (user) => start('signOut', user);
let running = null;
/** Sends what is waiting and renews the local copy. Asking again while it runs starts nothing new. */
export const sync = () => { if (!running) running = start('sync').finally(() => { running = null; }); return running; };
export const syncing = () => !!running;

const kept = (path) => open(phone.cached(path));
/** The local copy with the unsent records in it, or null before the first copy has arrived. */
export function data() {
  const s = state(), me = s.now && kept('/v1/me'); if (!me) return null;
  const queue = s.queue.filter((q) => q.state < 2), { animals, work } = overlay({ animals: kept('/v1/animals'), work: kept('/v1/work') }, queue), directory = kept('/v1/directory') ?? [];
  for (const o of s.found ?? []) if (!directory.some((x) => x.id === o.id)) directory.push(o);
  return { ...s, me, species: kept('/v1/species') ?? [], animals, work, directory, person: s.people.find((p) => p.user === s.now), unsent: s.queue.filter((q) => q.state === 0), told: s.queue.filter((q) => q.state === 2), pending: queue };
}
export const animal = (x, code) => passport(kept('/v1/animals/' + code), x.animals.find((a) => a.code === code), x.pending, code);
export const since = (x, code) => registered(kept('/v1/animals/' + code), x.pending, code);
export const fetchAnimal = (code) => start('fetch', '/v1/animals/' + code);
export const find = (name) => start('find', name);
export const record = (r) => open(phone.record(r.type, r.title, r.at ?? '', r.org, r.role, JSON.stringify(r.d)));
