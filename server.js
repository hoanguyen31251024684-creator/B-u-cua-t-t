// Máy chủ game Bầu Cua Tết: phục vụ trang web + đồng bộ thời gian thực bằng Socket.IO
'use strict';
const path = require('path');
const os = require('os');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const G = require('./game');

const PORT = process.env.PORT || 3000;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.get('/play', (req, res) => res.sendFile(path.join(__dirname, 'public', 'play.html')));
app.get('/healthz', (req, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e4 });

const rooms = new Map(); // code -> room
const conns = new Map(); // `${code}:${token}` -> số kết nối đang mở

function newCode() {
  for (let i = 0; i < 1000; i++) {
    const c = String(1000 + Math.floor(Math.random() * 9000));
    if (!rooms.has(c)) return c;
  }
  throw new Error('Hết mã bàn');
}

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) return a.address;
  }
  return null;
}

// Địa chỉ cho điện thoại quét. Nếu màn hình chính mở bằng localhost thì đổi sang IP mạng LAN.
function joinUrl(origin, code) {
  let base = PUBLIC_URL;
  if (!base) {
    try {
      const u = new URL(origin);
      if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) {
        const ip = lanAddress();
        if (ip) u.hostname = ip;
      }
      base = u.origin;
    } catch {
      base = '';
    }
  }
  return `${base}/play?ban=${code}`;
}

function broadcast(room) {
  room.touched = Date.now();
  const ids = io.sockets.adapter.rooms.get(room.code);
  if (!ids) return;
  for (const sid of ids) {
    const s = io.sockets.sockets.get(sid);
    if (!s) continue;
    if (s.data.kind === 'host') s.emit('state', { view: G.view(room, null) });
    else {
      const me = room.players.find((p) => p.token === s.data.token);
      s.emit('state', { view: G.view(room, me && me.id), me: me ? me.id : null });
    }
  }
}

async function sendQr(socket, room, origin) {
  const url = joinUrl(origin, room.code);
  const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 440, color: { dark: '#5A2A22', light: '#FFFFFF' } });
  socket.emit('qr', { url, dataUrl });
}

function setConnected(room, token, delta) {
  const key = `${room.code}:${token}`;
  const n = Math.max(0, (conns.get(key) || 0) + delta);
  if (n) conns.set(key, n);
  else conns.delete(key);
  const p = room.players.find((x) => x.token === token);
  if (p) p.connected = n > 0;
}

const reply = (ack, res) => typeof ack === 'function' && ack(res);
const isStr = (v, max = 200) => typeof v === 'string' && v.length <= max;

io.on('connection', (socket) => {
  // ---------- Màn hình chính ----------
  socket.on('host:create', async ({ origin } = {}, ack) => {
    const room = G.newRoom(newCode());
    rooms.set(room.code, room);
    socket.data = { kind: 'host', code: room.code };
    socket.join(room.code);
    reply(ack, { ok: true, code: room.code, hostKey: room.hostKey });
    await sendQr(socket, room, origin);
    broadcast(room);
  });

  socket.on('host:resume', async ({ code, hostKey, origin } = {}, ack) => {
    const room = rooms.get(String(code));
    if (!room || room.hostKey !== hostKey) return reply(ack, { error: 'Không tìm thấy bàn cũ.' });
    socket.data = { kind: 'host', code: room.code };
    socket.join(room.code);
    reply(ack, { ok: true, code: room.code });
    await sendQr(socket, room, origin);
    broadcast(room);
  });

  const hostAction = (name, fn) =>
    socket.on(name, (arg, ack) => {
      if (typeof arg === 'function') [ack, arg] = [arg, {}];
      const room = socket.data && socket.data.kind === 'host' && rooms.get(socket.data.code);
      if (!room) return reply(ack, { error: 'Mất kết nối với bàn.' });
      const res = fn(room, arg || {});
      reply(ack, res);
      if (res && res.ok) broadcast(room);
    });
  hostAction('host:start', (r) => G.startRound(r));
  hostAction('host:play', (r) => G.play(r));
  hostAction('host:skip', (r) => G.skipTurn(r));
  hostAction('host:finish', (r) => G.finish(r));
  hostAction('host:reset', (r) => G.resetGame(r));
  hostAction('host:remove', (r, { id }) => G.removePlayer(r, String(id)));

  // ---------- Điện thoại ----------
  function bindPlayer(room, token) {
    if (socket.data && socket.data.kind === 'player' && socket.data.token === token && socket.data.code === room.code) return;
    if (socket.data && socket.data.kind === 'player') {
      const old = rooms.get(socket.data.code);
      if (old) setConnected(old, socket.data.token, -1);
      socket.leave(socket.data.code);
    }
    socket.data = { kind: 'player', code: room.code, token };
    socket.join(room.code);
    setConnected(room, token, +1);
  }

  socket.on('player:hello', ({ code, token } = {}, ack) => {
    if (!isStr(code, 10) || !isStr(token, 80)) return reply(ack, { status: 'noRoom' });
    const room = rooms.get(code);
    if (!room) return reply(ack, { status: 'noRoom' });
    bindPlayer(room, token);
    const me = room.players.find((p) => p.token === token);
    reply(ack, { status: me ? 'inRoom' : G.view(room).canJoin ? 'canJoin' : 'cannotJoin' });
    broadcast(room);
  });

  socket.on('player:join', ({ code, token, name, role, capital } = {}, ack) => {
    if (!isStr(code, 10) || !isStr(token, 80) || !isStr(name, 60)) return reply(ack, { error: 'Dữ liệu không hợp lệ.' });
    const room = rooms.get(code);
    if (!room) return reply(ack, { error: 'Bàn không còn tồn tại. Hãy quét lại mã trên màn hình chính.' });
    bindPlayer(room, token);
    const res = G.join(room, token, { name, role, capital });
    reply(ack, res);
    if (res.ok) broadcast(room);
  });

  const playerAction = (name, fn) =>
    socket.on(name, (arg, ack) => {
      const d = socket.data || {};
      const room = d.kind === 'player' && rooms.get(d.code);
      const me = room && room.players.find((p) => p.token === d.token);
      if (!me) return reply(ack, { error: 'Bạn chưa vào bàn.' });
      const res = fn(room, me, arg || {});
      reply(ack, res);
      if (res && res.ok) broadcast(room);
    });
  playerAction('player:bet', (r, me, { animal, amount }) => G.placeBet(r, me.id, { animal, amount }));
  playerAction('player:dealer', (r, me, { animal }) => G.dealerPick(r, me.id, animal));

  socket.on('disconnect', () => {
    const d = socket.data || {};
    const room = rooms.get(d.code);
    if (!room) return;
    if (d.kind === 'player') {
      setConnected(room, d.token, -1);
      broadcast(room);
    }
  });
});

// Dọn các bàn không dùng quá 12 tiếng
setInterval(() => {
  const cutoff = Date.now() - 12 * 3600 * 1000;
  for (const [code, r] of rooms) if (r.touched < cutoff) rooms.delete(code);
}, 3600 * 1000).unref();

server.listen(PORT, () => {
  const ip = lanAddress();
  console.log('\n  Game Bầu Cua Tết đang chạy!');
  console.log(`  Mở màn hình chính:  http://localhost:${PORT}`);
  if (ip) console.log(`  (cùng mạng Wi-Fi:   http://${ip}:${PORT})`);
  console.log('');
});
