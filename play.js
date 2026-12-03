// Điện thoại người chơi
'use strict';
const app = document.getElementById('app');
const code = (new URLSearchParams(location.search).get('ban') || '').replace(/\D/g, '').slice(0, 6);

// Mã ngẫu nhiên lưu trên chính điện thoại này để vào lại khi mất mạng (không phải thông tin cá nhân)
const token = (() => {
  const make = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
  try {
    let t = localStorage.getItem('bc_token');
    if (!t) { t = make(); localStorage.setItem('bc_token', t); }
    return t;
  } catch { return make(); }
})();

const socket = io();
let status = null; // noRoom | canJoin | cannotJoin | inRoom
let V = null;
let meId = null;
let seenRoll = null;
let rolling = null;
let lastKey = '';
let lastRound = -1;
// trạng thái nhập liệu trên máy
const J = { name: '', role: 'bettor', cap: '300000', err: '', busy: false };
const B = { animal: null, amount: 10000, err: '', busy: false };
const D = { animal: null, err: '', busy: false };

function hello() {
  if (!code) { status = 'noRoom'; return render(); }
  socket.emit('player:hello', { code, token }, (res) => { status = res.status; render(); });
}
socket.on('connect', () => { document.body.classList.remove('offline'); hello(); });
socket.on('disconnect', () => document.body.classList.add('offline'));
socket.on('state', ({ view, me }) => {
  const first = !V;
  V = view;
  meId = me;
  if (first) seenRoll = V.rollId;
  if (V.round !== lastRound) {
    lastRound = V.round;
    B.animal = null; B.err = ''; D.animal = null; D.err = '';
  }
  render();
});

const myself = () => V && V.players.find((p) => p.id === meId);
const banker = () => V.players.find((p) => p.role === 'banker');
const bettors = () => V.players.filter((p) => p.role === 'bettor');
const active = () => bettors().filter((p) => !p.eliminated);

// ---------- các phần dùng chung ----------
function topBar(me, label) {
  const isB = me.role === 'banker';
  if (isB) return `<div class="row card-olive" style="justify-content:space-between;padding:10px 14px">
      <div class="col" style="align-items:flex-start;gap:2px"><span class="tag-olive" style="font-size:11px">${label}</span>
      <span class="big" style="font-size:26px;line-height:1.1">${esc(me.name)}</span></div>
      <div style="text-align:right"><div style="font-size:12px">Vốn hiện có</div><div style="font-weight:700;font-size:18px">${fmt(me.balance)}đ</div></div></div>`;
  return `<div class="row" style="justify-content:space-between">
      <div class="col"><span style="font-size:12px;font-weight:700;color:var(--minus)">${label}</span>
      <span class="big" style="font-size:26px;line-height:1.1">${esc(me.name)}</span></div>
      <div class="row card" style="gap:8px;border-radius:12px;padding:6px 12px">
        <img src="${IMG.lixi}" alt="" style="width:22px;height:33px">
        <div style="text-align:right"><div style="font-size:12px;color:var(--muted)">Vốn hiện có</div><div style="font-weight:700;font-size:18px">${fmt(me.balance)}đ</div></div></div></div>`;
}
const roleLabel = (me) => (me.role === 'banker' ? 'NHÀ CÁI' : 'CON BẠC') + (V.round ? ` · VÁN ${V.round}` : '');

function miniBoard() {
  return `<div class="grid6">${ANIMALS.map((a) => {
    const on = active().filter((p) => p.bet && p.bet.animal === a.id);
    return `<div class="tile ${on.length ? 'has' : ''}"><img src="${A[a.id].img}" alt=""><span class="name">${a.name}</span>
      ${on.map((p) => `<span class="chip">${esc(p.name)} ${short(p.bet.amount)}</span>`).join('')}</div>`;
  }).join('')}</div>`;
}
function bottomDeco() {
  return `<div class="row" style="align-items:flex-end;justify-content:center;gap:10px;margin-top:auto">
    <img src="${IMG.dao}" alt="" style="width:28px;height:28px"><img src="${IMG.chung}" alt="" style="width:54px;height:54px">
    <img src="${IMG.tet}" alt="" style="width:80px;height:50px"><img src="${IMG.mai}" alt="" style="width:28px;height:28px"></div>`;
}
function messageCard(title, text, tone) {
  const bg = tone === 'olive' ? 'card-olive' : tone === 'coral' ? '' : 'card-pink';
  const style = tone === 'coral' ? 'background:var(--coral);color:#fff;border-radius:14px' : '';
  return `<div class="${bg}" style="${style};padding:14px 16px;text-align:center">
    <div style="font-weight:700;font-size:18px">${title}</div>${text ? `<div style="font-size:14px;margin-top:4px">${text}</div>` : ''}</div>`;
}
function spinner(text) {
  return `<div class="row note" style="gap:8px;justify-content:center"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${text}</div>`;
}

