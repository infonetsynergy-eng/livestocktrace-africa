// A local copy of the service with invented people, for testing the app. Never touches the live one.
// Usage, from the folder that holds the backend's api/ (see its README): DATABASE_URL=... node service.ts 8801
import { createServer } from "node:http"; import { pathToFileURL } from "node:url";
const at = (f: string) => import(pathToFileURL(process.cwd() + "/" + f).href), postgres = (await at("node_modules/postgres/src/index.js")).default, { makeApp } = await at("api/app.ts"), { ago, world } = await at("api/sample.ts"), { newCode } = await at("api/phone.ts");
const sql = postgres(process.env.DATABASE_URL!, { onnotice: () => {} }), tokens = new Map<string, string>(), renewals = new Map<string, string>(), names = new Map<string, string>();
const session = (user: string) => { const token = crypto.randomUUID(), refresh = crypto.randomUUID(); tokens.set(token, user); renewals.set(refresh, user); return { token, refresh, expires_in: 3600, user }; };
const auth = { signIn: async (email: string, password: string) => { const u = names.get(email.split("@")[0]); return u && password === "test only" ? session(u) : null; }, renew: async (r: string) => { const u = renewals.get(r); renewals.delete(r); return u ? session(u) : null; }, signOut: async () => {}, save: async () => {}, remove: async () => {} };
const plain = makeApp({ sql, whoIs: async (t: string) => t, jobKey: "k", auth }), app = makeApp({ sql, whoIs: async (t: string) => tokens.get(t) ?? null, jobKey: "k", auth });
const w = await world(sql, plain), c = await w.chain("NG", "Kano", "One"), o = await w.chain("NG", "Kaduna", "Two");
const herd = newCode(), offered = newCode(); await w.ok(c.officer, "register", ago(9), { code: herd, species: "goat", breed: "Red Sokoto", location: c.farm.at, group: true, head: 40 }); await w.ok(o.officer, "register", ago(8), { code: offered, species: "cattle", breed: "White Fulani", sex: "Female", location: o.farm.at });
await w.ok(o.officer, "offer", ago(1), { ref: "H-TEST", animals: [offered], to_org: c.farm.id, to_location: c.farm.at, ownership: true });
for (const [n, p] of Object.entries({ "farm-officer": c.officer, "farm-manager": c.manager, vet: c.vet, "other-officer": o.officer }) as [string, { user: string }][]) { names.set(n, p.user); await sql`update lt.app_user set username = ${n} where id = ${p.user}`; }
let mode = "on"; const log: string[] = [];
createServer(async (q, r) => {
  if (q.url!.startsWith("/test/")) { const m = q.url!.slice(6); if (m === "log") { r.end(JSON.stringify(log)); return; } if (m === "expire") tokens.clear(); else if (m === "expireall") { tokens.clear(); renewals.clear(); } else if (m === "events") { r.end(JSON.stringify(await sql`select type, at, d, warnings from lt.event order by seq`)); return; } else if (m === "cancel") await sql`update lt.device set cancelled_at = now() where label like 'LivestockTrace app%'`; else if (m === "info") { r.end(JSON.stringify({ herd, offered })); return; } else mode = m; r.end("{}"); return; }
  const body: Buffer[] = []; for await (const b of q) body.push(b as Buffer); log.push(`${q.method} ${q.url}`);
  if (mode === "off") return void q.socket.destroy();
  if (mode === "portal") { r.writeHead(200, { "content-type": "text/html" }); return void r.end("<html>Buy data</html>"); }
  const a = await app(new Request("http://x" + q.url, { method: q.method, headers: q.headers as Record<string, string>, body: body.length ? Buffer.concat(body) : undefined }));
  if (mode === "lost" && q.url!.includes("events/batch")) return void q.socket.destroy();  // saved, but the answer never arrives
  r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(await a.text());
}).listen(Number(process.argv[2]), "127.0.0.1", () => console.log("ready"));
