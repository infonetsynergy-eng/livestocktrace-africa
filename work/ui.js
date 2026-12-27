// Parts that every work screen uses: text, dates, status words, forms and the register table.
import { show } from './codes.js';
import * as service from './service.js';

export const $ = (id) => document.getElementById(id), page = $('page');
export const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const day = (d) => { const x = new Date(d); return !d || isNaN(x) ? '' : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
export const clock = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
/** Today shows the time, this year the day and month, and older dates the year too. */
export const brief = (d) => { const x = new Date(d), n = new Date(); return !d || isNaN(x) ? '' : x.toDateString() === n.toDateString() ? clock(x) : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(x.getFullYear() !== n.getFullYear() && { year: 'numeric' }) }).replace(/ /g, '\u00a0'); };
export const num = (n) => n === null || n === undefined || n === '' ? '' : Number(n).toLocaleString('en-GB', { maximumFractionDigits: 1 });
export const many = (n, one, more) => `${num(n)} ${n === 1 ? one : more}`;
export const country = (c) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch { return c ?? ''; } };
export const spot = (o) => [o?.name, o?.region, o?.country && country(o.country)].filter(Boolean).join(', ');
export const paint = (html) => { page.innerHTML = html; };
export const facts = (list, cls = '') => `<dl${cls ? ` class="${cls}"` : ''}>${list.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${v?.html ?? h(v)}</dd></div>`).join('')}</dl>`;
export const id = (code) => `<a class="id" href="#code-${h(code)}">${h(show(code))}</a>`;
export const st = (kind, text) => `<span class="st ${kind}">${h(text)}</span>`;
export const none = (title, text = '') => `<div class="none"><strong>${h(title)}</strong>${text ? `<p>${h(text)}</p>` : ''}</div>`;
export const head = (title, sub = '', acts = '', back = '') => `<div class="head"><div>${back}<h1>${h(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="acts noprint">${acts}</div>` : ''}</div>`;
export const TICK = '<svg class="i y" viewBox="0 0 24 24" role="img" aria-label="Yes"><path d="M4 13l5 5L20 6"/></svg>', CROSS = '<svg class="i n" viewBox="0 0 24 24" role="img" aria-label="No"><path d="M6 6l12 12M18 6L6 18"/></svg>', WAIT = '<svg class="i w" viewBox="0 0 24 24" role="img" aria-label="Not recorded yet"><path d="M5 12h14"/></svg>';
export const mark = (ok) => ok === true ? TICK : ok === false ? CROSS : WAIT;

/* ---------- messages that wait for the next page ---------- */
export const notices = [];
export const noticeList = () => notices.splice(0).map((x) => `<p class="box ${x.good ? 'good' : x.bad ? 'bad' : 'warn'}" role="status">${h(x.text)}</p>`).join('');

/* ---------- forms ---------- */
export class Problem extends Error { constructor(message, focus) { super(message); this.focus = focus; } }
export const known = (e) => e instanceof service.Refused || e instanceof service.Offline || e instanceof Problem;
export const field = (k, label, input, hint = '') => `<div class="f"><label for="${k}">${h(label)}</label>${input}${hint ? `<small>${h(hint)}</small>` : ''}</div>`;
/** Runs a form once at a time and shows what went wrong beside its button. */
export function onSubmit(f, form = page.querySelector('form')) {
  const b = form.querySelector('button[type=submit],button:not([type])'), err = form.querySelector('.err');
  form.onsubmit = async (e) => { e.preventDefault(); if (b.disabled) return; b.disabled = true; err.textContent = ''; try { await f(form); } catch (x) { if (!known(x)) console.error(x); err.textContent = (known(x) && x.message) || 'Something went wrong. Nothing was saved.'; err.scrollIntoView({ block: 'center' }); if (x.focus) x.focus.focus(); } finally { b.disabled = false; } };
}
export const go = (hash) => { if (location.hash === hash || hash === '#' && !location.hash) dispatchEvent(new Event('hashchange')); else location.hash = hash; };
export const load = (src) => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = () => { s.remove(); no(Error('Could not load ' + src)); }; document.head.append(s); });

/** Buttons on the open page. What goes wrong is told at the top, and the page is shown again as it now stands. */
export const again = () => dispatchEvent(new Event('hashchange'));
export const clicks = (f) => { page.onclick = async (e) => { const b = e.target.closest('button'); if (!b) return; try { await f(b.dataset, b); } catch (x) { if (!known(x)) console.error(x); notices.push({ bad: true, text: known(x) ? x.message : 'Something went wrong. Nothing was changed.' }); again(); } }; };
/** Links between the parts of one module. */
export const tabs = (list, now) => `<nav class="tabs noprint" aria-label="Parts of this page">${list.map(([to, label, n]) => `<a href="${to}" ${to === now ? 'aria-current="page"' : ''}>${h(label)}${n === undefined ? '' : ` <b>${num(n)}</b>`}</a>`).join('')}</nav>`;

