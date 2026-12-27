// Reads a passport code with the camera or from a photo.
import { codeIn } from './codes.js';
const $ = (id) => document.getElementById(id);
export const load = (src) => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = () => { s.remove(); no(Error('Could not load ' + src)); }; document.head.append(s); });
let stream = null, turn = 0, found = null;
function read(source, w, height, max) {
  const k = Math.min(1, max / Math.max(w, height)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, c.width, c.height); const i = x.getImageData(0, 0, c.width, c.height); return window.jsQR(i.data, i.width, i.height)?.data ?? null;
}
function stop() { turn++; stream?.getTracks().forEach((x) => x.stop()); stream = null; $('video').srcObject = null; }
const use = (text) => { const c = codeIn(text); if (c) { $('scanner').close(); found?.(c); } else $('scanmsg').textContent = 'That QR code is not from LivestockTrace.'; return !!c; };
export async function scan(then) {
  found = then; stop(); const mine = turn, box = $('scanner'), video = $('video'); $('scanmsg').textContent = ''; box.classList.remove('off'); if (!box.open) box.showModal();
  try {
    const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    if (mine !== turn) { got.getTracks().forEach((x) => x.stop()); return; }
    stream = got; video.srcObject = stream; await video.play(); if (!window.jsQR) await load('../lib/jsQR.js');
  } catch { if (mine === turn) { stop(); box.classList.add('off'); $('scanmsg').textContent = 'The camera could not be opened. Allow it in your browser, use a photo, or type the code.'; } return; }
  (function look() { if (mine !== turn) return; const text = video.videoWidth ? read(video, video.videoWidth, video.videoHeight, 640) : null; if (text && use(text)) return; setTimeout(look, 150); })();
}
$('stop').onclick = () => $('scanner').close();
$('scanner').addEventListener('close', stop);
$('photo').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; let text = null;
  try { if (!window.jsQR) await load('../lib/jsQR.js'); const b = await createImageBitmap(f); for (const max of [900, 1600, 500]) if ((text = read(b, b.width, b.height, max))) break; } catch { /* told below */ }
  if (!text) $('scanmsg').textContent = 'No QR code found in that photo. Move closer and keep it sharp.'; else use(text);
};
document.addEventListener('visibilitychange', () => { if (!$('scanner').open) return; if (document.hidden) stop(); else scan(found); });
