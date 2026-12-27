// Drives the real screens in Chromium: invented farm, connection switched off and on.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright'), out = process.argv[2], S = 'http://127.0.0.1:8801/test/', P = 'http://127.0.0.1:8802/';
const service = async (m) => (await fetch(S + m)).json(), phone = async (m, ...a) => (await fetch(P + 'phone/' + m, { method: 'POST', body: JSON.stringify(a) })).json();
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 }), wrong = [];
page.setDefaultTimeout(8000); page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
await page.addInitScript(() => {
  const ask = (w, a) => { const x = new XMLHttpRequest(); x.open('POST', '/phone/' + w, false); x.send(JSON.stringify(a)); return x.responseText; };
  window.on = localStorage.getItem('test.on') !== 'no'; window.opened = [];
  window.Phone = { online: () => window.on, state: () => ask('state', []), cached: (p) => ask('cached', [p]), record: (...a) => ask('record', a), choose: (u) => ask('choose', [u]), seen: (i) => ask('seen', [i]), open: (u) => window.opened.push(u), print: () => { window.printed = true; },
    start: (n, ...a) => fetch('/phone/start', { method: 'POST', body: JSON.stringify(a) }).then((r) => r.json()).then((x) => window.phoneDone(n, x)) };
});
// The page's own content rule forbids the fetches that stand in for Android here, so it is relaxed for this test only.
await page.route('**/index.html', async (r) => { const x = await r.fetch(); r.fulfill({ response: x, body: (await x.text()).replace("connect-src 'none'", "connect-src 'self'") }); });
const net = async (on) => { await service(on ? 'on' : 'off'); await page.evaluate((v) => { window.on = v; localStorage.setItem('test.on', v ? 'yes' : 'no'); phoneSays(v ? 'online' : 'offline'); }, on); };
const say = (t) => page.getByText(t).first().waitFor({ timeout: 8000 }), line = (t) => page.locator('#line', { hasText: t }).waitFor({ timeout: 8000 }), today = async () => { await page.evaluate(() => { location.hash = ''; }); }, shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const go = (hash) => page.evaluate((x) => { location.hash = x; }, hash), save = () => page.getByRole('button', { name: 'Sign and save' }).click();
const unsent = async () => (await phone('state')).ok.queue.filter((q) => q.state === 0);
const step = async (name, f) => { try { await f(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, '\n', e.message); await page.screenshot({ path: out + '/failed.png', timeout: 3000 }).catch(() => {}); console.log(e.stack.split('\n').filter((l) => l.includes('test.mjs')).join(), '\n', await page.locator('body').innerText()); console.log(wrong); process.exitCode = 1; await b.close(); process.exit(1); } };
const { herd, offered } = await service('info'); let goat;