// ---------- màn hình: không vào được ----------
function screenNoRoom() {
  return `${deco(IMG.canh, 'right:-70px;bottom:110px;width:220px;height:147px')}
    <div class="title" style="font-size:40px;margin-top:60px">BẦU CUA TẾT</div>
    ${messageCard('Không tìm thấy bàn chơi', 'Hãy quét lại mã QR đang hiện trên màn hình chính.')}${bottomDeco()}`;
}
function screenCannotJoin() {
  return `${deco(IMG.canh, 'right:-70px;bottom:110px;width:220px;height:147px')}
    <div class="title" style="font-size:40px;margin-top:60px">BẦU CUA TẾT</div>
    <div class="muted">Bàn <b>${esc(V.code)}</b></div>
    ${messageCard('Ván đang diễn ra', 'Người mới chỉ vào được giữa hai ván. Trang này sẽ tự mở mục vào bàn khi ván kết thúc.')}
    ${spinner('Đang chờ…')}${bottomDeco()}`;
}

// ---------- 1. Vào bàn ----------
function screenJoin() {
  return `${deco(IMG.canh, 'right:-60px;top:-62px;width:210px;height:140px')}
    <div class="col" style="align-items:flex-start;gap:6px">
      <img src="${IMG.lixi}" alt="" style="width:34px;height:51px;transform:rotate(-10deg)">
      <div class="title" style="font-size:40px;line-height:1.05">BẦU CUA TẾT</div>
      <div class="muted" style="font-size:15px">Bạn đang vào bàn <b style="color:var(--text)">${esc(V.code)}</b></div></div>
    <form class="card col" id="joinForm" style="border-radius:22px;padding:18px;gap:14px" novalidate>
      <div class="col" style="gap:6px">
        <label for="nick">Biệt danh</label>
        <input type="text" id="nick" maxlength="10" autocomplete="off" autocapitalize="words" enterkeyhint="next" value="${esc(J.name)}">
        <div id="nickCount" style="font-size:13px;color:var(--muted);text-align:right">${[...J.name].length}/10 ký tự</div>
      </div>
      <div class="col" style="gap:8px">
        <div style="font-weight:700;font-size:15px">Vai trò</div>
        <div id="roles" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${roleButtons()}</div>
      </div>
      <div class="col" style="gap:6px">
        <label for="cap">Vốn ban đầu (tiền ảo)</label>
        <input type="text" id="cap" inputmode="numeric" autocomplete="off" value="${J.cap ? fmt(J.cap) : ''}">
        <div class="row" style="gap:8px" id="capChips">${capChips()}</div>
      </div>
      <div class="err" id="joinErr" role="alert">${esc(J.err)}</div>
      <button class="btn" type="submit" ${J.busy ? 'disabled' : ''}>Vào bàn</button>
    </form>
    ${bottomDeco()}
    <div class="note" style="font-size:12px">Không cần đăng ký. Game không lưu thông tin cá nhân.<br>Mất mạng? Quét lại mã QR bằng chính điện thoại này.</div>`;
}
function roleButtons() {
  const hasB = !!banker();
  const full = bettors().length >= 4;
  if (hasB && J.role === 'banker') J.role = 'bettor';
  if (full && J.role === 'bettor' && !hasB) J.role = 'banker';
  return `<button type="button" class="role ${J.role === 'bettor' ? 'on' : ''}" data-role="bettor" aria-pressed="${J.role === 'bettor'}" ${full ? 'disabled' : ''}>
      <b>Con bạc</b><span>${full ? 'Đã đủ 4 người' : `Còn ${4 - bettors().length}/4 chỗ`}</span></button>
    <button type="button" class="role ${J.role === 'banker' ? 'on' : ''}" data-role="banker" aria-pressed="${J.role === 'banker'}" ${hasB ? 'disabled' : ''}>
      <b>Nhà cái</b><span>${hasB ? 'Đã có người' : 'Còn trống'}</span></button>`;
}
function capChips() {
  return [100000, 300000, 500000].map((v) => `<button type="button" class="btn-soft grow ${Number(J.cap) === v ? 'on' : ''}" data-cap="${v}">${fmt(v)}</button>`).join('');
}

