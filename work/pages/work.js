// The work queue: what waits for this person, and every record this job may make.
import { FORMS, ROLES, waiting } from '../forms.js';
import { context, job } from '../session.js';
import { head, h, many, none, paint } from '../ui.js';

const VERB = { accept: 'Answer', arrive: 'Count in', approve: 'Review', ante: 'Check', slaughter: 'Record', override: 'Decide', inspect: 'Inspect', batch: 'Pack', halal: 'Review', receive: 'Receive', shelf: 'Shelve', held: 'Decide' };
export async function workPage(live) {
  const j = job(), x = await context(); if (!live()) return;
  const list = waiting(x.work, x), groups = {}; for (const t of Object.keys(FORMS)) if (x.rights.includes(t) && FORMS[t].group) (groups[FORMS[t].group] ??= []).push(t);
  if (j.admin && x.work.held) list.push(['held', '', `${many(x.work.held, 'record needs', 'records need')} your decision`, 'Held because something did not add up']);
  paint(`${head('Work queue', `<strong>${h(ROLES[j.role] ?? j.role)}</strong>, ${h(j.organisation)}`)}
  <div class="duo"><section class="sec"><h2>Waiting for you${list.length ? `<small>${many(list.length, 'item', 'items')}</small>` : ''}</h2>${list.length ? `<ul class="todo">${list.map(([t, i, a, b]) => `<li><a href="#${t === 'held' ? 'held' : `do-${t}${i ? '/' + h(encodeURIComponent(i)) : ''}`}"><strong>${h(a)}</strong><small>${h(b)}</small><span class="go">${VERB[t] ?? 'Open'}</span></a></li>`).join('')}</ul>` : none('Nothing is waiting', 'New work appears here when someone sends it to you.')}
  ${x.work.offered.length ? `<p class="soft">${many(x.work.offered.length, 'handover', 'handovers')} from you ${x.work.offered.length === 1 ? 'has' : 'have'} not been answered yet. <a href="#movement?view=handovers">See handovers</a></p>` : ''}</section>
  <section class="sec"><h2>Make a record</h2>${Object.keys(groups).length ? Object.entries(groups).map(([g, l]) => `<h3>${h(g)}</h3><div class="grid">${l.map((t) => `<a class="btn two" href="#do-${t}">${h(FORMS[t].title)}</a>`).join('')}</div>`).join('') : '<p class="soft">This job records only what is sent to it.</p>'}</section></div>`);
}
