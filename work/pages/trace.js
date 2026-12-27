// Traceability: one code in, everything before and after it out.
import { codeIn, show } from '../codes.js';
import { scan } from '../scan.js';
import * as service from '../service.js';
import { screen } from '../session.js';
import { $, Problem, clicks, go, h, head, id, many, num, onSubmit, paint } from '../ui.js';

export async function tracePage(live, params) {
  const code = codeIn(params.get('code') ?? ''); let t = null, about = '', kind = '';
  if (code) {
    try { t = await service.get('/v1/trace/' + code); } catch (e) { if (e.status !== 404) throw e; }
    const one = await screen('batch', { code }).catch((e) => { if (e.status === 404) return null; throw e; }); if (one) { about = `${one.product}, packed by ${one.maker}`; kind = 'batch'; } else if (t) { kind = t.packs.includes(code) ? 'pack' : 'animal'; }
  }
  if (!live()) return; const mark1 = (c, link) => c === code ? `<span class="me id">${h(show(c))}</span>` : link(c), list = (l, link) => l.length ? `<ul>${l.map((c) => `<li>${mark1(c, link)}</li>`).join('')}</ul>` : '<p class="soft">None you can see.</p>', out = (c) => `<a class="id" href="../#v-${h(c)}">${h(show(c))}</a>`;
  paint(`${head('Traceability', 'Follow a recall both ways: back to the animals, and on to every pack that was put on a shelf.')}
  <form class="type" novalidate><label for="tracecode">Passport code of an animal, batch or pack</label><div><input id="tracecode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" value="${code ? h(show(code)) : ''}"><button class="btn">Trace</button><button type="button" class="btn two" data-traced>Scan</button></div><p class="err" role="alert"></p></form>
  ${!code ? '' : !t ? `<div class="none"><strong>Nothing found for ${h(show(code))}</strong><p>The code does not exist, or it belongs to another business. The public page may still show it.</p><p><a href="../#v-${h(code)}">Open the public page</a></p></div>` : `<h2>${h(show(code))}${about ? `, ${h(about)}` : ''}</h2>
  <div class="flow"><section><h2>Animals <small>${num(t.animals.length)}</small></h2>${list(t.animals.length || kind !== 'animal' ? t.animals : [code], id)}</section><section><h2>Meat batches <small>${num(t.batches.length)}</small></h2>${list(t.batches, id)}</section><section><h2>Packs in shops <small>${num(t.packs.length)}</small></h2>${list(t.packs, out)}</section></div>
  <p class="soft">${t.animals.length || t.batches.length || t.packs.length ? `${many(t.animals.length, 'animal', 'animals')}, ${many(t.batches.length, 'batch', 'batches')} and ${many(t.packs.length, 'pack code', 'pack codes')} are connected.` : 'This animal has not been processed yet, so nothing follows it.'} Only records open to your business are listed.</p>`}`);
  onSubmit(async () => { const c = codeIn($('tracecode').value); if (!c) throw new Problem('That code has a typing mistake', $('tracecode')); go('#trace?code=' + c); });
  clicks((s) => { if ('traced' in s) scan((c) => go('#trace?code=' + c)); });
}
