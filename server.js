const http = require("http"), fs = require("fs"), path = require("path");
const { WebSocketServer } = require("ws");
const createGame = require("./sim");
const games = { normal: createGame(false), hard: createGame(true) };
const page = path.join(__dirname, "index.html");
const server = http.createServer((q, r) => {
  fs.readFile(page, (err, d) => {
    if (err) { r.writeHead(500); r.end("xəta"); return; }
    r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); r.end(d);
  });
});
const wss = new WebSocketServer({ server });
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const members = g => [...wss.clients].filter(c => c.game === g && c.readyState === 1);
wss.on("connection", ws => {
  ws.on("message", raw => {
    let m; try { m = JSON.parse(raw); } catch (_) { return; }
    if (!ws.game) {
      if (m.t !== "hi") return;
      const g = games[m.mode === "hard" ? "hard" : "normal"];
      const e = g.join(ws);
      if (!e) { send(ws, { t: "x" }); ws.close(); return; }
      ws.game = g; ws.slot = e;
      g.names[e.id - 1] = String(m.name || "").slice(0, 12) || g.names[e.id - 1];
      send(ws, Object.assign({ t: "w", slot: e.id, names: g.names }, g.fullMsg()));
      members(g).forEach(c => send(c, { t: "n", n: g.names }));
      return;
    }
    if (m.t === "i") { const e = ws.slot; e.des = typeof m.a === "number" ? m.a : null; e.tr = Math.max(2, Math.min(14, +m.r || 3.8)); }
  });
  ws.on("close", () => {
    const g = ws.game;
    if (g && ws.slot.conn === ws) { g.leave(ws.slot); members(g).forEach(c => send(c, { t: "n", n: g.names })); }
  });
});
let last = Date.now(), n = 0;
setInterval(() => {
  const now = Date.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; n++;
  for (const g of Object.values(games)) {
    const ms = members(g);
    if (!ms.length) continue;
    g.tick(dt);
    if (n % 2 === 0) { const s = JSON.stringify(g.snapMsg()); ms.forEach(c => c.send(s)); }
  }
}, 25);
server.listen(process.env.PORT || 3000, () => console.log("Oyun işləyir"));