/* ---------- files for a spreadsheet ---------- */
// Text that starts like a formula gets a mark in front, so that a spreadsheet never runs it.
const cell = (v) => typeof v === 'number' ? String(v) : `"${String(v ?? '').replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;
export const csv = (rows) => '\ufeff' + rows.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n';
export function save(name, text, type = 'text/csv;charset=utf-8') { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type })); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); }

/* ---------- the register table ---------- */
const kept = new Map(), SIZE = 50;
/** The column named do holds a button, is left out when no row has one, and never goes into the file.
    rows, and cols: { k, label, get: the value to sort and export, html: how it looks, num, p }.
    p is the cell's place in the short entry on a phone: 1 name, 2 beside it, 3 below, 0 left out.
    search(row) gives the text to search; filters: { k, label, options: [[value, text]], test(row, value) }; href(row) opens a record.
    What a person typed or chose is kept while they look at a record and come back. */
export function ledger(el, { name, rows, cols, search, filters = [], sort, href, empty = ['Nothing is recorded yet', ''], preset, pick, tools = '', size = SIZE }) {
  if (!rows.length) { el.innerHTML = none(...empty); return; }
  cols = cols.filter((c) => c.k !== 'do' || rows.some((r) => c.html(r))); const told = cols.filter((c) => c.k !== 'do');
  const s = kept.get(name) ?? { q: '', f: {}, sort, page: 0 }; kept.set(name, s); if (preset) { s.f = {}; s.q = ''; s.page = 0; for (const [k, v] of Object.entries(preset)) if (k === 'q') s.q = v; else s.f[k] = v; }
  const picked = new Set(), used = filters.filter((f) => f.type === 'date' || f.options.length > 1 || s.f[f.k]);
  const input = (f) => f.type === 'date' ? `<label>${h(f.label)}<input type="date" data-f="${f.k}" value="${h(s.f[f.k] ?? '')}"></label>` : `<label>${h(f.label)}<select data-f="${f.k}"><option value="">All</option>${f.options.map(([v, l]) => `<option value="${h(v)}" ${s.f[f.k] === v ? 'selected' : ''}>${h(l)}</option>`).join('')}</select></label>`;
  el.innerHTML = `<div class="tools noprint">${search ? `<input type="search" placeholder="Search this list" aria-label="Search this list" value="${h(s.q)}">` : ''}${used.length ? `<details ${Object.values(s.f).some(Boolean) ? 'open' : ''}><summary>Filters</summary><div class="set">${used.map(input).join('')}</div></details>` : ''}${tools}<span class="n" role="status"></span><button type="button" class="btn two small" data-csv>Download</button></div><div class="scroll"></div><div class="pager noprint"></div>`;
  // Below 700 px the filters fold away; above that the summary is hidden, so they must be open.
  const wide = matchMedia('(min-width:701px)'), d = el.querySelector('details'), fold = () => { if (d && wide.matches) d.open = true; }; fold(); wide.onchange = fold;
  const value = (c, r) => c.get ? c.get(r) : r[c.k], col = (k) => cols.find((c) => c.k === k);
  let list = [];
  const draw = () => {
    const q = s.q.trim().toLowerCase(), flat = q.replace(/-/g, '');
    list = rows.filter((r) => (!q || (([t]) => t.includes(q) || t.replace(/-/g, '').includes(flat))([search(r).toLowerCase()])) && used.every((f) => !s.f[f.k] || f.test(r, s.f[f.k])));
    const [k, dir] = s.sort ?? [], c = col(k); if (c) list = [...list].sort((a, b) => { const x = value(c, a), y = value(c, b), gap = (x ?? '') === '' ? 1 : 0, gap2 = (y ?? '') === '' ? 1 : 0; return gap - gap2 || (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true })) * dir; });
    const pages = Math.max(1, Math.ceil(list.length / size)); s.page = Math.min(s.page, pages - 1); const part = list.slice(s.page * size, (s.page + 1) * size);
    el.querySelector('.n').textContent = list.length === rows.length ? many(rows.length, 'entry', 'entries') : `${num(list.length)} of ${num(rows.length)} entries`;
    el.querySelector('.scroll').innerHTML = part.length ? `<table class="ledger"><thead><tr>${pick ? '<th><input type="checkbox" data-all aria-label="Choose every entry in this list"></th>' : ''}${cols.map((c) => `<th scope="col" class="${c.num ? 'num' : ''}" ${s.sort?.[0] === c.k ? `aria-sort="${s.sort[1] > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-sort="${c.k}">${h(c.label)}</button></th>`).join('')}</tr></thead>
    <tbody>${part.map((r) => { const to = href?.(r); return `<tr ${to ? `data-go="${h(to)}"` : ''}>${pick ? `<td class="pick0"><input type="checkbox" data-pick="${h(pick(r))}" ${picked.has(pick(r)) ? 'checked' : ''} aria-label="Choose ${h(show(pick(r)))}"></td>` : ''}${cols.map((c) => { const v = c.html ? c.html(r) : h(c.num ? num(value(c, r)) : value(c, r)); return `<td class="p${c.p ?? 3} ${c.num ? 'num' : ''} ${c.cls ?? ''}" ${(c.p ?? 3) === 3 && c.tag !== false ? `data-h="${h(c.label)}"` : ''}>${v ?? ''}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>` : none('No entry matches', 'Change the search or the filters to see more.');
    el.querySelector('.pager').innerHTML = pages > 1 ? `<button type="button" class="btn two small" data-page="-1" ${s.page ? '' : 'disabled'}>Previous</button><span>Page ${s.page + 1} of ${pages}</span><button type="button" class="btn two small" data-page="1" ${s.page < pages - 1 ? '' : 'disabled'}>Next</button>` : '';
  };
  el.oninput = (e) => { const t = e.target; if (t.type === 'search') { s.q = t.value; s.page = 0; draw(); } };
  el.onchange = (e) => { const t = e.target, x = t.dataset; if (x.f) { s.f[x.f] = t.value; s.page = 0; draw(); } if (x.pick) { t.checked ? picked.add(x.pick) : picked.delete(x.pick); el.dispatchEvent(new CustomEvent('picked', { detail: [...picked] })); } if ('all' in x) { picked.clear(); if (t.checked) list.forEach((r) => picked.add(pick(r))); const on = t.checked; draw(); el.querySelector('[data-all]').checked = on; el.dispatchEvent(new CustomEvent('picked', { detail: [...picked] })); } };
  el.onclick = (e) => {
    const b = e.target.closest('button'), x = b?.dataset ?? {};
    if (x.sort) { s.sort = s.sort?.[0] === x.sort ? [x.sort, -s.sort[1]] : [x.sort, 1]; draw(); el.querySelector(`[data-sort="${x.sort}"]`).focus(); return; }
    if (x.page) { s.page += Number(x.page); draw(); el.scrollIntoView({ block: 'start' }); return; }
    if ('csv' in x) { save(`demo-${name}-${new Date().toISOString().slice(0, 10)}.csv`, csv([told.map((c) => c.label), ...list.map((r) => told.map((c) => { const v = value(c, r); return v === null || v === undefined ? '' : v; }))])); return; }
    if (!e.target.closest('a,button,input,label')) { const to = e.target.closest('tr[data-go]')?.dataset.go; if (to && !getSelection().toString()) location.hash = to.slice(1); }
  };
  draw();
}
/** The different values in a list, ready for a filter. */
export const options = (rows, get, name = (v) => v) => [...new Set(rows.map(get).filter((v) => v !== null && v !== undefined && v !== ''))].map((v) => [String(v), name(v)]).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
export const since = (label, k, get) => ({ k, label, type: 'date', options: [], test: k.endsWith('To') ? (r, v) => day10(get(r)) <= v : (r, v) => day10(get(r)) >= v });
const day10 = (d) => { const x = new Date(d); return isNaN(x) ? '' : new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* ---------- small bar charts, one measure each ---------- */
/** One row of weekly bars: its own scale, its highest week named, every week readable by pointing at it. */
export function bars(label, sub, list, unit) {
  const top = Math.max(...list.map((x) => x.n), 0), W = 100 / list.length, total = list.reduce((a, x) => a + x.n, 0);
  return `<div class="bars"><span>${h(label)}<small>${h(sub)}</small></span><svg viewBox="0 0 100 44" preserveAspectRatio="none" role="img" aria-label="${h(`${label}, by week: ${list.map((x) => `${x.name} ${num(x.n)}`).join(', ')}`)}">${list.map((x, i) => { const t = top ? x.n / top * 42 : 0; return `<g data-tip="${h(`${x.name}: ${num(x.n)} ${unit}`)}"><rect class="hit" x="${i * W}" y="0" width="${W}" height="44"/><rect ${x.n ? '' : 'class="z"'} x="${i * W + W * .14}" y="${x.n ? 44 - Math.max(t, 2) : 43}" width="${W * .72}" height="${x.n ? Math.max(t, 2) : 1}"/></g>`; }).join('')}</svg><b>${num(total)}</b></div>`;
}
const tip = Object.assign(document.createElement('div'), { id: 'tip', hidden: true }); document.body.append(tip);
document.addEventListener('pointermove', (e) => { const g = e.target.closest?.('[data-tip]'); tip.hidden = !g; if (g) { tip.textContent = g.dataset.tip; tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = e.clientY - 34 + 'px'; } });
/** The page's rules forbid style attributes, so widths are set after painting: data-w="40" is 40 per cent. */
export const widths = (root = page) => { for (const e of root.querySelectorAll('[data-w]')) e.style.width = `${Math.max(0, Math.min(100, Number(e.dataset.w)))}%`; };
