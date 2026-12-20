import { svg, ART } from '../art.js';

const CARS = ['car', 'fire', 'bus', 'police', 'tractor', 'ambulance', 'dump', 'excavator', 'train', 'lunokhod'];
const TOOLS = [
  { id: 'sponge', e: '🧽', name: 'Губка' },
  { id: 'soap', e: '🧼', name: 'Мыло' },
  { id: 'water', e: '💧', name: 'Вода' },
];

export default {
  id: 'carwash',
  title: 'Автомойка',
  color: '#29b6f6',
  tile: () => svg('car', 'color', null, { noBg: true, viewBox: '20 60 370 200' }).replace('</g></svg>',
    '<circle cx="120" cy="120" r="22" fill="#fff" fill-opacity=".85" stroke="#b3e5fc"/><circle cx="160" cy="88" r="14" fill="#fff" fill-opacity=".85" stroke="#b3e5fc"/><circle cx="300" cy="120" r="18" fill="#fff" fill-opacity=".85" stroke="#b3e5fc"/></g></svg>'),

  start(el, api) {
    let idx = api.store.get('carwash.i', 0) % CARS.length;
    let tool = 'sponge';
    let busy = false;
    el.innerHTML = `
      <div class="cw-wall"></div><div class="cw-arch"></div>
      <div class="cw-stage"><div class="cw-car"></div><div class="cursor"></div></div>
      <div class="tools">${TOOLS.map(t => `<button class="tool${t.id === tool ? ' on' : ''}" data-t="${t.id}" aria-label="${t.name}">${t.e}</button>`).join('')}</div>`;
    const stage = el.querySelector('.cw-stage');
    const carEl = el.querySelector('.cw-car');
    const cursor = el.querySelector('.cursor');
    let dirt, foam, dc, fc, sil, k = 1, initialDirt = 1, carPixels = 1, hinted = false;

    el.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => {
      tool = b.dataset.t;
      el.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x === b));
      api.sfx.tap();
      api.say(TOOLS.find(t => t.id === tool).name);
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
      carEl.innerHTML = svg(id, 'color', null, { noBg: true }) + '<canvas class="dirt"></canvas><canvas class="foam"></canvas>';
      dirt = carEl.querySelector('.dirt'); foam = carEl.querySelector('.foam');
      const dpr = Math.min(devicePixelRatio || 1, 2);
      k = dpr;
      [dirt, foam].forEach(c => { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); });
      dc = dirt.getContext('2d'); fc = foam.getContext('2d');
      const img = new Image();
      img.onload = () => {
        sil = document.createElement('canvas');
        sil.width = dirt.width; sil.height = dirt.height;
        sil.getContext('2d').drawImage(img, 0, 0, sil.width, sil.height);
        paintDirt();
        busy = false;
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(id, 'sil', null, { noBg: true }));
      api.say(first ? 'Помой машину! Выбирай губку, мыло или воду.' : ART[id].name + '! Помой меня!');
    }

    function paintDirt() {
      const W = dirt.width, H = dirt.height;
      dc.clearRect(0, 0, W, H);
      const cols = ['#795548', '#6d4c41', '#8d6e63', '#5d4037'];
      for (let i = 0; i < 15; i++) {
        const x = W * (0.1 + Math.random() * 0.8), y = H * (0.15 + Math.random() * 0.7);
        const r = W * (0.035 + Math.random() * 0.05);
        dc.fillStyle = cols[i % cols.length];
        dc.globalAlpha = 0.92;
        for (let j = 0; j < 5; j++) {
          dc.beginPath();
          dc.arc(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, r * (0.5 + Math.random() * 0.5), 0, Math.PI * 2);
          dc.fill();
        }
      }
      for (let i = 0; i < 70; i++) {
        dc.beginPath();
        dc.arc(Math.random() * W, Math.random() * H, W * (0.004 + Math.random() * 0.01), 0, Math.PI * 2);
        dc.fill();
      }
      dc.globalAlpha = 1;
      dc.globalCompositeOperation = 'destination-in';
      dc.drawImage(sil, 0, 0);
      dc.globalCompositeOperation = 'source-over';
      initialDirt = Math.max(1, count(dc));
      carPixels = Math.max(1, count(sil.getContext('2d')));
    }

    function count(ctx) {
      const d = ctx.getImageData(0, 0, dirt.width, dirt.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 40) n++;
      return n;
    }

    // ——— Касания ———
    let down = false, last = null, foamDirty = false, lastSfx = 0, lastFx = 0, lastCheck = 0;
    const R = () => dirt.width * 0.085;

    function local(e) {
      const r = carEl.getBoundingClientRect();
      return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, cx: e.clientX, cy: e.clientY };
    }

    function erase(ctx, x, y, r) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    function addFoam(x, y, r) {
      for (let i = 0; i < 6; i++) {
        const bx = x + (Math.random() - 0.5) * r * 1.4, by = y + (Math.random() - 0.5) * r * 1.4, br = r * (0.18 + Math.random() * 0.25);
        fc.beginPath(); fc.arc(bx, by, br, 0, Math.PI * 2);
        fc.fillStyle = 'rgba(255,255,255,.95)'; fc.fill();
        fc.lineWidth = 2 * k; fc.strokeStyle = '#b3e5fc'; fc.stroke();
      }
      foamDirty = true;
    }

    function maskFoam() {
      if (!foamDirty || !sil) return;
      fc.globalCompositeOperation = 'destination-in';
      fc.drawImage(sil, 0, 0);
      fc.globalCompositeOperation = 'source-over';
      foamDirty = false;
    }

    function apply(p) {
      const r = R();
      const now = performance.now();
      if (tool === 'sponge') {
        erase(dc, p.x, p.y, r);
        if (now - lastSfx > 110) { api.sfx.scrub(); lastSfx = now; }
      } else if (tool === 'water') {
        erase(dc, p.x, p.y, r * 1.1); erase(fc, p.x, p.y, r * 1.2);
        if (now - lastSfx > 250) { api.sfx.splash(); lastSfx = now; }
        if (now - lastFx > 60) { fx('drop', p.cx, p.cy, 3); lastFx = now; }
      } else {
        addFoam(p.x, p.y, r);
        if (now - lastSfx > 90) { api.sfx.bubble(); lastSfx = now; }
        if (now - lastFx > 120) { fx('bub', p.cx, p.cy, 2); lastFx = now; }
      }
    }

    function fx(cls, x, y, n) {
      const sr = el.getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        const d = document.createElement('div');
        d.className = cls;
        const s = cls === 'bub' ? 14 + Math.random() * 22 : 0;
        if (s) { d.style.width = d.style.height = s + 'px'; }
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
      last = local(e); apply(last);
    });
    stage.addEventListener('pointermove', e => {
      if (!down || busy) return;
      moveCursor(e);
      const p = local(e);
      const dist = Math.hypot(p.x - last.x, p.y - last.y), step = R() * 0.5;
      const n = Math.max(1, Math.ceil(dist / step));
      for (let i = 1; i <= n; i++) {
        apply({ x: last.x + (p.x - last.x) * i / n, y: last.y + (p.y - last.y) * i / n, cx: p.cx, cy: p.cy });
      }
      last = p;
      if (performance.now() - lastCheck > 400) { lastCheck = performance.now(); maskFoam(); check(false); }
    });
    const up = () => {
      if (!down) return;
      down = false; cursor.style.display = 'none';
      maskFoam(); check(true);
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);

    function check(final) {
      if (busy || !sil) return;
      const d = count(dc) / initialDirt;
      const f = count(fc) / carPixels;
      if (d < 0.035 && f < 0.012) return finish();
      if (final && d < 0.035 && !hinted) { hinted = true; api.say('Теперь смой пену водой!'); }
    }

    function finish() {
      busy = true;
      dc.clearRect(0, 0, dirt.width, dirt.height);
      fc.clearRect(0, 0, foam.width, foam.height);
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
            hinted = false;
            carEl.className = 'cw-car';
            carEl.style.transform = `translateX(${-innerWidth}px)`;
            loadCar(false);
            busy = true;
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

    const onResize = () => { if (!busy) loadCar(false); };
    addEventListener('resize', onResize);
    busy = true;
    loadCar(true);
    return () => removeEventListener('resize', onResize);
  },
};
