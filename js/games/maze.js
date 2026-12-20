import { svg } from '../art.js';

const WORLDS = [
  { id: 'city', bg: '#8bc34a', road: '#78909c', line: '#ffffff', hero: '🚗', goal: '🏠', deco: ['🌳', '🏡', '🌷', '🌲', '🏢'], say: 'Отвези машинку домой!' },
  { id: 'build', bg: '#e6c07b', road: '#a1887f', line: '#ffe082', hero: '🚚', goal: '🏗️', deco: ['🚧', '🪨', '🧱', '🦺'], say: 'Отвези песок на стройку!' },
  { id: 'dino', bg: '#689f38', road: '#c8a165', line: null, hero: '🚙', goal: '🦕', deco: ['🌴', '🌿', '🦖', '🥚', '🌋'], say: 'Поехали к динозавру!' },
  { id: 'moon', bg: '#37474f', road: '#b0bec5', line: null, hero: { art: 'lunokhod', vb: '40 20 300 220' }, goal: '🚀', deco: ['⭐', '🌑', '🪐', '✨', '☄️'], say: 'Луноход, едем к ракете!' },
  { id: 'ski', bg: '#e3f2fd', road: '#90caf9', line: '#ffffff', hero: { art: 'catSki', vb: '80 20 270 275' }, goal: '🛖', deco: ['🌲', '⛄', '❄️', '🌲'], say: 'Котик, спускайся к домику!' },
];
// Размер лабиринта для уровней 1–5: комнаты по ширине и высоте, и «только одна дорога».
const LEVELS = [[3, 2, true], [4, 2, true], [3, 3, false], [4, 3, false], [6, 4, false]];

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function generate(w, l) {
  const [rw, rh, pathOnly] = LEVELS[l];
  const R = rng(1000 + w * 37 + l * 101);
  const cols = rw * 2 - 1, rows = rh * 2 - 1;
  const road = new Set();
  const K = (x, y) => x + ',' + y;
  const seen = new Set([K(0, 0)]);
  const stack = [[0, 0]];
  road.add(K(0, 0));
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy])
      .filter(([a, b]) => a >= 0 && b >= 0 && a < rw && b < rh && !seen.has(K(a, b)));
    if (!nb.length) { stack.pop(); continue; }
    const [a, b] = nb[Math.floor(R() * nb.length)];
    seen.add(K(a, b));
    road.add(K(a * 2, b * 2)); road.add(K(x + a, y + b));
    stack.push([a, b]);
  }
  const start = [0, 0], goal = [cols - 1, rows - 1];
  const path = bfs(road, start, goal, cols, rows);
  let roads = road;
  if (pathOnly) roads = new Set(path.map(([x, y]) => K(x, y)));
  const mid = path.slice(2, -2);
  const stars = [];
  for (let i = 1; i <= 3 && mid.length; i++) stars.push(mid[Math.floor((mid.length * i) / 4)]);
  return { cols, rows, road: roads, start, goal, stars: stars.filter(Boolean), R };
}

function bfs(road, [sx, sy], [gx, gy], cols, rows, maxLen = Infinity) {
  const K = (x, y) => x + ',' + y;
  const prev = new Map([[K(sx, sy), null]]);
  const q = [[sx, sy, 0]];
  while (q.length) {
    const [x, y, d] = q.shift();
    if (x === gx && y === gy) {
      const out = []; let k = K(x, y);
      while (k) { out.unshift(k.split(',').map(Number)); k = prev.get(k); }
      return out;
    }
    if (d >= maxLen) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = y + dy, kk = K(a, b);
      if (a < 0 || b < 0 || a >= cols || b >= rows || !road.has(kk) || prev.has(kk)) continue;
      prev.set(kk, K(x, y));
      q.push([a, b, d + 1]);
    }
  }
  return null;
}

const heroHtml = (h, flip) => typeof h === 'string'
  ? `<div class="${flip ? 'flip' : ''}" style="font-size:var(--fs)">${h}</div>`
  : `<div class="${flip ? 'flip' : ''}">${svg(h.art, 'color', null, { noBg: true, viewBox: h.vb })}</div>`;