await step('sign in needs a connection, then works', async () => {
  await service('off'); await page.goto(P + 'index.html'); await page.fill('#username', 'farm-officer'); await page.fill('#password', 'test only'); await shot('1-sign-in'); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await say('There is no connection. Connect to the internet to sign in.');
  await service('on'); await page.fill('#password', 'wrong'); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await page.locator('.err', { hasText: /\w/ }).waitFor(); await page.fill('#password', 'test only'); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await say('Demo Farm One'); await line('All records are sent'); await shot('2-today');
});
await step('no connection: register, vaccinate, weigh, give medicine, split, a death', async () => {
  await net(false); await line('No connection. You can keep working.'); await page.getByRole('link', { name: 'Register an animal' }).click(); await page.selectOption('#v-species', 'goat'); await page.locator('input[value=Female]').check({ force: true }); await page.fill('#v-breed', 'Kano Brown'); await shot('3-register'); await save(); await say('Saved on this phone'); await shot('4-saved');
  goat = (await phone('state')).ok.queue[0].record.d.code; const s = (c) => page.locator(`input[value="${c}"]`).check({ force: true });
  await go('#do-weigh'); await s(goat); await page.fill('#v-kg', '18.5'); await save(); await say('Saved on this phone');
  await go('#do-feed'); await s(goat); await s(herd); await page.fill('#v-feed', 'Hay'); await save(); await say('Saved on this phone');
  await go('#do-treat'); await s(goat); await page.fill('#v-medicine', 'Sample medicine'); await page.fill('#v-dose', '2 ml'); await page.fill('#v-days', '14'); await save(); await say('Saved on this phone');
  await go(`#do-died/${herd}`); await page.fill('#v-head', '41'); await page.fill('#v-why', 'Unknown'); await save(); await say('Only 40 are left'); await page.fill('#v-head', '2'); await save(); await say('Saved on this phone');
  await go(`#do-split/${herd}`); await page.fill('#v-head', '10'); await save(); await say('Saved on this phone');
  await go('#do-accept/H-TEST'); await save(); await say('Saved on this phone');
  assert.equal((await unsent()).length, 7); await line('7 records waiting to send'); await go('#animals'); await say('28 head'); await say('10 head'); await shot('5-animals'); await go('#queue'); await say('7 records waiting to send'); await shot('6-waiting');
  await go('#code-' + goat); await say('Not clear for slaughter'); await page.screenshot({ path: `${out}/9-animal.png`, fullPage: true }); await today(); assert.equal(await page.getByText('offered to you').count(), 0);
});
await step('records survive closing the app, and signing out is refused while they wait', async () => {
  await page.reload(); await line('7 records waiting to send'); await go('#people'); await page.locator('[data-out]').click(); await say('Some records are not sent yet');
});
await step('a phone-company page instead of the service loses nothing', async () => { await net(true); await service('portal'); await page.evaluate(() => phoneSays('online')); await page.waitForTimeout(2500); assert.equal((await unsent()).length, 7); });
await step('the answer is lost on the way: sending again records nothing twice', async () => {
  const before = (await service('events')).length; await service('lost'); await phone('start', 'sync', '', ''); assert.equal((await unsent()).length, 7); assert.equal((await service('events')).length, before + 7); await service('expire');
  await service('on'); { const r = await phone('job'); assert.equal(r, true, JSON.stringify([r, await phone('start', 'sync', '', ''), (await service('log')).slice(-14)])); } assert.equal((await service('events')).length, before + 7); assert.equal((await unsent()).length, 0);
  await today(); await page.evaluate(() => phoneSays('back')); await line('All records are sent'); await say('waiting').catch(() => {}); const e = (await service('events')).slice(-7); assert.deepEqual(e.map((x) => x.type), ['register', 'weigh', 'feed', 'treat', 'died', 'split', 'accept']); assert.ok(e.every((x, i) => !i || x.at >= e[i - 1].at));
  await go('#animals'); await say('28 head'); assert.equal(await page.locator('.mark').count(), 0); await today(); await shot('7-after');
});
await step('a refused record is explained and stays until it is read', async () => {
  await net(false); const s = (await phone('state')).ok, me = (await phone('cached', '/v1/me')).ok.roles.find((r) => r.role === 'officer'); assert.ok(s.now);
  for (const n of [1, 2]) await phone('record', 'offer', 'Hand over or sell', '', me.org_id, 'officer', JSON.stringify({ ref: 'H-X' + n, animals: [goat], to_org: me.org_id, to_location: me.org_id }));
  await net(true); await say('Nothing was saved online.'); await shot('8-refused'); await page.reload(); await say('Nothing was saved online.'); for (let i = 0; i < 8 && await page.locator('[data-seen]').count(); i++) { const n = await page.locator('[data-seen]').count(); await page.locator('[data-seen]').first().click(); await page.waitForFunction((k) => document.querySelectorAll('[data-seen]').length < k, n); }
  assert.equal((await phone('state')).ok.queue.length, 0);
});
await step('a label that cannot be drawn does not hide the animal', async () => {
  await page.evaluate(() => { window.kept = window.qrcode; window.qrcode = () => { throw 'glog(0)'; }; }); await go('#code-' + goat); await say('could not draw the square'); await say('Kano Brown'); await page.evaluate(() => { window.qrcode = window.kept; }); await today();
});
await step('an ended session keeps the records and asks for the password', async () => {
  await net(false); await go('#do-weigh/' + goat); await page.fill('#v-kg', '19'); await save(); await say('Saved on this phone'); await service('expireall'); await net(true); await line('Sign in again'); assert.equal((await unsent()).length, 1);
  await page.locator('#line').click(); await page.fill('#password', 'test only'); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await line('All records are sent'); assert.equal((await service('events')).at(-1).d.kg, 19);
});
await step('14 days without a connection: recording works, approving waits', async () => {
  await net(false); await phone('skip', 15 * 864e5); await page.reload(); await say('has not reached the service for 15 days'); await go('#do-weigh/' + goat); await page.fill('#v-kg', '20'); await save(); await say('Saved on this phone'); await phone('skip', 2 * 864e5); await today(); await say('Animals last updated'); await page.reload(); await line('for 2 days');
  // Bring the clock back, as the phone's real clock would be right.
  await phone('skip', -17 * 864e5); await phone('restart');
});
await step('a second person, and a vet sees the farm\'s work', async () => {
  await go('#people'); await page.locator('[data-add]').click(); await net(true); await page.fill('#username', 'vet'); await page.fill('#password', 'test only'); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await say('Approve Sample medicine'); await shot('9-vet'); await page.getByText('Approve Sample medicine').click(); await save(); await say('Saved on this phone'); await line('All records are sent'); assert.equal((await service('events')).at(-1).type, 'approve');
});
await step('a phone cancelled by the administrator is cleared', async () => { await service('cancel'); await page.evaluate(() => sync2 = 1).catch(() => {}); const r = await phone('start', 'sync', '', ''); assert.match(r.error, /cancelled/); assert.equal((await phone('state')).ok.people.some((p) => p.username === 'vet'), false); });
assert.deepEqual(wrong.filter((w) => !/ERR_|Failed to load/.test(w)), []); console.log('all passed'); await b.close();
