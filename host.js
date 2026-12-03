// Màn hình chính (laptop / TV)
'use strict';
const socket = io();
const stage = document.getElementById('stage');
let V = null; // trạng thái mới nhất từ máy chủ
let qr = null; // { url, dataUrl }
let seenRoll = null; // rollId đã xem hiệu ứng lắc
let rolling = null; // timer khi đang lắc

// ---------- co giãn khung 1280×720 vừa màn hình ----------
function fit() {
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.setProperty('--s', s);
}
window.addEventListener('resize', fit);
fit();

// ---------- lưu bàn để tải lại trang không mất ván ----------
const store = {
  get() { try { return JSON.parse(localStorage.getItem('bc_host') || 'null'); } catch { return null; } },
  set(v) { try { localStorage.setItem('bc_host', JSON.stringify(v)); } catch {} },
};

function openRoom() {
  const saved = store.get();
  const origin = location.origin;
  const create = () => socket.emit('host:create', { origin }, (res) => res.ok && store.set({ code: res.code, hostKey: res.hostKey }));
  if (saved && saved.code) socket.emit('host:resume', { ...saved, origin }, (res) => { if (!res.ok) create(); });
  else create();
}
socket.on('connect', () => { document.body.classList.remove('offline'); openRoom(); });
socket.on('disconnect', () => document.body.classList.add('offline'));
socket.on('qr', (q) => { qr = q; render(); });
socket.on('state', ({ view }) => {
  const first = !V;
  V = view;
  if (first) seenRoll = V.rollId; // tải lại trang thì không lắc lại ván cũ
  render();
});

function act(name, arg) {
  socket.emit(name, arg || {}, (res) => { if (res && res.error) toast(res.error); });
}
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
stage.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  act(b.dataset.act, b.dataset.id ? { id: b.dataset.id } : null);
});

// ---------- dữ liệu tiện dụng ----------
const banker = () => V.players.find((p) => p.role === 'banker');
const bettors = () => V.players.filter((p) => p.role === 'bettor');
const active = () => bettors().filter((p) => !p.eliminated);
const offTag = (p) => (p.connected ? '' : ' <span class="off">· mất kết nối</span>');

function header(extra) {
  return `<div class="row rel" style="justify-content:space-between">
    <div class="row" style="gap:18px">
      <div class="title" style="font-size:40px">BẦU CUA TẾT</div>${extra || ''}
    </div>${bankerPill()}</div>`;
}
function bankerPill() {
  const b = banker();
  if (!b) return '';
  return `<div class="row card-olive" style="gap:12px;border-radius:999px;padding:6px 18px">
    <span class="tag-olive">NHÀ CÁI</span><span class="display" style="font-size:22px">${esc(b.name)}</span>
    <span style="font-size:18px;font-weight:700">${fmt(b.balance)}đ</span>${offTag(b)}</div>`;
}

