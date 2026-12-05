// I . BET . IA - online multiplayer server. No npm packages needed: run "node server.js".
// Every room runs the game rules from index.html inside its own sandbox, so the SERVER decides
// all results, and each player only receives their own cards.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const PORT = process.env.PORT || 3000;
const HTML = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const SCRIPT = HTML.match(/<script>([\s\S]*)<\/script>/)[1].replace(/const IMG=\{[\s\S]*?\};\nconst COL=/, 'const IMG={};\nconst COL=');
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub), apply: () => stub, set: () => true });
const STK = ['😂','🤣','😭','😡','😎','😱','🔥','💀','👏','🤝','🙏','😈','💰','😴','🤔','❤️'];
let ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
// For voice chat across different networks a TURN relay is needed. Set ONE of these on your host:
//   TURN_API_KEY = your free Open Relay (metered.ca) API key      or      ICE_SERVERS = a JSON list of ICE servers
async function loadIce() {
  try {
    if (process.env.ICE_SERVERS) ICE = JSON.parse(process.env.ICE_SERVERS);
    else if (process.env.TURN_API_KEY) {
      const r = await fetch('https://openrelayproject.metered.ca/api/v1/turn/credentials?apiKey=' + encodeURIComponent(process.env.TURN_API_KEY));
      const j = await r.json();
      if (Array.isArray(j) && j.length) ICE = [{ urls: 'stun:stun.l.google.com:19302' }].concat(j);
    }
  } catch (e) { console.error('ICE setup failed:', e.message); }
}
loadIce(); setInterval(loadIce, 6 * 60 * 60 * 1000);
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const rooms = new Map(), pids = new Map(), conns = new Set();

const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.end('ok'); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(HTML);
});

// ---- minimal WebSocket (RFC 6455) ----
server.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) { sock.destroy(); return; }
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  const c = { sock, buf: Buffer.alloc(0), pid: null, room: null, n: 0, t: Date.now() };
  conns.add(c);
  sock.on('data', d => { c.buf = Buffer.concat([c.buf, d]); if (c.buf.length > 300000) { sock.destroy(); return; } parse(c); });
  sock.on('close', () => onClose(c));
  sock.on('error', () => {});
});
function frame(sock, op, pl) {
  const len = pl.length; let h;
  if (len < 126) h = Buffer.from([128 | op, len]);
  else if (len < 65536) { h = Buffer.alloc(4); h[0] = 128 | op; h[1] = 126; h.writeUInt16BE(len, 2); }
  else { h = Buffer.alloc(10); h[0] = 128 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(len), 2); }
  if (!sock.destroyed) sock.write(Buffer.concat([h, pl]));
}
const send = (c, o) => frame(c.sock, 1, Buffer.from(JSON.stringify(o)));
function parse(c) {
  for (;;) {
    const b = c.buf; if (b.length < 2) return;
    const op = b[0] & 15, masked = b[1] & 128; let len = b[1] & 127, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
    if (!masked || len > 65536) { c.sock.destroy(); return; }
    if (b.length < off + 4 + len) return;
    const mk = b.slice(off, off + 4), pl = Buffer.from(b.slice(off + 4, off + 4 + len));
    for (let i = 0; i < len; i++) pl[i] ^= mk[i & 3];
    c.buf = b.slice(off + 4 + len);
    if (op === 8) { c.sock.end(); return; }
    if (op === 9) { frame(c.sock, 10, pl); continue; }
    if (op === 1) onMsg(c, pl.toString());
  }
}
setInterval(() => conns.forEach(c => frame(c.sock, 9, Buffer.alloc(0))), 25000);

