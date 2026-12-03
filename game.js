// Luật chơi Bầu Cua Tết — toàn bộ trạng thái và tính tiền nằm ở máy chủ.
'use strict';
const crypto = require('crypto');

const ANIMALS = ['bau', 'cua', 'tom', 'ca', 'ga', 'nai'];
const MAX_BETTORS = 4;
const MAX_NAME = 10;
const MAX_MONEY = 1e12;

function newRoom(code) {
  return {
    code,
    hostKey: crypto.randomBytes(16).toString('hex'),
    phase: 'lobby', // lobby | betting | dealerPick | ready | result | ended
    round: 0,
    players: [], // { id, name, role: 'banker'|'bettor', balance, startCapital, connected, eliminated, bet }
    turnId: null,
    dealerChoice: null,
    lastResult: null,
    gameOver: null, // { reason, winners: [names] }
    rollId: 0,
    touched: Date.now(),
  };
}

const banker = (r) => r.players.find((p) => p.role === 'banker');
const bettors = (r) => r.players.filter((p) => p.role === 'bettor');
const activeBettors = (r) => bettors(r).filter((p) => !p.eliminated);

function canJoinNow(r) {
  return r.phase === 'lobby' || (r.phase === 'result' && !r.gameOver);
}

function cleanName(name) {
  return String(name || '').normalize('NFC').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
}

function toMoney(v) {
  const n = Math.floor(Number(String(v).replace(/[^\d]/g, '')));
  return Number.isFinite(n) ? n : 0;
}

// Trả về { ok, error }
function join(r, token, { name, role, capital }) {
  if (!canJoinNow(r)) return { error: 'Ván đang diễn ra. Hãy chờ hết ván rồi quét mã lại.' };
  if (r.players.some((p) => p.token === token)) return { error: 'Bạn đã ở trong bàn.' };
  name = cleanName(name);
  if (!name) return { error: 'Hãy nhập biệt danh.' };
  if ([...name].length > MAX_NAME) return { error: `Biệt danh tối đa ${MAX_NAME} ký tự.` };
  if (r.players.some((p) => p.name.toLowerCase() === name.toLowerCase()))
    return { error: 'Biệt danh này đã có người dùng, hãy chọn tên khác.' };
  if (role !== 'banker' && role !== 'bettor') return { error: 'Hãy chọn vai trò.' };
  if (role === 'banker' && banker(r)) return { error: 'Bàn đã có nhà cái.' };
  if (role === 'bettor' && bettors(r).length >= MAX_BETTORS)
    return { error: `Bàn đã đủ ${MAX_BETTORS} con bạc.` };
  const cap = toMoney(capital);
  if (cap < 1) return { error: 'Hãy nhập số vốn ban đầu lớn hơn 0.' };
  if (cap > MAX_MONEY) return { error: 'Số vốn quá lớn.' };
  const id = crypto.randomBytes(6).toString('hex'); // mã công khai, khác token bí mật
  r.players.push({ id, token, name, role, balance: cap, startCapital: cap, connected: true, eliminated: false, bet: null });
  return { ok: true, id };
}

function removePlayer(r, id) {
  if (r.phase !== 'lobby' && !(r.phase === 'result' && !r.gameOver)) return { error: 'Chỉ xoá được người chơi giữa hai ván.' };
  const p = r.players.find((x) => x.id === id);
  if (!p) return { error: 'Không tìm thấy người chơi.' };
  if (p.connected) return { error: 'Chỉ xoá được người đã mất kết nối.' };
  r.players = r.players.filter((x) => x.id !== id);
  return { ok: true };
}

function startRound(r) {
  if (r.gameOver) return { error: 'Game đã kết thúc.' };
  if (!(r.phase === 'lobby' || r.phase === 'result')) return { error: 'Ván hiện tại chưa xong.' };
  if (!banker(r)) return { error: 'Cần 1 nhà cái để bắt đầu.' };
  if (activeBettors(r).length < 1) return { error: 'Cần ít nhất 1 con bạc để bắt đầu.' };
  r.round += 1;
  r.phase = 'betting';
  r.dealerChoice = null;
  r.lastResult = null;
  r.players.forEach((p) => (p.bet = null));
  r.turnId = activeBettors(r)[0].id;
  return { ok: true };
}

function advanceTurn(r) {
  const list = activeBettors(r);
  const idx = list.findIndex((p) => p.id === r.turnId);
  const next = list.slice(idx + 1).find((p) => !p.bet);
  if (next) r.turnId = next.id;
  else {
    r.turnId = null;
    r.phase = 'dealerPick';
  }
}

function placeBet(r, id, { animal, amount }) {
  if (r.phase !== 'betting') return { error: 'Chưa đến lúc đặt cược.' };
  if (r.turnId !== id) return { error: 'Chưa đến lượt bạn.' };
  const p = r.players.find((x) => x.id === id);
  if (!ANIMALS.includes(animal)) return { error: 'Hãy chọn 1 con.' };
  const amt = toMoney(amount);
  if (amt < 1) return { error: 'Tiền cược phải lớn hơn 0.' };
  if (amt > p.balance) return { error: 'Tiền cược không được vượt quá số vốn đang có.' };
  p.bet = { animal, amount: amt };
  advanceTurn(r);
  return { ok: true };
}

// Màn hình chính cho qua lượt con bạc bị mất kết nối
function skipTurn(r) {
  if (r.phase !== 'betting' || !r.turnId) return { error: 'Không có lượt để bỏ qua.' };
  const p = r.players.find((x) => x.id === r.turnId);
  if (p && p.connected) return { error: 'Người chơi vẫn đang kết nối.' };
  p.bet = { skipped: true };
  advanceTurn(r);
  return { ok: true };
}

