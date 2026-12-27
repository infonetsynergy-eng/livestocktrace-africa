// Photos and documents of an animal or a batch. They are shown to the businesses that work together, never to the public.
import { show } from '../codes.js';
import { add } from '../files.js';
import * as service from '../service.js';
import { clockOffset, context } from '../session.js';
import { $, Problem, again, day, field, go, h, head, notices, onSubmit, page, paint } from '../ui.js';

export const filesBox = (code, may) => `<section id="files" class="sec noprint"><h2>Photos and documents${may ? `<a href="#file-${h(code)}">Add a photo or document</a>` : ''}</h2><p class="soft" id="filelist" role="status">Loading</p></section>`;
let shown = [];
export async function showFiles(code, live) {
  shown.forEach((u) => URL.revokeObjectURL(u)); shown = []; const box = $('filelist'); if (!box) return;
  let l; try { l = await service.get('/v1/files/' + code); } catch (e) { if (live()) box.textContent = e.message; return; } if (!live()) return;
  if (!l.length) { box.textContent = 'None yet.'; return; }
  const list = document.createElement('ul'); list.className = 'files'; box.replaceWith(list); list.id = 'filelist';
  list.innerHTML = l.map((f) => `<li data-file="${h(f.id)}"><div class="pic">${f.kind === 'photo' ? '' : f.mime === 'application/pdf' ? 'PDF' : 'Paper'}</div><div><strong>${h(f.name)}</strong><small>${h(f.kind === 'photo' ? 'Photo' : 'Document')}, ${h(day(f.at))}${f.state === 'waiting' ? '. The file has not arrived yet' : f.state === 'removed' ? '. Removed. Its signed record stays' : ''}</small>
  ${f.state === 'stored' ? `<button class="btn two small" data-open="${h(f.id)}" data-pdf="${f.mime === 'application/pdf' ? 1 : ''}" data-name="${h(f.name)}">${f.mime === 'application/pdf' ? 'Download' : 'Open'}</button>${f.ours ? `<details><summary>Remove</summary><div class="line"><input maxlength="200" aria-label="Reason" placeholder="Reason"><button class="btn two small" data-unfile="${h(f.id)}">Remove</button></div></details>` : ''}` : ''}<p class="err" role="alert"></p></div></li>`).join('');
  list.onclick = async (e) => { const b = e.target.closest('button'); if (!b) return; b.disabled = true; await fileAction(b.dataset, b); b.disabled = false; };
  for (const f of l) if (f.state === 'stored' && f.kind === 'photo') {
    try { const b = await service.get('/v1/files/' + f.id); if (!live()) return; const u = URL.createObjectURL(b), i = new Image(); shown.push(u); i.alt = f.name; i.src = u; list.querySelector(`[data-file="${f.id}"] .pic`).append(i); } catch (e) { if (live()) list.querySelector(`[data-file="${f.id}"] .err`).textContent = e.message; }
  }
}
async function fileAction(s, b) {
  const row = b.closest('li'), err = row.querySelector('.err'); err.textContent = '';
  try {
    if (s.open) { const u = URL.createObjectURL(await service.get('/v1/files/' + s.open)); if (s.pdf) { const a = document.createElement('a'); a.href = u; a.download = s.name.replace(/[^\w -]/g, '_') + '.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); } else { shown.push(u); const i = new Image(); i.alt = s.name; i.src = u; $('viewer').replaceChildren(i, Object.assign(document.createElement('button'), { className: 'btn two', textContent: 'Close', onclick: () => $('viewer').close() })); $('viewer').showModal(); } }
    if (s.unfile) { const why = row.querySelector('input').value.trim(); if (!why) { err.textContent = 'Write a reason first'; return; } await service.call('DELETE', `/v1/files/${s.unfile}?why=${encodeURIComponent(why)}`); again(); }
  } catch (e) { err.textContent = e.message; }
}
export async function filePage(code, live) {
  const x = await context(); let batch = false; try { await service.get('/v1/animals/' + code); } catch (e) { if (e.status !== 404) throw e; batch = true; } if (!live()) return;
  paint(`<div class="narrow">${head('Add a photo or document', '', '', `<a class="back" href="#code-${h(code)}">${h(show(code))}</a>`)}<form novalidate>
  <div class="f"><fieldset><legend>What is it?</legend><div class="choice"><label><input type="radio" name="kind" value="photo" checked><span>Photo</span></label><label><input type="radio" name="kind" value="document"><span>Document</span></label></div></fieldset></div>
  ${field('upload', 'Choose the file', '<input id="upload" type="file" accept="image/*">', 'Pictures are made small, and the place they were taken is removed.')}<div id="preview"></div>
  ${field('filename', 'Short name', '<input id="filename" maxlength="80" autocomplete="off">', 'For example left side, or health paper')}
  <p class="box">Only your business and those you work with can see it. The public page never shows it.</p><p class="err" role="alert"></p><div class="acts"><button class="btn">Sign and save</button></div></form></div>`);
  const kind = () => page.querySelector('input[name=kind]:checked').value, up = $('upload');
  page.querySelectorAll('input[name=kind]').forEach((r) => { r.onchange = () => { up.accept = kind() === 'photo' ? 'image/*' : 'application/pdf,image/*'; up.value = ''; $('preview').replaceChildren(); }; });
  up.onchange = () => { $('preview').replaceChildren(); const f = up.files[0]; if (!f?.type.startsWith('image/')) return; const i = new Image(), u = URL.createObjectURL(f); shown.push(u); i.alt = 'The picture you chose'; i.src = u; $('preview').append(i); };
  onSubmit(async () => {
    const f = up.files[0], n = $('filename'); if (!f) throw new Problem('Choose a file first', up); if (kind() === 'photo' && f.type === 'application/pdf') throw new Problem('Choose Document for a PDF', up); if (!n.value.trim()) throw new Problem('Give it a short name', n);
    const r = await add({ file: f, kind: kind(), name: n.value.trim(), target: batch ? { batch: code } : { code }, org: x.org, role: x.role, at: new Date(Date.now() + clockOffset()).toISOString() });
    if (r.outcome === 'rejected') throw new Problem(r.reason);
    if (r.file === 'refused') throw new Problem('The record was saved, but the file was refused. Try another file.');
    if (r.file === 'sent') { notices.push({ good: true, text: `${n.value.trim()}: signed and saved` }); return go('#code-' + code); }
    paint(`<div class="narrow"><section class="result partly_verified" role="status"><h1>Not sent yet</h1><p class="what">${h(n.value.trim())}</p></section><p>It is signed and kept on this device. It will be sent when you open the work queue online.</p><div class="acts"><a class="btn" href="#code-${h(code)}">Back to ${h(show(code))}</a><a class="btn two" href="#work">Back to the work queue</a></div></div>`); dispatchEvent(new Event('settled'));
  });
}
