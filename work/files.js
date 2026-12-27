// Photos and documents: made small and free of hidden details on this device, signed, then sent.
import * as service from './service.js';

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** Some browsers write details back into a JPEG when they save it. This drops every such part. */
function bare(b) {
  const keep = [b.subarray(0, 2)]; let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) { const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m === 0xda) break; const n = 2 + b[i + 2] * 256 + b[i + 3]; if (m !== 0xe1 && m !== 0xed && m !== 0xfe) keep.push(b.subarray(i, i + n)); i += n; }
  keep.push(b.subarray(i)); return new Blob(keep, { type: 'image/jpeg' });
}
/** Redraws a picture small enough to send. The place a photo was taken is lost on the way, on purpose. */
async function shrink(file, limit, sides) {
  let p; try { p = await createImageBitmap(file); } catch { throw new service.Refused('This picture could not be opened. Use a JPEG or PNG picture.'); }
  try {
    for (const side of sides) {
      const k = Math.min(1, side / Math.max(p.width, p.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(p.width * k)); c.height = Math.max(1, Math.round(p.height * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(p, 0, 0, c.width, c.height);
      for (const q of [0.8, 0.6, 0.45]) { const b = await new Promise((yes) => c.toBlob(yes, 'image/jpeg', q)); if (!b) break; const out = bare(new Uint8Array(await b.arrayBuffer())); if (out.size <= limit) return out; }
    }
  } finally { p.close(); }
  throw new service.Refused('This picture could not be made small enough');
}
async function prepare(file, kind) {
  if (kind === 'photo') return shrink(file, 307200, [1280, 960, 640]);
  if (file.type !== 'application/pdf') return shrink(file, 1048576, [2000, 1600, 1280]);
  if (file.size > 1048576) throw new service.Refused('A PDF may be at most 1 MB. Make it smaller first.');
  return new Blob([await file.arrayBuffer()], { type: 'application/pdf' });
}
/** target is { code } for an animal or { batch } for a meat batch. */
export async function add({ file, kind, name, target, org, role, at }) {
  const blob = await prepare(file, kind), id = crypto.randomUUID(), sha256 = hex(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
  return service.record({ type: 'attach', title: name, at, org, role, d: { ...target, file: id, sha256, kind, name, mime: blob.type, bytes: blob.size } }, { id, blob });
}
