// Talks to the service: who is signed in on this device, the device's signing key, and records waiting to be sent.
const API = 'https://clulubtmmxaawjqdgief.supabase.co/functions/v1/api';
// The lists behind the screens come from a second service that can only read.
const SCREENS = 'https://clulubtmmxaawjqdgief.supabase.co/functions/v1/screens/v1';
export class Refused extends Error { constructor(message, status) { super(message); this.status = status; } }
export class Offline extends Error { constructor() { super('The service could not be reached. Check your connection and try again.'); } }

const read = (name, empty) => { try { return JSON.parse(localStorage.getItem('work.' + name)) ?? empty; } catch { return empty; } };
const write = (name, value) => localStorage.setItem('work.' + name, JSON.stringify(value));

async function ask(method, path, body, token) {
  let r, j;
  try {
    r = await fetch(path.startsWith('/v1/screens/') ? SCREENS + path.slice(11) : API + path, { method, headers: { ...(token && { authorization: 'Bearer ' + token }), ...(body && { 'content-type': body instanceof Blob ? body.type : 'application/json' }) }, body: body instanceof Blob ? body : body && JSON.stringify(body), signal: AbortSignal.timeout(body instanceof Blob ? 90000 : 25000) });
    j = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.blob();
  } catch { throw new Offline(); }
  if (r.status >= 500) throw new Offline();
  if (!r.ok) throw new Refused(j.error ?? 'Something went wrong', r.status);
  return j;
}

/* ---------- people signed in on this device ---------- */
export const people = () => read('people', []);
export const current = () => people().find((p) => p.user === read('now', null)) ?? null;
export const choose = (user) => write('now', user);
const keep = (s) => { const p = { user: s.user, username: s.username, label: s.label, token: s.token, refresh: s.refresh, until: Date.now() + (s.expires_in - 60) * 1000 }; write('people', [...people().filter((x) => x.user !== s.user), p].sort((a, b) => a.username < b.username ? -1 : 1)); return p; };
const drop = (user) => { write('people', people().filter((p) => p.user !== user)); if (read('now', null) === user) write('now', null); };

export async function signIn(username, password) { const p = keep(await ask('POST', '/v1/session', { username, password })); choose(p.user); await key(p, true); return p; }
export async function signOut(user) { const p = people().find((x) => x.user === user); drop(user); if (p) await ask('DELETE', '/v1/session', undefined, p.token).catch(() => {}); }
export const openLink = (token) => ask('POST', '/v1/invites/accept', { token });
export const useLink = (token, password, username) => ask('POST', '/v1/invites/accept', { token, password, ...(username && { username }) });

// Two tabs must not renew the same session at once, because each renewal code works only once.
const locked = (name, f) => navigator.locks ? navigator.locks.request('work.' + name, f) : f();
const fresh = (user, old) => locked('session', async () => {
  const p = people().find((x) => x.user === user); if (!p) throw new Refused('Sign in again', 401);
  if (p.token !== old && p.until > Date.now()) return p;
  try { return keep(await ask('POST', '/v1/session', { refresh: p.refresh })); } catch (e) { if (e.status === 401 || e.status === 403) drop(user); throw e; }
});
export async function call(method, path, body, user = current()?.user) {
  let p = people().find((x) => x.user === user); if (!p) throw new Refused('Sign in again', 401);
  if (p.until < Date.now()) p = await fresh(user, p.token);
  try { return await ask(method, path, body, p.token); } catch (e) { if (e.status !== 401) throw e; p = await fresh(user, p.token); return ask(method, path, body, p.token); }
}
export const get = (path) => call('GET', path);