// ---------- chờ trong sảnh ----------
function screenLobbyWait(me) {
  const b = banker();
  return `${deco(IMG.canh, 'right:-70px;bottom:110px;width:220px;height:147px')}
    ${topBar(me, me.role === 'banker' ? 'NHÀ CÁI' : 'CON BẠC')}
    ${messageCard('Đã vào bàn!', 'Chờ màn hình chính bấm "Bắt đầu ván".', me.role === 'banker' ? 'olive' : '')}
    <div class="col" style="gap:6px">
      <div style="font-size:14px;font-weight:700;color:var(--muted)">Người chơi trong bàn</div>
      <div class="rowline card-olive"><span>Nhà cái</span><b>${b ? esc(b.name) : 'Đang chờ…'}</b></div>
      ${bettors().map((p, i) => `<div class="rowline card"><span>Con bạc ${i + 1}</span><b>${esc(p.name)}</b></div>`).join('')}
    </div>
    ${spinner('Đang chờ bắt đầu…')}${bottomDeco()}`;
}

// ---------- 2. Con bạc đặt cược ----------
function nextNames(me) {
  const list = active();
  const i = list.findIndex((p) => p.id === me.id);
  const nxt = list.slice(i + 1).filter((p) => !p.bet);
  return nxt.length ? `Tiếp theo: ${esc(nxt[0].name)} · Sau cùng: Nhà cái` : 'Sau bạn: Nhà cái chọn';
}
function screenBet(me) {
  if (B.amount > me.balance) B.amount = me.balance;
  if (B.amount < 1) B.amount = Math.min(10000, me.balance);
  const tiles = ANIMALS.map((a) => {
    const sel = B.animal === a.id;
    return `<button type="button" class="tile ${sel ? 'sel' : ''}" data-pick="${a.id}" aria-pressed="${sel}">
      ${sel ? CHECK('#DA6954', '#fff') : ''}<img src="${A[a.id].img}" alt=""><span class="name">${a.name}</span>
      <span class="others" data-for="${a.id}">${othersChips(a.id, me)}</span></button>`;
  }).join('');
  return `${deco(IMG.dao, 'left:-14px;bottom:90px;width:40px;height:40px')}${deco(IMG.mai, 'right:-12px;bottom:120px;width:34px;height:34px')}
    ${topBar(me, roleLabel(me))}
    ${messageCard('Đến lượt bạn! Chọn 1 con và số tiền', '', 'coral')}
    <div class="grid6">${tiles}</div>
    <div class="card col" style="border-radius:18px;padding:14px;gap:10px">
      <div style="font-weight:700;font-size:15px">Tiền cược${B.animal ? ` cho <span style="color:var(--minus)">${A[B.animal].name}</span>` : ' (hãy chọn 1 con ở trên)'}</div>
      <div class="row" style="gap:10px">
        <button type="button" class="step" data-step="-10000" aria-label="Giảm 10.000"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="#B8432F" stroke-width="2.6" stroke-linecap="round"/></svg></button>
        <input type="text" id="amt" inputmode="numeric" autocomplete="off" aria-label="Số tiền cược" value="${fmt(B.amount)}"
          style="flex-grow:1;min-width:0;text-align:center;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:30px;border:none;background:transparent;padding:0">
        <button type="button" class="step" data-step="10000" aria-label="Tăng 10.000"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" stroke="#B8432F" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div>
      <div class="row" style="gap:8px">
        <button type="button" class="btn-soft grow" data-add="10000">+10.000</button>
        <button type="button" class="btn-soft grow" data-add="50000">+50.000</button>
        <button type="button" class="btn-soft grow" data-allin="1">Tất tay</button>
      </div>
      <div style="font-size:12px;color:var(--muted)">Tối đa bằng số vốn đang có (${fmt(me.balance)}đ).</div>
    </div>
    <div class="err" role="alert">${esc(B.err)}</div>
    <button class="btn" data-bet="1" ${B.animal && !B.busy ? '' : 'disabled'}>Chốt cược</button>
    <div class="note">${nextNames(me)}</div>`;
}
function othersChips(animal, me) {
  return active().filter((p) => p.id !== me.id && p.bet && p.bet.animal === animal)
    .map((p) => `<span class="chip">${esc(p.name)} ${short(p.bet.amount)}</span>`).join('');
}