// ---- rooms ----
function run(room, code) { try { return vm.runInContext(code, room.ctx); } catch (e) { console.error('room error', room.code, e.message); } }
function makeRoom(code, hostPid, sc, mb, duel) {
  const room = { code, ctx: null, socks: new Map(), hb: null, idle: null, max: duel ? 2 : 8 };
  const L = {};
  const sandbox = {
    document: stub, window: stub, navigator: stub, setTimeout, clearTimeout, setInterval() { return 0; }, clearInterval, Date, Math, JSON, Promise, console, __L: L,
    __out(topic, data) {
      if (topic === 'state') room.socks.forEach(c => send(c, { t: 'm', topic: 'state', data }));
      else if (topic === 'hand') room.socks.forEach((c, pid) => send(c, { t: 'm', topic: 'hand', data: { h: { [pid]: (data.h && data.h[pid]) || [] } } }));
    }
  };
  room.ctx = vm.createContext(sandbox);
  vm.runInContext(SCRIPT, room.ctx);
  vm.runInContext('draw=function(){};room={emit(t,d){__out(t,d);return Promise.resolve()},on(t,f){(__L[t]=__L[t]||[]).push(f)}};host=true;bots=false;COINS=' + sc + ';MAXB=' + mb + ';me=' + JSON.stringify(hostPid) + ';hostId=me;newH();wire();' + (duel ? 'H.duel=true;' : ''), room.ctx);
  room.hb = setInterval(() => { room.tick = (room.tick || 0) + 1; if (room.tick % 3 === 0 || run(room, 'H.pl.some(p=>p.away||p.sbd)')) run(room, 'pub()'); }, 1000);
  return room;
}
function deliver(room, topic, pid, data) {
  (room.ctx.__L[topic] || []).forEach(f => { try { f({ peer: pid, sameTab: false, isMe: false, data, topic }); } catch (e) { console.error('deliver', e.message); } });
}
function onMsg(c, txt) {
  if (++c.n > 150 && Date.now() - c.t < 1000) { c.sock.destroy(); return; }
  if (Date.now() - c.t > 1000) { c.t = Date.now(); c.n = 0; }
  let m; try { m = JSON.parse(txt); } catch (_) { return; }
  if (!c.pid) {
    if (m.t !== 'enter' || !/^[a-f0-9]{32}$/.test(m.token || '')) { send(c, { t: 'err', msg: 'Bad request.' }); return; }
    if (pids.size > 50000) pids.clear();
    let pid = pids.get(m.token); if (!pid) { pid = crypto.randomBytes(5).toString('hex'); pids.set(m.token, pid); }
    let room;
    if (m.mode === 'new') {
      if (rooms.size >= 500) { send(c, { t: 'err', msg: 'Server is full. Try again later.' }); return; }
      let code; do { code = Array.from({ length: 5 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join(''); } while (rooms.has(code));
      const sc = [7, 10, 14].includes(+m.sc) ? +m.sc : 10, mb = [3, 6, 10].includes(+m.mb) ? +m.mb : 6;
      room = makeRoom(code, pid, sc, mb, !!m.duel); rooms.set(code, room);
    } else {
      room = rooms.get(String(m.code || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
      if (!room) { send(c, { t: 'err', msg: 'Room not found. Check the code.' }); return; }
      if (room.socks.size >= room.max && !room.socks.has(pid)) { send(c, { t: 'err', msg: room.max === 2 ? 'This Solo Kings (1 v 1) room is full.' : 'Room is full.' }); return; }
    }
    const old = room.socks.get(pid); if (old && old !== c) { old.pid = null; old.sock.destroy(); }
    c.pid = pid; c.room = room; room.socks.set(pid, c);
    clearTimeout(room.idle);
    if (room.goneT && room.goneT[pid]) clearTimeout(room.goneT[pid]);
    send(c, { t: 'welcome', id: pid, code: room.code, ice: ICE });
    run(room, 'back(' + JSON.stringify(pid) + ')');
    run(room, 'pub()');
    return;
  }
  if (m.t === 'ping') { send(c, { t: 'pong' }); return; }
  if (m.t === 'm' && (m.topic === 'join' || m.topic === 'act') && c.room) deliver(c.room, m.topic, c.pid, m.data);
  else if (m.t === 'sig' && c.room && typeof m.to === 'string' && JSON.stringify(m.data || {}).length < 20000) { const t = c.room.socks.get(m.to); if (t) send(t, { t: 'sig', from: c.pid, data: m.data }); }
  else if (m.t === 'chat' && c.room) {
    const now = Date.now(); if (now - (c.lastChat || 0) < 600) return; c.lastChat = now;
    const k = m.k === 's' ? 's' : 't', v = String(m.v || '').slice(0, 120).trim();
    if (!v || (k === 's' && !STK.includes(v))) return;
    const n = String(run(c.room, '(PL(' + JSON.stringify(c.pid) + ')||{}).n') || 'Guest');
    c.room.socks.forEach(sc => send(sc, { t: 'chat', from: c.pid, n, k, v }));
  }
  else if (m.t === 'leave' && c.room) { const room = c.room, pid = c.pid; leave(room, pid, c, true); c.pid = null; c.sock.end(); }
}
// a player left (closed the page, lost connection, or pressed Leave)
function leave(room, pid, c, now) {
  if (room.socks.get(pid) === c) room.socks.delete(pid);
  if (room.socks.size && run(room, 'me') === pid) { const next = room.socks.keys().next().value; run(room, 'me=' + JSON.stringify(next) + ';hostId=me;pub()'); }
  if (!room.socks.size) room.idle = setTimeout(() => { clearInterval(room.hb); rooms.delete(room.code); }, 10 * 60 * 1000);
  room.goneT = room.goneT || {}; clearTimeout(room.goneT[pid]);
  const go = () => { if (!room.socks.has(pid)) run(room, 'gone(' + JSON.stringify(pid) + ')'); };
  if (now) go(); else room.goneT[pid] = setTimeout(go, 4000);   // short grace for connection blips
}
function onClose(c) {
  conns.delete(c);
  const room = c.room; if (!room || !c.pid || room.socks.get(c.pid) !== c) return;
  leave(room, c.pid, c, false);
}
server.listen(PORT, () => console.log('I . BET . IA server running on port ' + PORT));
