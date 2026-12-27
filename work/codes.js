// Passport codes: ten letters or digits and a check letter. The same method as the service and the public page.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const check = (s) => ALPHABET[[...s].reduce((a, c, i) => a + (i + 2) * ALPHABET.indexOf(c), 0) % 31];
export const clean = (s) => String(s ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
export const valid = (c) => c.length === 11 && [...c].every((x) => ALPHABET.includes(x)) && check(c.slice(0, 10)) === c[10];
export const show = (c) => `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
/** Takes a code out of typed text or a QR code. A scanned address is never opened. */
export const codeIn = (text) => { const c = clean(/#v-([0-9a-z-]+)$/i.exec(text)?.[1] ?? text); return valid(c) ? c : null; };
export function newCode() { let s = ''; while (s.length < 10) { const x = crypto.getRandomValues(new Uint8Array(1))[0]; if (x < 248) s += ALPHABET[x % 31]; } return s + check(s); }
