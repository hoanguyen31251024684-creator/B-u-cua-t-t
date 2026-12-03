// Kiểm thử luật chơi: chạy bằng `npm test`
'use strict';
const assert = require('assert');
const G = require('../game');

const idx = (a) => () => G.ANIMALS.indexOf(a);

function setup(bankerCap, bettorCaps) {
  const r = G.newRoom('1234');
  assert.ok(G.join(r, 'tB', { name: 'Bác Tư', role: 'banker', capital: bankerCap }).ok);
  const ids = bettorCaps.map((c, i) => G.join(r, 't' + i, { name: 'P' + i, role: 'bettor', capital: c }).id);
  return { r, ids, bid: G.banker(r).id };
}
function round(r, ids, bid, bets, dealer, result) {
  assert.ok(G.startRound(r).ok);
  bets.forEach(([a, m], i) => {
    if (r.players.find((p) => p.id === ids[i]).eliminated) return;
    const res = G.placeBet(r, ids[i], { animal: a, amount: m });
    assert.ok(res.ok, JSON.stringify(res));
  });
  assert.strictEqual(r.phase, 'dealerPick');
  assert.ok(G.dealerPick(r, bid, dealer).ok);
  assert.ok(G.play(r, idx(result)).ok);
  return r.lastResult;
}
const bal = (r, id) => r.players.find((p) => p.id === id).balance;

// Vào bàn: tên tối đa 10 ký tự, 1 nhà cái, tối đa 4 con bạc
{
  const r = G.newRoom('1');
  assert.ok(G.join(r, 'a', { name: 'Nhà Cái Một', role: 'banker', capital: 10 }).error); // 11 ký tự
  assert.ok(G.join(r, 'a', { name: 'Bầu Cua Tôm', role: 'banker', capital: 10 }).error);
  assert.ok(G.join(r, 'a', { name: 'Bầu Cua Tô', role: 'banker', capital: 10 }).ok); // 10 ký tự có dấu
  assert.ok(G.join(r, 'b', { name: 'X', role: 'banker', capital: 10 }).error);
  for (let i = 0; i < 4; i++) assert.ok(G.join(r, 'p' + i, { name: 'p' + i, role: 'bettor', capital: 10 }).ok);
  assert.ok(G.join(r, 'p9', { name: 'p9', role: 'bettor', capital: 10 }).error);
  assert.ok(G.join(r, 'p8', { name: 'P0', role: 'bettor', capital: 10 }).error); // trùng tên
}

// Luật a, b, c, d
{
  const { r, ids, bid } = setup(1000, [500, 500, 500]);
  // nhà cái Gà, kết quả Cua: P0 Cua đúng (a) +50; P1 Gà trùng nhà cái (c) 0; P2 Cá cả hai sai (d) 0
  let res = round(r, ids, bid, [['cua', 50], ['ga', 30], ['ca', 20]], 'ga', 'cua');
  assert.deepStrictEqual(res.lines.map((l) => [l.outcome, l.delta]), [['win', 50], ['same', 0], ['bothWrong', 0]]);
  assert.deepStrictEqual([bal(r, ids[0]), bal(r, ids[1]), bal(r, ids[2]), bal(r, bid)], [550, 500, 500, 950]);
  // nhà cái Cua, kết quả Cua: P0 Cua trùng (c) 0; P1 Gà sai (b) -30; P2 Cá sai (b) -20
  res = round(r, ids, bid, [['cua', 50], ['ga', 30], ['ca', 20]], 'cua', 'cua');
  assert.deepStrictEqual(res.lines.map((l) => [l.outcome, l.delta]), [['same', 0], ['lose', -30], ['lose', -20]]);
  assert.strictEqual(bal(r, bid), 1000);
  assert.strictEqual(r.gameOver, null);
}

// Cược không vượt quá vốn, đúng lượt
{
  const { r, ids } = setup(1000, [100, 100]);
  G.startRound(r);
  assert.ok(G.placeBet(r, ids[1], { animal: 'cua', amount: 10 }).error); // chưa đến lượt
  assert.ok(G.placeBet(r, ids[0], { animal: 'cua', amount: 101 }).error);
  assert.ok(G.placeBet(r, ids[0], { animal: 'cua', amount: 100 }).ok);
  assert.strictEqual(r.turnId, ids[1]);
}

// Hết vốn bị loại; tất cả bị loại → nhà cái thắng
{
  const { r, ids, bid } = setup(1000, [100, 50]);
  round(r, ids, bid, [['ga', 100], ['ca', 50]], 'nai', 'nai');
  assert.ok(r.players.every((p) => p.role === 'banker' || p.eliminated));
  assert.deepStrictEqual(r.gameOver, { reason: 'allOut', winners: ['Bác Tư'] });
  assert.ok(G.finish(r).ok);
}

// Nhà cái không đủ tiền: chia theo tỷ lệ, game kết thúc, người nhiều tiền nhất thắng
{
  const { r, ids, bid } = setup(100, [500, 500, 500]);
  const res = round(r, ids, bid, [['cua', 300], ['cua', 100], ['ga', 50]], 'nai', 'cua');
  assert.ok(res.partial);
  assert.deepStrictEqual(res.lines.map((l) => l.delta), [75, 25, 0]);
  assert.strictEqual(bal(r, bid), 0);
  assert.deepStrictEqual(r.gameOver, { reason: 'bankerBroke', winners: ['P0'] });
}

// Phần lẻ khi chia tỷ lệ không bị mất
{
  const { r, ids, bid } = setup(100, [500, 500, 500]);
  const res = round(r, ids, bid, [['cua', 100], ['cua', 100], ['cua', 100]], 'nai', 'cua');
  assert.strictEqual(res.lines.reduce((s, l) => s + l.delta, 0), 100);
  assert.strictEqual(bal(r, bid), 0);
}

// Nhà cái trả vừa đúng hết tiền → phá sản
{
  const { r, ids, bid } = setup(50, [500]);
  round(r, ids, bid, [['cua', 50]], 'nai', 'cua');
  assert.strictEqual(r.gameOver.reason, 'bankerBroke');
}

// Lựa chọn nhà cái bị giấu với người khác
{
  const { r, ids, bid } = setup(1000, [100]);
  G.startRound(r);
  G.placeBet(r, ids[0], { animal: 'cua', amount: 10 });
  G.dealerPick(r, bid, 'tom');
  assert.strictEqual(JSON.stringify(G.view(r, ids[0])).includes('tom'), false);
  assert.strictEqual(JSON.stringify(G.view(r, null)).includes('tom'), false);
  assert.strictEqual(G.view(r, bid).myDealerChoice, 'tom');
  assert.ok(!JSON.stringify(G.view(r, null)).includes('tB')); // không lộ token
}

console.log('Tất cả kiểm thử luật chơi đều ĐẠT ✔');