// ---------- 1. Sảnh chờ ----------
function lobby() {
  const b = banker();
  const list = bettors();
  const between = V.phase === 'result';
  const slots = [];
  for (let i = 0; i < 4; i++) {
    const p = list[i];
    slots.push(p
      ? `<div class="card h-slot" style="border-radius:18px">
          <div class="row" style="justify-content:space-between"><span class="lbl">CON BẠC ${i + 1}</span>${!p.connected ? `<button class="mini-btn" data-act="host:remove" data-id="${esc(p.id)}">Xoá</button>` : ''}</div>
          <div class="display" style="font-size:26px">${esc(p.name)}</div>
          <div style="font-size:17px">Vốn ${fmt(p.balance)}đ${offTag(p)}</div></div>`
      : `<div class="h-slot empty"><div class="lbl">CON BẠC ${i + 1}</div><div style="font-size:17px">Đang chờ người vào…</div></div>`);
  }
  const ready = b && active().length > 0;
  const hint = !b ? 'Cần 1 nhà cái để bắt đầu.' : !active().length ? 'Cần ít nhất 1 con bạc để bắt đầu.' : 'Cần 1 nhà cái và ít nhất 1 con bạc. Người mới chỉ vào được giữa hai ván.';
  return `<div class="screen" style="padding:40px 56px;gap:22px">
    <div class="frame"></div>
    ${deco(IMG.canh, 'right:0;top:0;width:420px;height:280px')}
    ${deco(IMG.mai, 'left:470px;top:30px;width:34px;height:34px')}
    ${deco(IMG.dao, 'left:30px;bottom:26px;width:30px;height:30px')}
    <div class="col rel" style="gap:6px">
      <div class="title" style="font-size:56px">BẦU CUA TẾT</div>
      <div class="row" style="gap:8px">
        ${ANIMALS.map((a) => `<img src="${A[a.id].img}" alt="${a.name}" style="width:46px;height:46px;border-radius:12px;background:#fff;border:2px solid var(--tan)">`).join('')}
        <span class="muted" style="font-size:17px;margin-left:8px">Bầu · Cua · Tôm · Cá · Gà · Nai</span>
      </div>
    </div>
    <div class="row rel" style="gap:36px;flex-grow:1;align-items:stretch">
      <div class="card-pink col rel" style="width:380px;border-radius:24px;padding:24px;align-items:center;gap:14px">
        ${deco(IMG.lixi, 'left:-18px;bottom:-14px;width:56px;height:84px;transform:rotate(-12deg)')}
        ${deco(IMG.lixi, 'right:-16px;top:70px;width:44px;height:66px;transform:rotate(14deg)')}
        <div class="display" style="font-size:28px;white-space:nowrap">Quét mã để vào bàn</div>
        <div style="width:250px;height:250px;background:#fff;border:3px solid var(--coral);border-radius:18px;padding:12px">
          ${qr ? `<img src="${qr.dataUrl}" alt="Mã QR vào bàn ${esc(V.code)}" style="width:220px;height:220px">` : ''}
        </div>
        <div style="font-size:18px">Mã bàn: <span style="font-weight:700;color:var(--title);letter-spacing:3px">${esc(V.code)}</span></div>
        <div style="font-size:12px;color:var(--muted);text-align:center;word-break:break-all">${qr ? esc(qr.url) : ''}</div>
      </div>
      <div class="col grow" style="gap:12px">
        <div class="display" style="font-size:28px">${between ? 'Người chơi trong bàn · giữa hai ván' : 'Người chơi trong bàn'}</div>
        ${b ? `<div class="row card-olive" style="gap:16px;border-radius:18px;padding:12px 20px">
            <span class="tag-olive" style="font-size:13px;padding:4px 12px">NHÀ CÁI</span>
            <span class="display grow" style="font-size:28px">${esc(b.name)}${offTag(b)}</span>
            ${!b.connected ? `<button class="mini-btn" data-act="host:remove" data-id="${esc(b.id)}">Xoá</button>` : ''}
            <span style="font-size:22px;font-weight:700">${fmt(b.balance)}đ</span></div>`
          : `<div class="h-slot empty" style="min-height:64px"><div class="lbl">NHÀ CÁI</div><div style="font-size:17px">Đang chờ người vào…</div></div>`}
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${slots.join('')}</div>
        <div class="row" style="gap:16px;margin-top:auto">
          <img src="${IMG.chung}" alt="" style="width:68px;height:68px">
          <img src="${IMG.tet}" alt="" style="width:96px;height:60px">
          <div class="grow" style="font-size:15px;color:var(--muted)">${hint}</div>
          <button class="btn" style="font-size:28px;min-height:64px" data-act="host:start" ${ready ? '' : 'disabled'}>Bắt đầu ván ${V.round + 1}</button>
        </div>
      </div>
    </div></div>`;
}