/* ---------- the signing key: made here, and it cannot be copied out of the browser ---------- */
const store = (mode, f, name = 'keys') => new Promise((yes, no) => { const o = indexedDB.open('work', 2); o.onupgradeneeded = () => { for (const n of ['keys', 'files']) if (!o.result.objectStoreNames.contains(n)) o.result.createObjectStore(n); }; o.onerror = () => no(o.error); o.onblocked = () => no(Error('Close the other LivestockTrace tabs and try again')); o.onsuccess = () => { o.result.onversionchange = () => o.result.close(); const r = f(o.result.transaction(name, mode).objectStore(name)); r.onsuccess = () => { yes(r.result); o.result.close(); }; r.onerror = () => no(r.error); }; });
const device = () => { const u = navigator.userAgent, has = (...w) => w.find((x) => u.includes(x)); return `${has('Edg', 'Firefox', 'Chrome', 'Safari')?.replace('Edg', 'Edge') ?? 'Browser'} on ${has('Android', 'iPhone', 'iPad', 'Windows', 'Mac', 'Linux') ?? 'a device'}`; };
/** After a password sign-in, a key that an administrator cancelled is replaced. At other times it stays cancelled. */
const key = (p, signedIn = false) => locked('key', async () => {
  const k = await store('readonly', (s) => s.get(p.user));
  if (k && !signedIn) return k;
  if (k && (await call('GET', '/v1/me', undefined, p.user)).phones.some((x) => x.id === k.id && !x.cancelled_at)) return k;
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const { id } = await call('POST', '/v1/devices', { label: device(), public_key: await crypto.subtle.exportKey('jwk', pair.publicKey).then(({ kty, crv, x, y }) => ({ kty, crv, x, y })) }, p.user);
  const made = { id, key: pair.privateKey }; await store('readwrite', (s) => s.put(made, p.user)); return made;
});

/* ---------- records ---------- */
const text64 = (bytes) => btoa(String.fromCharCode(...bytes));
export const unsent = (user = current()?.user) => read('unsent', []).filter((e) => e.user === user);
/** Signs a record and sends it. With no connection it stays on this device, and sending it later cannot record it twice.
    A file goes after its record, because the service takes only files whose signed record it has. */
export async function record({ type, title, d, at, org, role }, file) {
  const p = current(), k = await key(p), id = crypto.randomUUID();
  const body = JSON.stringify({ v: 1, id, type, at, org, role, device: k.id, salt: text64(crypto.getRandomValues(new Uint8Array(18))), d });
  const sig = text64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.key, new TextEncoder().encode(body))));
  if (file) await store('readwrite', (s) => s.put({ user: p.user, record: id, title, blob: file.blob }, file.id), 'files');
  write('unsent', [...read('unsent', []), { id, user: p.user, title, body, sig }]);
  const answers = await sendWaiting(), mine = answers.find((r) => r.id === id) ?? { id, outcome: 'waiting' };
  return { ...mine, file: answers.find((r) => r.file === file?.id && file)?.state };
}
/** Sends what is waiting, oldest first. Returns the service's answer for each record that got one. */
export const sendWaiting = () => locked('send', async () => {
  const answers = [], user = current()?.user;
  for (const e of unsent(user)) {
    let r;
    try { [r] = (await call('POST', '/v1/events/batch', { events: [{ body: e.body, sig: e.sig }] }, user)).results; } catch (x) { if (x instanceof Offline || x.status === 429 || x.status === 401) break; r = { outcome: 'rejected', reason: x.message }; }
    write('unsent', read('unsent', []).filter((x) => x.id !== e.id)); answers.push({ ...r, id: e.id, title: e.title });
  }
  answers.push(...await sendFiles(user)); return answers;
});
/** Files whose record is still waiting stay too. A file that the service refuses is dropped, and the person is told. */
async function sendFiles(user) {
  const out = [], ids = await store('readonly', (s) => s.getAllKeys(), 'files').catch(() => []);
  for (const id of ids) {
    const f = await store('readonly', (s) => s.get(id), 'files'); if (!f || f.user !== user || unsent(user).some((e) => e.id === f.record)) continue;
    let state = 'sent', reason;
    try { await call('POST', '/v1/files/' + id, f.blob, user); } catch (e) { if (e instanceof Offline || e.status === 429 || e.status === 401 || e.status === 503) { out.push({ file: id, state: 'waiting' }); continue; } state = 'refused'; reason = e.message; }
    await store('readwrite', (s) => s.delete(id), 'files'); out.push({ file: id, state, reason, title: f.title, record: f.record });
  }
  return out;
}
export const filesWaiting = async () => { const user = current()?.user, l = await store('readonly', (s) => s.getAll(), 'files').catch(() => []); return l.filter((f) => f.user === user).length; };