// ---------- chờ lượt / chờ nhà cái ----------
function screenWait(me) {
  let title, text;
  const cur = V.players.find((p) => p.id === V.turnId);
  if (me.role === 'banker') {
    title = 'Các con bạc đang đặt cược';
    text = cur ? `Đang đến lượt: <b>${esc(cur.name)}</b>. Bạn chọn sau cùng.` : '';
  } else if (V.phase === 'betting') {
    title = me.bet ? `Bạn đã cược ${A[me.bet.animal].name} · ${fmt(me.bet.amount)}đ` : 'Chờ đến lượt bạn';
    text = cur ? `Đang đến lượt: <b>${esc(cur.name)}</b>` : '';
  } else {
    title = me.bet && !me.bet.skipped ? `Bạn đã cược ${A[me.bet.animal].name} · ${fmt(me.bet.amount)}đ` : 'Bạn bỏ lượt ván này';
    text = V.phase === 'dealerPick' ? 'Nhà cái đang chọn…' : 'Nhà cái đã chọn. Chờ bấm PLAY trên màn hình chính!';
  }
  return `${deco(IMG.canh, 'right:-70px;bottom:110px;width:220px;height:147px')}
    ${topBar(me, roleLabel(me))}
    ${messageCard(title, text, me.role === 'banker' ? 'olive' : '')}
    ${miniBoard()}
    ${spinner('Đang chờ…')}${bottomDeco()}`;
}

// ---------- 3. Nhà cái chọn ----------
function screenDealer(me) {
  if (!D.animal && V.myDealerChoice) D.animal = V.myDealerChoice;
  const locked = V.phase === 'ready';
  const rows = active().map((p) => `<div class="rowline card"><span>${esc(p.name)}</span><span>${p.bet && !p.bet.skipped ? `<b>${A[p.bet.animal].name}</b> · ${fmt(p.bet.amount)}` : 'Bỏ lượt'}</span></div>`).join('');
  const tiles = ANIMALS.map((a) => {
    const sel = D.animal === a.id;
    return `<button type="button" class="tile ${sel ? 'sel-olive' : ''}" data-dpick="${a.id}" aria-pressed="${sel}">
      ${sel ? CHECK('#5E5C2E', '#fff') : ''}<img src="${A[a.id].img}" alt=""><span class="name">${a.name}</span></button>`;
  }).join('');
  return `${deco(IMG.dao, 'right:-12px;top:300px;width:34px;height:34px')}
    ${topBar(me, roleLabel(me))}
    <div class="col" style="gap:6px"><div style="font-size:14px;font-weight:700;color:var(--muted)">Con bạc đã chọn xong</div>${rows}</div>
    <div class="row" style="gap:8px"><img src="${IMG.mai}" alt="" style="width:26px;height:26px"><div class="title" style="font-size:22px">Bạn chọn con nào?</div></div>
    <div class="grid6">${tiles}</div>
    <div class="row" style="gap:10px;align-items:flex-start;font-size:13px;color:var(--muted)">
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex-shrink:0"><path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><path d="M4 4l16 16"/></svg>
      <span>${locked ? `Đã chốt <b>${A[V.myDealerChoice].name}</b> (chỉ bạn thấy). Bạn vẫn đổi được trước khi bấm PLAY.` : 'Lựa chọn của bạn được giấu, chỉ hiện ra trên màn hình chính sau khi bấm PLAY.'}</span></div>
    <div class="err" role="alert">${esc(D.err)}</div>
    <button class="btn" style="margin-top:auto" data-dealer="1" ${D.animal && !D.busy && !(locked && D.animal === V.myDealerChoice) ? '' : 'disabled'}>${locked ? 'Đổi lựa chọn' : 'Chốt lựa chọn'}</button>
    <div class="note">${locked ? 'Hãy bấm PLAY trên màn hình chính.' : 'Sau khi chốt, bấm PLAY trên màn hình chính.'}</div>`;
}

