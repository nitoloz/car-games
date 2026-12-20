import { svg } from '../art.js';

const CARS = ['car', 'fire', 'bus', 'police', 'tractor', 'ambulance', 'dump', 'excavator', 'train', 'lunokhod'];
// Порядок мойки каждого пятна: мыло → губка → вода. Стойкая грязь проходит круг несколько раз.
const TOOLS = [
  { id: 'soap', e: '🧼', name: 'Мыло' },
  { id: 'sponge', e: '🧽', name: 'Губка' },
  { id: 'water', e: '💧', name: 'Вода' },
];
const HINTS = ['Намыль грязь мылом!', 'Теперь потри губкой!', 'Смой водой!'];
const MUD = ['#a1887f', '#6d4c41', '#3e2723']; // сила грязи 1, 2, 3
const FOAM_DIRTY = [176, 150, 130];

export default {
  id: 'carwash',
  title: 'Автомойка',
  color: '#29b6f6',
  tile: () => svg('car', 'color', null, { noBg: true, viewBox: '20 60 370 200' }).replace('</g></svg>',
    '<circle cx="120" cy="120" r="22" fill="#fff" fill-opacity=".85" stroke="#b3e5fc"/><circle cx="160" cy="88" r="14" fill="#fff" fill-opacity=".85" stroke="#b3e5fc"/><circle cx="300" cy="120" r="18" fill="#fff" fill-opacity=".85" stroke="#b3e5fc"/></g></svg>'),

  start(el, api) {
    let idx = api.store.get('carwash.i', 0) % CARS.length;
    let tool = 'soap';
    let busy = true;
    el.innerHTML = `
      <div class="cw-wall"></div><div class="cw-arch"></div>
      <div class="cw-stage"><div class="cw-car"></div><div class="cursor"></div></div>
      <div class="tools">${TOOLS.map(t => `<button class="tool${t.id === tool ? ' on' : ''}" data-t="${t.id}" aria-label="${t.name}">${t.e}</button>`).join('')}</div>`;
    const stage = el.querySelector('.cw-stage');
    const carEl = el.querySelector('.cw-car');
    const cursor = el.querySelector('.cursor');
    const toolBtns = [...el.querySelectorAll('.tool')];
    let cv, ctx, sil, k = 1, spots = [], hintStage = -1, dirty = false, raf = 0;

    toolBtns.forEach(b => b.addEventListener('click', () => {
      tool = b.dataset.t;
      toolBtns.forEach(x => x.classList.toggle('on', x === b));
      api.sfx.tap();
    }));

    function layout() {
      const W = stage.clientWidth, H = stage.clientHeight;
      const w = Math.min(W * 0.86, (H * 0.78) * 4 / 3);
      const h = w * 3 / 4;
      Object.assign(carEl.style, { width: w + 'px', height: h + 'px', left: (W - w) / 2 + 'px', top: (H * 0.58 - h / 2) + 'px' });
      return { w, h };
    }

    function loadCar(first) {
      const id = CARS[idx];
      const { w, h } = layout();
      carEl.innerHTML = svg(id, 'color', null, { noBg: true }) + '<canvas></canvas>';
      cv = carEl.querySelector('canvas');
      k = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      ctx = cv.getContext('2d');
      spots = []; hintStage = -1;
      const img = new Image();
      img.onload = () => {
        sil = document.createElement('canvas');
        sil.width = cv.width; sil.height = cv.height;
        const sc = sil.getContext('2d');
        sc.drawImage(img, 0, 0, sil.width, sil.height);
        makeSpots(sc.getImageData(0, 0, sil.width, sil.height).data);
        draw();
        busy = false;
        updateHint(first);
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(id, 'sil', null, { noBg: true }));
    }

    // Пятна грязи: только на самой машине, не слишком близко друг к другу.
    function makeSpots(alpha) {
      const W = cv.width, H = cv.height;
      const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H && alpha[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 100;
      const want = 7 + Math.floor(Math.random() * 3);
      for (let tries = 0; spots.length < want && tries < 4000; tries++) {
        const r = W * (0.055 + Math.random() * 0.03);
        const x = W * (0.08 + Math.random() * 0.84), y = H * (0.1 + Math.random() * 0.8);
        if (!inside(x, y) || !inside(x - r * 0.6, y) || !inside(x + r * 0.6, y)) continue;
        if (spots.some(s => Math.hypot(s.x - x, s.y - y) < (s.r + r) * 0.95)) continue;
        const roll = Math.random();
        const strength = roll < 0.5 ? 1 : roll < 0.85 ? 2 : 3;
        spots.push({
          x, y, r, strength, stage: 0, p: 0,
          blobs: Array.from({ length: 6 }, () => ({ dx: (Math.random() - 0.5) * r, dy: (Math.random() - 0.5) * r * 0.8, r: r * (0.45 + Math.random() * 0.4) })),
          bubbles: Array.from({ length: 9 }, () => ({ dx: (Math.random() - 0.5) * r * 1.5, dy: (Math.random() - 0.5) * r * 1.2, r: r * (0.22 + Math.random() * 0.2) })),
        });
      }
    }

    function draw() {
      dirty = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const s of spots) {
        // stage 0: грязь, пена появляется; 1: пена, губка делает её грязной; 2: вода смывает.
        const fade = s.stage === 2 ? 1 - s.p : 1;
        let mudA = 0.95 * fade;
        if (s.stage === 1) mudA *= 1 - 0.45 * s.p;
        if (s.stage === 2) mudA *= 0.55;
        ctx.globalAlpha = mudA;
        ctx.fillStyle = MUD[s.strength - 1];
        for (const b of s.blobs) { ctx.beginPath(); ctx.arc(s.x + b.dx, s.y + b.dy, b.r, 0, Math.PI * 2); ctx.fill(); }
        const shown = s.stage === 0 ? Math.floor(s.p * s.bubbles.length) : s.bubbles.length;
        if (shown) {
          const t = s.stage === 0 ? 0 : s.stage === 1 ? s.p : 1;
          const c = FOAM_DIRTY.map(v => Math.round(255 - (255 - v) * t));
          ctx.globalAlpha = 0.95 * fade;
          ctx.fillStyle = `rgb(${c})`;
          ctx.strokeStyle = t > 0.5 ? '#bcaaa4' : '#b3e5fc';
          ctx.lineWidth = 2 * k;
          for (const b of s.bubbles.slice(0, shown)) { ctx.beginPath(); ctx.arc(s.x + b.dx, s.y + b.dy, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(sil, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
    const redraw = () => { if (!dirty) { dirty = true; raf = requestAnimationFrame(draw); } };

    // Подсказка: какой инструмент нужен сейчас (по самому «раннему» пятну).
    function updateHint(first) {
      if (!spots.length) return;
      const need = Math.min(...spots.map(s => s.stage));
      toolBtns.forEach((b, i) => b.classList.toggle('hint', i === need));
      if (need !== hintStage) {
        const again = hintStage === 2 && need === 0;
        hintStage = need;
        api.say(first ? 'Помой машину! Сначала намыль грязь мылом.' : again ? 'Грязь ещё осталась! Снова мыло!' : HINTS[need]);
      }
    }

    // ——— Касания ———
    let down = false, last = null, lastFx = 0;
    const R = () => cv.width * 0.06;
    const order = { soap: 0, sponge: 1, water: 2 };

    function local(e) {
      const r = carEl.getBoundingClientRect();
      return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, cx: e.clientX, cy: e.clientY };
    }

    function apply(p, amount) {
      const t = order[tool];
      let changed = false, cleared = false;
      for (const s of spots) {
        if (s.stage !== t || Math.hypot(s.x - p.x, s.y - p.y) > s.r * 1.2 + R() * 0.5) continue;
        s.p += amount;
        changed = true;
        if (s.p >= 1) {
          s.p = 0;
          if (s.stage < 2) s.stage++;
          else {
            s.strength--;
            s.stage = 0;
            if (s.strength <= 0) { s.gone = true; cleared = true; }
          }
        }
      }
      if (cleared) {
        const r = carEl.getBoundingClientRect();
        spots.filter(s => s.gone).forEach(s => api.sparkle(r.left + s.x / k, r.top + s.y / k, 5));
        spots = spots.filter(s => !s.gone);
      }
      const now = performance.now();
      if (now - lastFx > 70) {
        lastFx = now;
        if (tool === 'water') fx('drop', p.cx, p.cy, 3);
        else if (tool === 'soap') fx('bub', p.cx, p.cy, 2);
      }
      if (changed) { redraw(); updateHint(false); }
      if (!spots.length) finish();
    }

    function fx(cls, x, y, n) {
      const sr = el.getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        const d = document.createElement('div');
        d.className = cls;
        if (cls === 'bub') { const s = 14 + Math.random() * 22; d.style.width = d.style.height = s + 'px'; }
        d.style.left = (x - sr.left + (Math.random() - 0.5) * 60) + 'px';
        d.style.top = (y - sr.top + (Math.random() - 0.5) * 40) + 'px';
        d.style.setProperty('--dx', (Math.random() - 0.5) * 60 + 'px');
        el.appendChild(d);
        setTimeout(() => d.remove(), 1200);
      }
    }

    function moveCursor(e) {
      const sr = stage.getBoundingClientRect();
      cursor.textContent = TOOLS.find(t => t.id === tool).e;
      cursor.style.left = (e.clientX - sr.left) + 'px';
      cursor.style.top = (e.clientY - sr.top) + 'px';
    }

    stage.addEventListener('pointerdown', e => {
      if (busy || !sil) return;
      down = true; stage.setPointerCapture(e.pointerId);
      cursor.style.display = 'block'; moveCursor(e);
      last = local(e);
      apply(last, 0.3); // тап засчитывается сильнее, чтобы хватало 3–4 тапов
    });
    stage.addEventListener('pointermove', e => {
      if (!down || busy) return;
      moveCursor(e);
      const p = local(e);
      const dist = Math.hypot(p.x - last.x, p.y - last.y), step = R() * 0.5;
      const n = Math.min(12, Math.floor(dist / step));
      for (let i = 1; i <= n && !busy; i++) {
        apply({ x: last.x + (p.x - last.x) * i / n, y: last.y + (p.y - last.y) * i / n, cx: p.cx, cy: p.cy }, 0.07);
      }
      if (n) last = p;
    });
    const up = () => { down = false; cursor.style.display = 'none'; };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);

    function finish() {
      if (busy) return;
      busy = true;
      toolBtns.forEach(b => b.classList.remove('hint'));
      ctx.clearRect(0, 0, cv.width, cv.height);
      const r = carEl.getBoundingClientRect();
      for (let i = 0; i < 4; i++) setTimeout(() => api.sparkle(r.left + Math.random() * r.width, r.top + Math.random() * r.height * 0.8, 6), i * 180);
      api.sfx.ding();
      api.say(api.pick(['Чистая машина! Би-би!', 'Блестит! Ура!', api.praise()]));
      const washed = api.store.get('carwash.n', 0) + 1;
      api.store.set('carwash.n', washed);
      setTimeout(() => {
        api.sfx.honk();
        carEl.className = 'cw-car drive';
        carEl.style.transform = `translateX(${innerWidth}px)`;
        setTimeout(() => {
          const next = () => {
            idx = (idx + 1) % CARS.length;
            api.store.set('carwash.i', idx);
            carEl.className = 'cw-car';
            carEl.style.transform = `translateX(${-innerWidth}px)`;
            loadCar(false);
            requestAnimationFrame(() => requestAnimationFrame(() => {
              carEl.className = 'cw-car arrive';
              carEl.style.transform = 'translateX(0)';
              api.sfx.whoosh();
            }));
          };
          if (washed % 4 === 0) api.celebrate(next); else next();
        }, 1000);
      }, 1400);
    }

    const onResize = () => { if (!busy) { busy = true; loadCar(false); } };
    addEventListener('resize', onResize);
    loadCar(true);
    return () => { removeEventListener('resize', onResize); cancelAnimationFrame(raf); };
  },
};
