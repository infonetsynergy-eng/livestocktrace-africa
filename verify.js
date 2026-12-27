// Checks a pack's records on the visitor's own phone, without trusting our service.
// 1. Every record's fingerprint must climb the RFC 9162 tree to the seal.
// 2. The seal's OpenTimestamps proof must end in a real Bitcoin block, read from a public block explorer.
// The same rules are in the backend: api/merkle.ts and api/ots.ts.
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s) => { if (!/^([0-9a-f]{2})*$/.test(s)) throw Error('Not a fingerprint'); return Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16)); };
const sha256 = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
const join = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const same = (a, b) => hex(a) === hex(b);

async function climb(leaf, path) {
  let x = unhex(leaf);
  for (const [side, h] of path) x = await sha256(side === 'R' ? join([1], x, unhex(h)) : join([1], unhex(h), x));
  return hex(x);
}
/** True only if there is at least one record and every one of them leads to the seal. */
export async function recordsMatch(proof) {
  if (!proof.records?.length || !/^[0-9a-f]{64}$/.test(proof.seal)) return false;
  for (const r of proof.records) if (await climb(r.leaf, r.path) !== proof.seal) return false;
  return true;
}

const MAGIC = join([0], new TextEncoder().encode('OpenTimestamps'), [0, 0], new TextEncoder().encode('Proof'), [0, 0xbf, 0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94, 1, 0x08]);
const BITCOIN = '0588960d73d71901';
/** Reads a proof file and lists the Bitcoin blocks it names, with the value each block must hold. */
export async function bitcoinClaims(file, seal) {
  let i = 0; const found = [];
  const take = (n) => { if (i + n > file.length) throw Error('The proof file is cut short'); return file.slice(i, i += n); };
  const num = (b, at = 0) => { let v = 0, s = 0, x; do { x = b ? b[at++] : take(1)[0]; if (x === undefined || s > 49) throw Error('Bad number in the proof file'); v += (x & 127) * 2 ** s; s += 7; } while (x & 128); return v; };
  if (!same(take(MAGIC.length), MAGIC) || !same(take(32), unhex(seal))) throw Error('The proof file belongs to something else');
  async function walk(msg, depth) {
    if (depth > 256) throw Error('The proof file is too deep');
    const one = async (tag) => {
      if (tag === 0) { const kind = hex(take(8)), body = take(num()); if (kind === BITCOIN) found.push({ block: num(body), root: hex(msg.slice().reverse()) }); }
      else if (tag === 0x08) await walk(await sha256(msg), depth + 1);
      else if (tag === 0xf0) await walk(join(msg, take(num())), depth + 1);
      else if (tag === 0xf1) await walk(join(take(num()), msg), depth + 1);
      else throw Error('The proof file uses an unknown step');
    };
    let tag = take(1)[0];
    while (tag === 0xff) { await one(take(1)[0]); tag = take(1)[0]; }
    await one(tag);
  }
  await walk(unhex(seal), 0);
  if (i !== file.length) throw Error('Extra data in the proof file');
  return found;
}
export const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** {block, id, time, site} when a Bitcoin block really holds the seal, false when it does not, null when no proof names a block yet.
 *  Tries each public Bitcoin website in turn, because each one limits how often it answers. */
export async function bitcoinCheck(proof, sites) {
  const claims = []; for (const b of proof.bitcoin ?? []) claims.push(...await bitcoinClaims(fromBase64(b.ots), proof.seal));
  if (!claims.length) return null;
  const { block, root } = claims.sort((a, b) => a.block - b.block)[0];
  const read = async (site) => {
    const get = async (path) => { const r = await fetch(site + '/api' + path, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw Error('The block explorer did not answer'); return r; };
    const id = (await (await get('/block-height/' + block)).text()).trim(); if (!/^[0-9a-f]{64}$/.test(id)) throw Error('Unexpected answer from the block explorer');
    const b = await (await get('/block/' + id)).json();
    if (typeof b.merkle_root !== 'string') throw Error('Unexpected answer from the block explorer');
    return b.merkle_root === root ? { block, id, time: b.timestamp * 1000, site } : false;
  };
  let problem; for (const site of sites) try { return await read(site); } catch (e) { problem = e; }
  throw Object.assign(Error('No Bitcoin website answered'), { block, cause: problem });
}