// ---------- bị loại ----------
function screenOut(me) {
  return `${deco(IMG.canh, 'right:-70px;bottom:110px;width:220px;height:147px')}
    ${topBar(me, 'CON BẠC')}
    ${messageCard('Bạn đã hết vốn và bị loại', 'Cảm ơn bạn đã chơi! Bạn vẫn xem được các ván tiếp theo trên màn hình chính.')}
    ${miniBoard()}${bottomDeco()}`;
}

// ---------- 4. Kết quả ----------
function screenRolling() {
  return `<div class="title" style="font-size:36px;text-align:center;margin-top:40px">Đang lắc…</div>
    <div class="rolling" style="width:230px;height:230px;margin:0 auto;background:#fff;border:5px solid var(--coral);outline:3px solid var(--pink);outline-offset:5px;border-radius:28px;display:flex;align-items:center;justify-content:center">
      <img id="rollImg" src="${A.bau.img}" alt="" style="width:190px;height:190px"></div>${bottomDeco()}`;
}
function screenResult(me) {
  const R = V.lastResult;
  const isB = me.role === 'banker';
  const line = R.lines.find((l) => l.id === me.id);
  let box;
  if (isB) {
    const d = R.dealerDelta;
    box = `<div style="font-size:15px;font-weight:700">${d > 0 ? 'Bạn thu về' : d < 0 ? 'Bạn trả cho con bạc' : 'Ván này hoà'}</div>
      <div class="big ${d > 0 ? 'plus' : d < 0 ? 'minus' : ''}" style="font-size:48px;line-height:1.1">${signed(d)}đ</div>
      <div style="font-size:15px">Vốn mới: <b>${fmt(me.balance)}đ</b></div>`;
  } else if (!line) {
    box = `<div style="font-size:15px;font-weight:700">Bạn vừa vào bàn</div><div style="font-size:15px">Chờ ván tiếp theo để đặt cược.</div>`;
  } else {
    const head = { win: R.partial ? 'Bạn đoán đúng! Nhận phần chia của nhà cái' : 'Bạn đoán đúng! Nhà cái trả bạn', lose: 'Nhà cái đoán đúng, bạn trả nhà cái', same: 'Bạn chọn trùng nhà cái → hoà', bothWrong: 'Cả bạn và nhà cái đều sai → hoà', skip: 'Bạn bỏ lượt ván này' }[line.outcome];
    box = `<div style="font-size:15px;font-weight:700">${head}</div>
      <div class="big ${line.delta > 0 ? 'plus' : line.delta < 0 ? 'minus' : ''}" style="font-size:48px;line-height:1.1">${signed(line.delta)}đ</div>
      <div style="font-size:15px">Vốn mới: <b>${fmt(me.balance)}đ</b></div>`;
  }
  const mine = isB ? `Bạn chọn<div style="font-weight:700;font-size:18px;color:var(--text)">${A[R.dealer].name}</div>`
    : line && line.animal ? `Bạn chọn<div style="font-weight:700;font-size:18px;color:var(--text)">${A[line.animal].name} · ${fmt(line.amount)}</div>` : `Bạn chọn<div style="font-weight:700;font-size:18px;color:var(--text)">—</div>`;
  let foot = spinner('Chờ ván tiếp theo…');
  if (V.gameOver) foot = `<div class="note" style="font-weight:700;color:var(--minus)">Game đã kết thúc! Xem người chiến thắng trên màn hình chính.</div>`;
  else if (me.eliminated) foot = `<div class="note" style="font-weight:700;color:var(--minus)">Bạn đã hết vốn và bị loại.</div>`;
  return `${deco(IMG.mai, 'right:16px;top:200px;width:36px;height:36px')}${deco(IMG.lixi, 'left:14px;top:150px;width:40px;height:60px;transform:rotate(-14deg)')}
    <div class="row" style="justify-content:space-between">
      <div class="col"><span style="font-size:12px;font-weight:700;color:${isB ? 'var(--olive-dark)' : 'var(--minus)'}">${isB ? 'NHÀ CÁI' : 'CON BẠC'} · VÁN ${R.round}</span>
      <span class="big" style="font-size:26px;line-height:1.1">${esc(me.name)}</span></div>
      <span class="pill" style="font-size:14px">Kết quả</span></div>
    <div style="font-size:15px;font-weight:700;letter-spacing:1px;color:var(--minus);text-align:center">CON VẬT XUẤT HIỆN</div>
    <div class="pop" style="width:230px;height:230px;margin:0 auto;background:#fff;border:5px solid var(--coral);outline:3px solid var(--pink);outline-offset:5px;border-radius:28px;display:flex;align-items:center;justify-content:center">
      <img src="${A[R.result].img}" alt="${A[R.result].name}" style="width:190px;height:190px"></div>
    <div class="big" style="font-size:44px;line-height:1;text-align:center">${A[R.result].NAME}</div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
      <div class="card" style="border-radius:14px;padding:9px 12px;font-size:12px;color:var(--muted)">${mine}</div>
      <div class="card-olive" style="border-radius:14px;padding:9px 12px;font-size:12px;color:var(--olive-dark)">Nhà cái chọn<div style="font-weight:700;font-size:18px;color:var(--text)">${A[R.dealer].name}</div></div>
    </div>
    <div class="card-pink col" style="padding:16px;align-items:center;gap:4px;text-align:center">${box}</div>
    ${bottomDeco()}${foot}`;
}