export default {
  id: 'maze',
  title: 'Лабиринт',
  color: '#66bb6a',
  tile: () => `<svg viewBox="0 0 400 300"><path d="M40 70 H200 V230 H360" fill="none" stroke="#78909c" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 70 H200 V230 H360" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="18 16"/><text x="40" y="92" font-size="70" text-anchor="middle">🚗</text><text x="360" y="255" font-size="70" text-anchor="middle">🏠</text><text x="200" y="168" font-size="44" text-anchor="middle">⭐</text></svg>`,

  start(el, api) {
    const prog = () => api.store.get('maze.done', {});
    const isDone = (w, l) => !!prog()[w + '-' + l];
    let timers = [];

    function worlds() {
      api.setBack(null);
      el.style.background = '#a5d6a7';
      el.innerHTML = `<div class="picker" style="--n:3">${WORLDS.map((w, i) => `
        <button class="world" data-w="${i}" style="background:${w.bg}">
          <div class="wpic">${typeof w.hero === 'string' ? w.hero : svg(w.hero.art, 'color', null, { noBg: true, viewBox: w.hero.vb })}<span>➜</span>${w.goal}</div>
          <div class="wdots">${LEVELS.map((_, l) => `<i class="${isDone(i, l) ? 'done' : ''}"></i>`).join('')}</div>
        </button>`).join('')}</div>`;
      el.querySelectorAll('.world').forEach(b => b.addEventListener('click', () => {
        api.sfx.pop();
        const w = +b.dataset.w;
        const l = LEVELS.findIndex((_, i) => !isDone(w, i));
        play(w, l < 0 ? 0 : l);
      }));
    }

    function play(w, l) {
      timers.forEach(clearTimeout); timers = [];
      api.setBack(worlds);
      const W = WORLDS[w];
      const m = generate(w, l);
      el.style.background = W.bg;
      el.innerHTML = `<div class="dots">${LEVELS.map((_, i) => `<button data-l="${i}" class="${isDone(w, i) ? 'done' : ''}${i === l ? ' cur' : ''}" aria-label="Уровень ${i + 1}"></button>`).join('')}</div><div class="mz-board"></div>`;
      el.querySelectorAll('.dots button').forEach(b => b.addEventListener('click', () => { api.sfx.tap(); play(w, +b.dataset.l); }));
      const board = el.querySelector('.mz-board');
      const top = 80, pad = 24;
      const T = Math.floor(Math.min((el.clientWidth - pad * 2 - 100) / m.cols, (el.clientHeight - top - pad) / m.rows));
      const bw = T * m.cols, bh = T * m.rows;
      Object.assign(board.style, { width: bw + 'px', height: bh + 'px', left: (el.clientWidth - bw) / 2 + 'px', top: top + (el.clientHeight - top - pad - bh) / 2 + 'px' });
      board.style.setProperty('--fs', T * 0.72 + 'px');
      const K = (x, y) => x + ',' + y;
      const c = (v) => v * T + T / 2;

      // Дорога: толстые линии между соседними клетками.
      let segs = '';
      for (const k of m.road) {
        const [x, y] = k.split(',').map(Number);
        segs += `M${c(x)} ${c(y)} L${c(x)} ${c(y)} `;
        if (m.road.has(K(x + 1, y))) segs += `M${c(x)} ${c(y)} L${c(x + 1)} ${c(y)} `;
        if (m.road.has(K(x, y + 1))) segs += `M${c(x)} ${c(y)} L${c(x)} ${c(y + 1)} `;
      }
      let html = `<svg class="roads" viewBox="0 0 ${bw} ${bh}">
        <path d="${segs}" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="${T * 0.86}" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 5)"/>
        <path d="${segs}" fill="none" stroke="${W.road}" stroke-width="${T * 0.8}" stroke-linecap="round" stroke-linejoin="round"/>
        ${W.line ? `<path d="${segs}" fill="none" stroke="${W.line}" stroke-width="${Math.max(3, T * 0.05)}" stroke-dasharray="${T * 0.18} ${T * 0.18}" stroke-linecap="round"/>` : ''}
      </svg>`;
      // Украшения на пустых клетках.
      for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
        if (m.road.has(K(x, y)) || m.R() > 0.45) continue;
        html += `<div class="mz-deco" style="left:${x * T}px;top:${y * T}px;width:${T}px;height:${T}px;font-size:${T * 0.55}px">${W.deco[Math.floor(m.R() * W.deco.length)]}</div>`;
      }
      m.stars.forEach(([x, y], i) => { html += `<div class="mz-star" data-s="${K(x, y)}" style="left:${x * T}px;top:${y * T}px;width:${T}px;height:${T}px;font-size:${T * 0.5}px">⭐</div>`; });
      html += `<div class="mz-goal" style="left:${m.goal[0] * T}px;top:${m.goal[1] * T}px;width:${T}px;height:${T}px;font-size:${T * 0.8}px">${W.goal}</div>`;
      html += `<div class="mz-hero" style="width:${T}px;height:${T}px"></div>`;
      board.innerHTML = html;

      const hero = board.querySelector('.mz-hero');
      let pos = [...m.start], flip = typeof W.hero === 'string', queue = [], moving = false, done = false;
      const draw = () => { hero.style.left = pos[0] * T + 'px'; hero.style.top = pos[1] * T + 'px'; };
      hero.innerHTML = heroHtml(W.hero, flip);
      draw();
      api.say(l === 0 ? W.say : api.pick(['Поехали!', 'Куда едем?', W.say]));

      function stepNext() {
        if (!queue.length) { moving = false; return; }
        moving = true;
        const [x, y] = queue.shift();
        // Эмодзи-машинки смотрят влево, рисунки — вправо.
        const faceRight = typeof W.hero === 'string';
        if (x !== pos[0]) {
          const nf = faceRight ? x > pos[0] : x < pos[0];
          if (nf !== flip) { flip = nf; hero.innerHTML = heroHtml(W.hero, flip); }
        }
        pos = [x, y]; draw(); api.sfx.step();
        const st = board.querySelector(`.mz-star[data-s="${K(x, y)}"]`);
        if (st) { st.remove(); api.sfx.star(); const r = hero.getBoundingClientRect(); api.sparkle(r.left + r.width / 2, r.top + r.height / 2, 6); }
        if (x === m.goal[0] && y === m.goal[1]) { win(); return; }
        timers.push(setTimeout(stepNext, 110));
      }

      function win() {
        done = true; queue = []; moving = false;
        const p = prog(); p[w + '-' + l] = 1; api.store.set('maze.done', p);
        api.sfx.ding();
        timers.push(setTimeout(() => api.celebrate(() => {
          if (l < LEVELS.length - 1) play(w, l + 1); else worlds();
        }), 500));
      }

      function target(e) {
        const r = board.getBoundingClientRect();
        return [Math.floor((e.clientX - r.left) / T), Math.floor((e.clientY - r.top) / T)];
      }
      function steer(e) {
        if (done) return;
        const [tx, ty] = target(e);
        const from = queue.length ? queue[queue.length - 1] : pos;
        if (tx === from[0] && ty === from[1]) return;
        if (!m.road.has(K(tx, ty))) return;
        const path = bfs(m.road, from, [tx, ty], m.cols, m.rows, 4);
        if (!path) return;
        queue.push(...path.slice(1));
        if (!moving) stepNext();
      }
      let down = false;
      board.addEventListener('pointerdown', e => { down = true; board.setPointerCapture(e.pointerId); steer(e); });
      board.addEventListener('pointermove', e => { if (down) steer(e); });
      board.addEventListener('pointerup', () => { down = false; });
      board.addEventListener('pointercancel', () => { down = false; });
    }

    worlds();
    return () => timers.forEach(clearTimeout);
  },
};
