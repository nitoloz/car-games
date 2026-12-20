import { svg, ART, ORDER, fillCount } from '../art.js';
import { listPages, getPage, getFill, saveFill, markDone, computeRegions } from '../pages.js';

const COLORS = [
  ['#e53935', 'Красный'], ['#fb8c00', 'Оранжевый'], ['#fdd835', 'Жёлтый'], ['#8bc34a', 'Салатовый'],
  ['#2e7d32', 'Зелёный'], ['#4fc3f7', 'Голубой'], ['#1e40af', 'Синий'], ['#8e24aa', 'Фиолетовый'],
  ['#f06292', 'Розовый'], ['#8d6e63', 'Коричневый'], ['#263238', 'Чёрный'], ['#ffffff', 'Белый'],
];

const key = id => 'color.' + id;

export default {
  id: 'coloring',
  title: 'Раскраска',
  color: '#ffb74d',
  tile: () => {
    // Наполовину раскрашенный динозавр.
    const n = fillCount('trex');
    const cols = Array.from({ length: n }, (_, i) => (i % 3 === 0 ? null : undefined));
    let s = svg('trex', 'color', null, { noBg: true, viewBox: '0 40 400 240' });
    // Белим часть областей, чтобы было видно «ещё раскрашивать».
    let i = 0;
    s = s.replace(/fill="#[0-9a-f]{6}" class="f"/g, m => (cols[i++] === null ? 'fill="#fff" class="f"' : m));
    return s;
  },

  start(el, api) {
    let color = COLORS[0][0];

    let gen = 0;

    async function picker() {
      const my = ++gen;
      api.setBack(null);
      const own = await listPages();
      if (my !== gen) return;
      el.innerHTML = `<div class="picker">${own.map(p => `<button class="pick" data-p="${p.id}" aria-label="Раскраска"><img src="${p.thumb}" alt="">${p.done ? '<span class="badge">⭐</span>' : ''}</button>`).join('')}${ORDER.map(id => {
        const st = api.store.get(key(id), null);
        return `<button class="pick" data-id="${id}" aria-label="${ART[id].name}">${svg(id, st ? 'saved' : 'blank', st && st.c)}${st && st.done ? '<span class="badge">⭐</span>' : ''}</button>`;
      }).join('')}</div>`;
      el.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => {
        api.sfx.pop();
        if (b.dataset.p) paintPage(b.dataset.p); else paint(b.dataset.id);
      }));
    }

    const palette = () => `<div class="palette">${COLORS.map(([c, nm]) => `<button class="sw${c === color ? ' on' : ''}" style="--c:${c}" data-c="${c}" aria-label="${nm}"></button>`).join('')}</div>`;
    function bindPalette() {
      el.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => {
        color = b.dataset.c;
        el.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
        api.sfx.tap();
        api.say(COLORS.find(c => c[0] === color)[1]);
      }));
    }
    const celebrateOnce = () => setTimeout(() => api.celebrate(null, 'Какая красота! ' + api.praise()), 400);

    // Наши рисунки: каждая область — отдельная фигура.
    function paint(id) {
      ++gen;
      api.setBack(picker);
      const n = fillCount(id);
      const st = api.store.get(key(id), null) || { c: Array(n).fill(null), done: false };
      el.innerHTML = `<div class="col-wrap"><div class="col-pic">${svg(id, 'saved', st.c)}</div>${palette()}</div>`;
      bindPalette();
      api.say('Выбирай цвет и раскрашивай!');
      el.querySelector('.col-pic svg').addEventListener('pointerdown', e => {
        const t = e.target.closest('.f');
        if (!t) return;
        t.setAttribute('fill', color);
        st.c[+t.dataset.i] = color;
        api.sfx.pop();
        if (!st.done && st.c.filter(Boolean).length >= Math.ceil(n * 0.85)) { st.done = true; celebrateOnce(); }
        api.store.set(key(id), st);
      });
    }

    // Загруженные картинки: заливаем область между линиями.
    async function paintPage(id) {
      const my = ++gen;
      api.setBack(picker);
      el.innerHTML = `<div class="col-wrap"><div class="col-pic"><canvas class="col-canvas"></canvas></div>${palette()}</div>`;
      bindPalette();
      const page = await getPage(id);
      if (!page || my !== gen) return;
      const W = page.w, H = page.h;
      const lineImg = await createImageBitmap(page.lines);
      const fill = document.createElement('canvas');
      fill.width = W; fill.height = H;
      const fx = fill.getContext('2d', { willReadFrequently: true });
      fx.fillStyle = '#fff'; fx.fillRect(0, 0, W, H);
      const saved = await getFill(id);
      if (saved && saved.blob) fx.drawImage(await createImageBitmap(saved.blob), 0, 0);
      const lc = document.createElement('canvas');
      lc.width = W; lc.height = H;
      const lx = lc.getContext('2d', { willReadFrequently: true });
      lx.drawImage(lineImg, 0, 0);
      const la = lx.getImageData(0, 0, W, H).data;
      const alpha = new Uint8Array(W * H);
      for (let i = 0; i < alpha.length; i++) alpha[i] = la[i * 4 + 3];
      const { label, sizes } = computeRegions(alpha, W, H);
      if (my !== gen) return;
      const big = new Set();
      sizes.forEach((sz, i) => { if (sz > W * H * 0.003) big.add(i); });
      const painted = new Set();
      const view = el.querySelector('.col-canvas');
      view.width = W; view.height = H;
      const vx = view.getContext('2d');
      const draw = () => { vx.drawImage(fill, 0, 0); vx.drawImage(lineImg, 0, 0); };
      draw();
      api.say('Выбирай цвет и раскрашивай!');
      let saveT = 0;
      view.addEventListener('pointerdown', e => {
        const r = view.getBoundingClientRect();
        const x = Math.min(W - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * W)));
        const y = Math.min(H - 1, Math.max(0, Math.floor((e.clientY - r.top) / r.height * H)));
        let L = label[y * W + x];
        // Попал по линии — берём ближайшую область рядом.
        for (let d = 2; (L < 0 || sizes[L] < 40) && d < 16; d += 2) {
          for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]]) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
            const l2 = label[yy * W + xx];
            if (l2 >= 0 && sizes[l2] >= 40) { L = l2; break; }
          }
        }
        if (L < 0 || sizes[L] < 40) return;
        const img = fx.getImageData(0, 0, W, H);
        const d = img.data;
        const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
        for (let i = 0; i < label.length; i++) if (label[i] === L) { const p = i * 4; d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2]; }
        fx.putImageData(img, 0, 0);
        draw();
        api.sfx.pop();
        if (big.has(L)) painted.add(L);
        clearTimeout(saveT);
        saveT = setTimeout(() => fill.toBlob(b => { if (b) saveFill(id, b); }), 700);
        if (!page.done && big.size && painted.size >= Math.ceil(big.size * 0.75)) { page.done = true; markDone(id); celebrateOnce(); }
      });
    }

    picker();
    return () => { gen++; };
  },
};