function dealerPick(r, id, animal) {
  const b = banker(r);
  if (r.phase !== 'dealerPick' && r.phase !== 'ready') return { error: 'Chưa đến lượt nhà cái.' };
  if (!b || b.id !== id) return { error: 'Chỉ nhà cái được chọn.' };
  if (!ANIMALS.includes(animal)) return { error: 'Hãy chọn 1 con.' };
  r.dealerChoice = animal;
  r.phase = 'ready';
  return { ok: true };
}

// Tính tiền 1 ván. Ván nào cũng chỉ có 1 chiều trả tiền:
// nhà cái đúng → con bạc sai trả nhà cái; nhà cái sai → nhà cái trả con bạc đúng.
function settle(r, result, dealer) {
  const b = banker(r);
  const lines = [];
  let owed = 0;
  for (const p of activeBettors(r)) {
    const bet = p.bet;
    if (!bet || bet.skipped) {
      lines.push({ id: p.id, name: p.name, outcome: 'skip', animal: null, amount: 0, delta: 0 });
      continue;
    }
    let outcome;
    if (bet.animal === dealer) outcome = 'same';
    else if (bet.animal === result) outcome = 'win';
    else if (dealer === result) outcome = 'lose';
    else outcome = 'bothWrong';
    const line = { id: p.id, name: p.name, outcome, animal: bet.animal, amount: bet.amount, delta: 0 };
    if (outcome === 'win') owed += bet.amount;
    lines.push(line);
  }

  let partial = false;
  // Con bạc thua trả nhà cái
  for (const l of lines) {
    if (l.outcome !== 'lose') continue;
    const p = r.players.find((x) => x.id === l.id);
    p.balance -= l.amount;
    b.balance += l.amount;
    l.delta = -l.amount;
  }
  // Nhà cái trả con bạc thắng
  const winners = lines.filter((l) => l.outcome === 'win');
  if (winners.length) {
    if (b.balance >= owed) {
      winners.forEach((l) => (l.delta = l.amount));
    } else {
      // Không đủ tiền: trả hết số còn lại, chia theo tỷ lệ tiền cược
      partial = true;
      const pool = b.balance;
      let given = 0;
      winners.forEach((l) => {
        l.delta = Math.floor((pool * l.amount) / owed);
        given += l.delta;
      });
      // phần lẻ còn dư chia lần lượt cho người cược nhiều hơn
      const sorted = [...winners].sort((a, c) => c.amount - a.amount);
      for (let i = 0; given < pool; i = (i + 1) % sorted.length) {
        sorted[i].delta += 1;
        given += 1;
      }
    }
    winners.forEach((l) => {
      r.players.find((x) => x.id === l.id).balance += l.delta;
      b.balance -= l.delta;
    });
  }

  const dealerDelta = -lines.reduce((s, l) => s + l.delta, 0);
  activeBettors(r).forEach((p) => {
    if (p.balance <= 0) {
      p.balance = 0;
      p.eliminated = true;
    }
  });

  let gameOver = null;
  if (b.balance <= 0) {
    b.balance = 0;
    const left = bettors(r).filter((p) => p.balance > 0);
    const top = Math.max(...left.map((p) => p.balance));
    gameOver = { reason: 'bankerBroke', winners: left.filter((p) => p.balance === top).map((p) => p.name) };
  } else if (activeBettors(r).length === 0) {
    gameOver = { reason: 'allOut', winners: [b.name] };
  }
  return { lines, dealerDelta, partial, gameOver };
}

function play(r, randomIndex = () => crypto.randomInt(ANIMALS.length)) {
  if (r.phase !== 'ready' || !r.dealerChoice) return { error: 'Nhà cái chưa chọn xong.' };
  const result = ANIMALS[randomIndex()];
  const dealer = r.dealerChoice;
  const s = settle(r, result, dealer);
  r.lastResult = { round: r.round, result, dealer, lines: s.lines, dealerDelta: s.dealerDelta, partial: s.partial, bankerBalance: banker(r).balance };
  r.gameOver = s.gameOver;
  r.phase = 'result';
  r.rollId += 1;
  return { ok: true };
}

function finish(r) {
  if (!r.gameOver) return { error: 'Game chưa kết thúc.' };
  r.phase = 'ended';
  return { ok: true };
}

function resetGame(r) {
  if (r.phase !== 'ended') return { error: 'Game chưa kết thúc.' };
  Object.assign(r, { phase: 'lobby', round: 0, players: [], turnId: null, dealerChoice: null, lastResult: null, gameOver: null });
  return { ok: true };
}

// Trạng thái gửi cho màn hình chính / điện thoại. Lựa chọn nhà cái bị giấu đến khi PLAY.
function view(r, forId) {
  const showBets = true;
  return {
    code: r.code,
    phase: r.phase,
    round: r.round,
    turnId: r.turnId,
    rollId: r.rollId,
    canJoin: canJoinNow(r),
    dealerPicked: !!r.dealerChoice,
    myDealerChoice: forId && banker(r) && banker(r).id === forId ? r.dealerChoice : null,
    players: r.players.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      balance: p.balance,
      connected: p.connected,
      eliminated: p.eliminated,
      bet: showBets && p.bet ? (p.bet.skipped ? { skipped: true } : { animal: p.bet.animal, amount: p.bet.amount }) : null,
    })),
    lastResult: r.lastResult,
    gameOver: r.gameOver,
  };
}

module.exports = { ANIMALS, MAX_NAME, MAX_BETTORS, newRoom, join, removePlayer, startRound, placeBet, skipTurn, dealerPick, play, finish, resetGame, view, banker, cleanName };