// ---------- 2. Đang đặt cược ----------
function betting() {
  const tiles = ANIMALS.map((a) => {
    const on = active().filter((p) => p.bet && p.bet.animal === a.id);
    return `<div class="tile ${on.length ? 'has' : ''}">
      <img src="${A[a.id].img}" alt="" style="width:${on.length > 2 ? 120 : 150}px;height:${on.length > 2 ? 120 : 150}px;object-fit:contain">
      <div class="nm">${A[a.id].NAME}</div>
      <div class="chips">${on.map((p) => `<span class="chip">${esc(p.name)} · ${fmt(p.bet.amount)}</span>`).join('')}</div></div>`;
  }).join('');
  const b = banker();
  const turns = active().map((p, i) => {
    const now = V.turnId === p.id;
    let st = '<span class="muted" style="font-size:14px">Chờ lượt</span>';
    if (p.bet && p.bet.skipped) st = '<span class="muted" style="font-size:14px">Bỏ lượt</span>';
    else if (p.bet) st = `<span style="font-size:14px;font-weight:700;color:var(--olive-dark)">✓ ${A[p.bet.animal].name}</span>`;
    else if (now) st = p.connected
      ? '<span style="font-size:14px;font-weight:700;color:var(--minus)">Đang chọn…</span>'
      : '<button class="mini-btn" data-act="host:skip">Bỏ qua lượt</button>';
    return `<div class="turn ${now ? 'now' : ''}"><div class="col"><span style="font-weight:700;font-size:17px">${i + 1}. ${esc(p.name)}</span>
      <span style="font-size:13px;color:var(--muted)">Còn ${fmt(p.balance)}đ${offTag(p)}</span></div>${st}</div>`;
  }).join('');
  const dealerSt = V.phase === 'betting' ? 'Chờ con bạc' : V.phase === 'dealerPick' ? 'Đang chọn…' : 'Đã chọn (ẩn)';
  const note = V.phase === 'ready' ? 'Lựa chọn của nhà cái hiện ra sau khi bấm Play.' : V.phase === 'dealerPick' ? 'Chờ nhà cái chọn trên điện thoại.' : 'Con bạc lần lượt chọn trên điện thoại.';
  return `<div class="screen" style="padding:30px 40px;gap:16px">
    <div class="frame"></div>
    ${deco(IMG.dao, 'left:4px;top:4px;width:44px;height:44px')}
    ${deco(IMG.mai, 'right:4px;bottom:4px;width:44px;height:44px')}
    ${header(`<div class="pill" style="font-size:18px">Ván ${V.round}</div><img src="${IMG.dao}" alt="" style="width:26px;height:26px"><img src="${IMG.mai}" alt="" style="width:22px;height:22px">`)}
    <div class="row rel" style="gap:22px;flex-grow:1;align-items:stretch;min-height:0">
      <div class="board grow">${tiles}</div>
      <div class="card-pink col rel" style="width:340px;border-radius:22px;padding:18px;gap:9px">
        ${deco(IMG.lixi, 'right:-10px;top:-18px;width:44px;height:66px;transform:rotate(12deg)')}
        <div class="display" style="font-size:24px">Lượt đặt cược</div>
        ${turns}
        <div class="row card-olive" style="justify-content:space-between;border-radius:12px;padding:9px 12px">
          <span style="font-weight:700;font-size:17px">Nhà cái · ${esc(b ? b.name : '')}${b ? offTag(b) : ''}</span>
          <span style="font-size:14px;font-weight:700;color:var(--olive-dark)">${dealerSt}</span></div>
        <div style="font-size:13px;color:var(--muted)">${note}</div>
        <button class="btn row" style="margin-top:auto;font-size:34px;min-height:76px;border-radius:18px;justify-content:center;gap:10px" data-act="host:play" ${V.phase === 'ready' ? '' : 'disabled'}>
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>PLAY</button>
      </div>
    </div></div>`;
}

// ---------- hiệu ứng lắc ----------
function rollingScreen() {
  return `<div class="screen" style="align-items:center;justify-content:center;gap:24px">
    <div class="frame"></div>
    ${deco(IMG.canh, 'right:0;top:0;width:390px;height:260px')}
    ${deco(IMG.canh, 'left:0;top:0;width:390px;height:260px;transform:scaleX(-1)')}
    <div class="title" style="font-size:44px">Đang lắc…</div>
    <div class="rolling" style="width:360px;height:360px;background:#fff;border:6px solid var(--coral);outline:3px solid var(--pink);outline-offset:6px;border-radius:32px;display:flex;align-items:center;justify-content:center">
      <img id="rollImg" src="${A.bau.img}" alt="" style="width:290px;height:290px;object-fit:contain"></div></div>`;
}

