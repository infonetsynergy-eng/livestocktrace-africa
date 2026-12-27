// Export documents: which papers go with a batch, and a check that a copy is the same file that was recorded.
import { show } from '../codes.js';
import { act } from '../record.js';
import { context, kindName, screen } from '../session.js';
import { $, country, day, h, head, id, many, none, paint, st } from '../ui.js';

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export async function exportPage(live) {
  const [x, r] = await Promise.all([context(), screen('exports')]); if (!live()) return; const docs = r.rows.flatMap((d) => d.docs.map((f) => ({ ...f, d })));
  paint(`${head('Export documents', `${many(r.rows.length, 'batch', 'batches')} with papers, ${many(docs.length, 'document', 'documents')} fingerprinted.`, act(x, 'export', '', 'btn small'))}
  ${r.rows.length ? r.rows.map((d) => `<section class="dossier"><div><h2>${h(country(d.to_country))}</h2><p>${h(d.product)}, ${h(kindName(d.species).toLowerCase())}<br>${id(d.code)}</p><p class="soft">${d.maker ? `Made by ${h(d.maker)}. ` : ''}Recorded ${h(day(d.at))}</p>${d.recalled_why ? st('bad', 'Recalled, do not ship') : ''}</div>
  <div><table><thead><tr><th>Document</th><th>Fingerprint (SHA-256)</th></tr></thead><tbody>${d.docs.map((f) => `<tr><td>${h(f.name)}</td><td><code>${h(f.sha256)}</code></td></tr>`).join('')}</tbody></table>
  <p class="soft">${d.required ? d.missing.length ? `Not here yet: ${h(d.missing.join(', '))}` : `All ${d.required} documents on the platform's list for this country are here.` : `No official document list for ${h(country(d.to_country))} is stored on the platform, so completeness is not judged. Check with that country's authority.`}</p></div></section>`).join('') : none('No export papers are recorded yet', x.rights.includes('export') ? 'Choose a batch, its destination and the files that go with it.' : 'An export officer records the destination and the documents of a batch.')}
  ${docs.length ? '<section class="sec"><h2>Check a copy</h2><p>Choose a file you received. Its fingerprint is worked out on this device and compared with the recorded ones. The file is not sent anywhere.</p><div class="f"><label for="copy">File to check</label><input id="copy" type="file"></div><div id="same" role="status"></div></section>' : ''}`);
  if (docs.length) $('copy').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const sum = hex(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())), hit = docs.filter((z) => z.sha256 === sum); $('same').innerHTML = hit.length ? `<p class="box good"><strong>Same file.</strong> It matches ${hit.map((z) => `“${h(z.name)}” of batch ${h(show(z.d.code))}`).join(' and ')}.</p>` : `<p class="box bad"><strong>No match.</strong> This file is not one of the recorded documents, or it was changed after it was recorded.<br><code>${h(sum)}</code></p>`; };
}
