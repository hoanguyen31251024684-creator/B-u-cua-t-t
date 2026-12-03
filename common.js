// Dùng chung cho màn hình chính và điện thoại
'use strict';
const ANIMALS = [
  { id: 'bau', name: 'Bầu' },
  { id: 'cua', name: 'Cua' },
  { id: 'tom', name: 'Tôm' },
  { id: 'ca', name: 'Cá' },
  { id: 'ga', name: 'Gà' },
  { id: 'nai', name: 'Nai' },
];
const A = Object.fromEntries(ANIMALS.map((a) => [a.id, { ...a, img: `/img/${a.id}.png`, NAME: a.name.toUpperCase() }]));
const IMG = {
  dao: '/img/hoa-dao.svg', mai: '/img/hoa-mai.svg', canh: '/img/canh-dao.svg',
  chung: '/img/banh-chung.svg', tet: '/img/banh-tet.svg', lixi: '/img/li-xi.svg',
};

// Thoát ký tự HTML — mọi tên người chơi đều đi qua hàm này
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function fmt(n) {
  return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function signed(n) {
  return n > 0 ? '+' + fmt(n) : n < 0 ? '−' + fmt(-n) : '0';
}
function short(n) {
  return n >= 1000 && n % 1000 === 0 ? fmt(n / 1000) + 'k' : fmt(n);
}
const CHECK = (bg, fg) =>
  `<svg class="check" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${bg}"/><path d="M7 12.5l3.2 3L17 9" fill="none" stroke="${fg}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const deco = (src, style) => `<img class="deco" src="${src}" alt="" style="${style}">`;

const OUTCOME = {
  win: 'Đúng → nhà cái trả',
  winPartial: 'Đúng → nhận phần chia của nhà cái',
  lose: 'Sai, nhà cái đúng → trả nhà cái',
  same: 'Trùng nhà cái → hoà',
  bothWrong: 'Cả hai cùng sai → hoà',
  skip: 'Bỏ lượt (mất kết nối)',
};
function outcomeText(line, partial) {
  if (line.outcome === 'win' && partial) return OUTCOME.winPartial;
  return OUTCOME[line.outcome];
}