// ---------- 3. Kết quả ----------
function result() {
  const R = V.lastResult;
  const b = banker();
  const rows = R.lines.map((l) => {
    const cls = l.delta > 0 ? 'plus' : l.delta < 0 ? 'minus' : 'muted';
    const icon = l.animal ? `<img src="${A[l.animal].img}" alt="" style="width:48px;height:48px">` : '<div style="width:48px"></div>';
    return `<div class="line card">${icon}<div class="col grow">
      <span class="display" style="font-size:24px;line-height:1.1">${esc(l.name)}</span>
      <span style="font-size:15px">${l.animal ? `Chọn ${A[l.animal].name} · cược ${fmt(l.amount)} · ` : ''}${outcomeText(l, R.partial)}</span></div>
      <span class="amt ${cls}">${signed(l.delta)}</span></div>`;
  }).join('');
  const dCls = R.dealerDelta > 0 ? 'plus' : R.dealerDelta < 0 ? 'minus' : 'muted';
  const dealerRight = R.dealer === R.result;
  const over = !!V.gameOver;
  return `<div class="screen" style="padding:30px 40px;gap:16px">
    <div class="frame"></div>
    ${deco(IMG.canh, 'left:-60px;bottom:-40px;width:330px;height:220px;transform:scaleX(-1) rotate(180deg)')}
    <div class="row rel" style="justify-content:space-between">
      <div class="row" style="gap:18px"><div class="title" style="font-size:40px">BẦU CUA TẾT</div><div class="pill" style="font-size:18px">Ván ${R.round} · Kết quả</div></div>
      ${V.canJoin && qr ? `<div class="row" style="gap:10px;font-size:14px;color:var(--muted)">Người mới quét để vào ván sau<img src="${qr.dataUrl}" alt="Mã QR vào bàn" style="width:64px;height:64px;border:2px solid var(--tan);border-radius:8px"></div>` : ''}
    </div>
    <div class="row rel" style="gap:32px;flex-grow:1;align-items:stretch;min-height:0">
      <div class="col" style="width:420px;align-items:center;gap:12px">
        <div class="display" style="font-size:24px;letter-spacing:2px;color:var(--title)">CON VẬT XUẤT HIỆN</div>
        <div class="pop rel" style="width:350px;height:350px;background:#fff;border:6px solid var(--coral);outline:3px solid var(--pink);outline-offset:6px;border-radius:32px;display:flex;align-items:center;justify-content:center">
          ${deco(IMG.mai, 'left:-24px;top:-24px;width:52px;height:52px')}${deco(IMG.dao, 'right:-24px;top:-24px;width:52px;height:52px')}
          <img src="${A[R.result].img}" alt="${A[R.result].name}" style="width:290px;height:290px;object-fit:contain"></div>
        <div class="display" style="font-size:54px;line-height:1">${A[R.result].NAME}</div>
        <div class="row card-olive" style="gap:12px;padding:6px 16px">
          <img src="${A[R.dealer].img}" alt="" style="width:44px;height:44px;background:#fff;border-radius:10px">
          <span style="font-size:18px">Nhà cái chọn <b>${A[R.dealer].name}</b> · ${dealerRight ? 'đúng' : 'sai'}</span></div>
      </div>
      <div class="col grow" style="gap:10px">
        <div class="display" style="font-size:28px">Tính tiền ván này</div>
        ${rows}
        <div class="line card-olive"><div class="col grow">
          <span class="display" style="font-size:24px;line-height:1.1">Nhà cái · ${esc(b ? b.name : '')}</span>
          <span style="font-size:15px">Còn lại ${fmt(R.bankerBalance)}đ</span></div>
          <span class="amt ${dCls}">${signed(R.dealerDelta)}</span></div>
        ${R.partial ? '<div style="font-size:14px;color:var(--minus);font-weight:700">Nhà cái không đủ tiền: đã trả hết số còn lại, chia theo tỷ lệ tiền cược.</div>' : ''}
        <div class="row" style="justify-content:flex-end;gap:14px;margin-top:auto">
          <img src="${IMG.lixi}" alt="" style="width:36px;height:54px;transform:rotate(-10deg)">
          ${over ? '<button class="btn" data-act="host:finish">Xem người chiến thắng</button>'
                 : `<button class="btn" data-act="host:start" ${active().length ? '' : 'disabled'}>Ván tiếp theo</button>`}
        </div>
      </div>
    </div></div>`;
}