// ---------- 5. Kết thúc ----------
function screenEnded(me) {
  const go = V.gameOver;
  const win = go.winners.includes(me.name);
  const b = banker();
  return `${deco(IMG.canh, 'right:-40px;top:-20px;width:260px;height:174px')}${deco(IMG.canh, 'left:-40px;top:-20px;width:260px;height:174px;transform:scaleX(-1)')}
    <div class="pill" style="align-self:center;font-size:14px;margin-top:70px;text-align:center">${go.reason === 'allOut' ? 'Tất cả con bạc đã hết vốn' : `Nhà cái ${esc(b.name)} đã phá sản`}</div>
    <div class="title pop" style="font-size:52px;text-align:center">${win ? 'CHÚC MỪNG!' : 'GAME KẾT THÚC'}</div>
    <div class="col" style="background:var(--coral);color:#fff;border-radius:22px;padding:16px;align-items:center;gap:2px;text-align:center">
      <span style="font-size:14px;font-weight:700">${win ? 'BẠN LÀ NGƯỜI CHIẾN THẮNG' : go.reason === 'allOut' ? 'NHÀ CÁI CHIẾN THẮNG' : 'NGƯỜI CHIẾN THẮNG'}</span>
      <span class="big" style="font-size:36px;line-height:1.1">${go.winners.map(esc).join(' &amp; ')}</span></div>
    <div class="card" style="border-radius:16px;padding:12px;text-align:center">Số tiền cuối cùng của bạn: <b>${fmt(me.balance)}đ</b></div>
    <div class="row" style="justify-content:center;gap:12px">
      <img src="${IMG.lixi}" alt="" style="width:46px;height:69px;transform:rotate(-12deg)"><img src="${IMG.lixi}" alt="" style="width:40px;height:60px;transform:rotate(12deg)"></div>
    ${bottomDeco()}<div class="note">Muốn chơi tiếp? Khi màn hình chính bấm "Chơi game mới", trang này sẽ tự mở mục vào bàn.</div>`;
}

// ---------- chọn màn hình ----------
function pick() {
  if (status === 'noRoom') return ['noRoom', screenNoRoom];
  if (!V) return ['loading', () => '<div class="title" style="font-size:40px">BẦU CUA TẾT</div><p class="muted">Đang kết nối…</p>'];
  const me = myself();
  if (!me) return V.canJoin ? ['join', screenJoin] : ['cannot', screenCannotJoin];
  if (V.phase === 'ended') return ['ended', () => screenEnded(me)];
  if (V.phase === 'result') return ['result' + V.rollId, () => screenResult(me)];
  if (me.eliminated) return ['out', () => screenOut(me)];
  if (V.phase === 'lobby') return ['lobby', () => screenLobbyWait(me)];
  if (me.role === 'banker') {
    if (V.phase === 'betting') return ['wait', () => screenWait(me)];
    return ['dealer', () => screenDealer(me)];
  }
  if (V.phase === 'betting' && V.turnId === me.id && !me.bet) return ['bet', () => screenBet(me)];
  return ['wait', () => screenWait(me)];
}

