// Signing in, one-time links, and the people who share this device.
import { ROLES } from '../forms.js';
import * as service from '../service.js';
import { forget, job, who } from '../session.js';
import { $, Problem, field, go, h, notices, onSubmit, paint } from '../ui.js';

const secret = (k, label, kind, hint) => field(k, label, `<input id="${k}" type="password" autocomplete="${kind}" required maxlength="72">`, hint);
const frame = (html) => paint(`<div class="gate"><section class="about"><p class="brand">LivestockTrace Africa</p><p class="line1">Livestock intelligence, blockchain and traceability infrastructure</p><ul><li>Identification and veterinary records</li><li>Movement, custody and collection centres</li><li>Slaughter, halal assurance and processing</li><li>Product traceability and export documents</li></ul><p class="tagline">Tracking Livestock. Building Trust. Connecting Markets.</p><p class="demonote">Demonstration only. Use invented names, animals and numbers.</p></section><section class="enter">${html}</section></div>`);

export function signInPage(message = '') {
  frame(`<h1>Sign in</h1>${message ? `<p class="box warn">${h(message)}</p>` : ''}<form novalidate>
  ${field('username', 'Sign-in name', '<input id="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" required>')}${secret('password', 'Password', 'current-password')}
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Sign in</button></div></form>
  <p class="soft">New here, or forgot your password? Ask your administrator for a link. Open it on this device to choose a password.</p><p class="soft"><a href="../">Check a product instead</a></p>`);
  onSubmit(async () => { const n = $('username'), p = $('password'); if (!n.value.trim()) throw new Problem('Type your sign-in name', n); if (!p.value) throw new Problem('Type your password', p); await service.signIn(n.value.trim(), p.value); go('#'); });
}
export async function joinPage(token, live) {
  frame('<p role="status" class="lead">Opening your link</p>');
  let i; try { i = await service.openLink(token); } catch (e) { if (live()) frame(`<h1>This link did not open</h1><p>${h(e.message)}</p><div class="acts">${e instanceof service.Offline ? '<button class="btn" data-again>Try again</button>' : ''}<a class="btn two" href="#">Sign in</a></div>`); return; }
  if (!live()) return; const team = i.usernames, many = team?.length > 1;
  frame(`<h1>${team ? 'Choose a password' : `Welcome, ${h(i.label)}`}</h1>
  ${many ? `<p>One password will open all ${team.length} of these sign-in names, so you can test each job:</p><ul class="names">${team.map((n) => `<li>${h(n)}</li>`).join('')}</ul>` : team ? `<p>This is for the sign-in name <strong>${h(team[0])}</strong>.</p>` : `<p>You are joining <strong>${h(i.organisation)}</strong> as <strong>${h(ROLES[i.role] ?? i.role)}</strong>.</p>`}
  <form novalidate>${team ? `<input type="text" autocomplete="username" value="${h(team[0])}" hidden>` : field('username', 'Choose a sign-in name', '<input id="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30">', '3 to 30 small letters, numbers or dashes')}
  ${secret('password', 'New password', 'new-password', 'At least 10 characters. Do not reuse one from another website.')}${secret('again', 'Type it again', 'new-password')}
  <p class="err" role="alert"></p><div class="acts"><button class="btn">Save and sign in</button></div></form>`);
  onSubmit(async () => {
    const p = $('password'), a = $('again'), n = $('username'); if (n && !/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(n.value.trim())) throw new Problem('A sign-in name has 3 to 30 small letters, numbers or dashes', n);
    if (p.value.length < 10) throw new Problem('Choose a password of at least 10 characters', p); if (p.value !== a.value) throw new Problem('The two passwords are not the same', a);
    const { usernames } = await service.useLink(token, p.value, n?.value.trim()); history.replaceState(null, '', location.pathname);
    let first = null; for (const name of usernames) { const s = await service.signIn(name, p.value); first ??= s; } service.choose(first.user); forget(); if (many) notices.push({ good: true, text: 'All the sign-in names are ready. Use the name at the top right to change person.' }); go('#');
  });
}

export function peopleBox() {
  const now = service.current(), j = who() && job();
  $('people').innerHTML = `<h2>Who is working?</h2><ul class="pick">${service.people().map((p) => `<li><button data-be="${h(p.user)}" ${p.user === now?.user ? 'aria-current="true"' : ''}><strong>${h(p.username)}</strong><small>${h(p.label)}</small></button></li>`).join('')}</ul>
  ${j?.jobs.length > 1 ? `<h3>Working as</h3><ul class="pick">${j.jobs.map((r, i) => `<li><button data-job="${i}" ${r.org_id === j.org_id && r.role === j.role ? 'aria-current="true"' : ''}><strong>${h(ROLES[r.role] ?? r.role)}</strong><small>${h(r.organisation)}</small></button></li>`).join('')}</ul>` : ''}
  <div class="acts"><button class="btn two" data-add>Add another person</button><button class="btn two" data-out>Sign out ${h(now?.username)}</button><button class="btn two" data-shut>Close</button></div>`;
  $('people').showModal();
}
$('people').onclick = async (e) => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset; $('people').close();
  if (s.be) { service.choose(s.be); forget(); go('#'); } if (s.job) { localStorage.setItem('work.job.' + who().user, s.job); go('#'); }
  if ('add' in s) { forget(); service.choose(null); go('#'); } if ('out' in s) { await service.signOut(service.current().user); const rest = service.people()[0]; if (rest) service.choose(rest.user); forget(); go('#'); }
};