// ---------- 4. Kết thúc ----------
function ended() {
  const b = banker();
  const go = V.gameOver;
  const bankerWins = go.reason === 'allOut';
  const winners = go.winners;
  const top = bankerWins ? b.balance : Math.max(...bettors().map((p) => p.balance));
  const ranked = [...bettors()].sort((x, y) => y.balance - x.balance);
  const ranks = ranked.map((p, i) => `<div class="rank card"><span><b>${i + 1}.</b> ${esc(p.name)}</span>${p.eliminated ? '<span>Đã bị loại</span>' : `<b${winners.includes(p.name) ? ' style="color:var(--title)"' : ''}>${fmt(p.balance)}đ</b>`}</div>`).join('');
  return `<div class="screen" style="padding:40px 56px;gap:14px;align-items:center">
    <div class="frame"></div>
    ${deco(IMG.canh, 'right:0;top:0;width:390px;height:260px')}
    ${deco(IMG.canh, 'left:0;top:0;width:390px;height:260px;transform:scaleX(-1)')}
    ${deco(IMG.chung, 'left:60px;bottom:50px;width:120px;height:120px')}
    ${deco(IMG.tet, 'left:170px;bottom:40px;width:150px;height:94px')}
    ${deco(IMG.lixi, 'right:110px;bottom:60px;width:70px;height:105px;transform:rotate(-12deg)')}
    ${deco(IMG.lixi, 'right:50px;bottom:40px;width:60px;height:90px;transform:rotate(14deg)')}
    ${deco(IMG.mai, 'left:330px;top:150px;width:40px;height:40px')}
    ${deco(IMG.mai, 'right:320px;top:200px;width:32px;height:32px')}
    <div class="pill rel" style="font-size:18px;padding:6px 20px">${bankerWins ? 'Tất cả con bạc đã hết vốn · Game kết thúc' : `Nhà cái ${esc(b.name)} đã phá sản · Game kết thúc`}</div>
    <div class="title rel pop" style="font-size:84px">CHÚC MỪNG!</div>
    <div class="row rel" style="gap:24px;background:var(--coral);color:#fff;border-radius:28px;padding:16px 40px">
      <svg width="60" height="60" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5z"/><path d="M5 21h14"/></svg>
      <div class="col"><span style="font-size:18px;font-weight:700">${bankerWins ? 'NHÀ CÁI CHIẾN THẮNG' : winners.length > 1 ? 'ĐỒNG CHIẾN THẮNG' : 'NGƯỜI CHIẾN THẮNG'}</span>
        <span class="display" style="font-size:${winners.length > 1 ? 40 : 56}px;line-height:1">${winners.map(esc).join(' &amp; ')}</span></div>
      <div style="font-size:32px;font-weight:700;margin-left:16px">${fmt(top)}đ</div>
    </div>
    <div class="col rel" style="width:620px;gap:7px">
      <div style="font-size:15px;font-weight:700;color:var(--muted)">BẢNG XẾP HẠNG CUỐI</div>
      ${ranks}
      <div class="rank card-olive"><span>Nhà cái · ${esc(b.name)}</span><span>${fmt(b.balance)}đ</span></div>
    </div>
    <button class="btn rel" data-act="host:reset">Chơi game mới</button></div>`;
}

// ---------- vẽ màn hình ----------
function render() {
  if (!V) return;
  if (rolling) return; // đang lắc, chờ xong mới vẽ
  let html;
  if (V.phase === 'lobby') html = lobby();
  else if (V.phase === 'betting' || V.phase === 'dealerPick' || V.phase === 'ready') html = betting();
  else if (V.phase === 'result') {
    if (V.rollId !== seenRoll) return startRoll();
    html = result();
  } else if (V.phase === 'ended') html = ended();
  stage.innerHTML = html;
}

function startRoll() {
  seenRoll = V.rollId;
  stage.innerHTML = rollingScreen();
  const img = document.getElementById('rollImg');
  let i = 0;
  const spin = setInterval(() => { i = (i + 1) % 6; img.src = A[ANIMALS[i].id].img; }, 110);
  rolling = setTimeout(() => {
    clearInterval(spin);
    rolling = null;
    render();
  }, 2400);
}

// tải trước ảnh để lắc mượt
Object.values(A).forEach((a) => { const i = new Image(); i.src = a.img; });