function render() {
  if (rolling) return;
  const [key, fn] = pick();
  const me = V && myself();
  if (key.startsWith('result') && V.rollId !== seenRoll) return startRoll();
  // Đang gõ trong ô nhập: chỉ cập nhật phần thay đổi, không vẽ lại cả trang
  if (key === lastKey && key === 'join') {
    document.getElementById('roles').innerHTML = roleButtons();
    return;
  }
  if (key === lastKey && key === 'bet') {
    ANIMALS.forEach((a) => { const el = app.querySelector(`[data-for="${a.id}"]`); if (el) el.innerHTML = othersChips(a.id, me); });
    return;
  }
  lastKey = key;
  app.innerHTML = fn();
  window.scrollTo(0, 0);
}
function rerender() { lastKey = ''; render(); }

function startRoll() {
  seenRoll = V.rollId;
  lastKey = 'rolling';
  app.innerHTML = screenRolling();
  const img = document.getElementById('rollImg');
  let i = 0;
  const spin = setInterval(() => { i = (i + 1) % 6; img.src = A[ANIMALS[i].id].img; }, 110);
  rolling = setTimeout(() => { clearInterval(spin); rolling = null; rerender(); }, 2400);
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}
const digits = (s) => String(s).replace(/\D/g, '').slice(0, 13);

// ---------- thao tác ----------
app.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'nick') {
    let v = t.value.normalize('NFC');
    if ([...v].length > 10) { v = [...v].slice(0, 10).join(''); t.value = v; }
    J.name = v;
    document.getElementById('nickCount').textContent = `${[...v].length}/10 ký tự`;
  } else if (t.id === 'cap') {
    J.cap = digits(t.value);
    t.value = J.cap ? fmt(J.cap) : '';
    document.getElementById('capChips').innerHTML = capChips();
  } else if (t.id === 'amt') {
    const me = myself();
    let n = Number(digits(t.value)) || 0;
    if (me && n > me.balance) n = me.balance;
    B.amount = n;
    t.value = n ? fmt(n) : '';
  }
});

app.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el || el.disabled) return;
  const me = myself();
  const d = el.dataset;
  if (d.role) { J.role = d.role; document.getElementById('roles').innerHTML = roleButtons(); }
  else if (d.cap) { J.cap = d.cap; document.getElementById('cap').value = fmt(J.cap); document.getElementById('capChips').innerHTML = capChips(); }
  else if (d.pick) { B.animal = d.pick; B.err = ''; rerender(); }
  else if (d.step || d.add) {
    const n = (B.amount || 0) + Number(d.step || d.add);
    B.amount = Math.max(1, Math.min(me.balance, n));
    document.getElementById('amt').value = fmt(B.amount);
  } else if (d.allin) { B.amount = me.balance; document.getElementById('amt').value = fmt(B.amount); }
  else if (d.bet) {
    if (!B.animal) return;
    if (!(B.amount >= 1)) { B.err = 'Hãy nhập số tiền cược.'; return rerender(); }
    B.busy = true; rerender();
    socket.emit('player:bet', { animal: B.animal, amount: B.amount }, (res) => {
      B.busy = false;
      if (res.error) { B.err = res.error; rerender(); }
    });
  } else if (d.dpick) { D.animal = d.dpick; D.err = ''; rerender(); }
  else if (d.dealer) {
    D.busy = true; rerender();
    socket.emit('player:dealer', { animal: D.animal }, (res) => {
      D.busy = false;
      if (res.error) D.err = res.error;
      rerender();
    });
  }
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  J.err = '';
  if (!J.name.trim()) J.err = 'Hãy nhập biệt danh.';
  else if (!(Number(J.cap) > 0)) J.err = 'Hãy nhập số vốn ban đầu lớn hơn 0.';
  if (J.err) { document.getElementById('joinErr').textContent = J.err; return; }
  J.busy = true;
  e.target.querySelector('button[type=submit]').disabled = true;
  socket.emit('player:join', { code, token, name: J.name, role: J.role, capital: J.cap }, (res) => {
    J.busy = false;
    if (res.error) {
      J.err = res.error;
      const errEl = document.getElementById('joinErr');
      if (errEl) errEl.textContent = res.error;
      const btn = app.querySelector('button[type=submit]');
      if (btn) btn.disabled = false;
    }
  });
});

Object.values(A).forEach((a) => { const i = new Image(); i.src = a.img; });
