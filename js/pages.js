// Раскраски, загруженные родителем на этот iPad. Хранятся только в IndexedDB этого устройства,
// на сайт и в код не попадают.
const DB = 'cg-pages', V = 1;
let dbp = null;

function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, V);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('pages')) d.createObjectStore('pages', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('fills')) d.createObjectStore('fills', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = () => rej(t.error);
  });
}

export async function listPages() {
  try {
    const all = await tx('pages', 'readonly', s => s.getAll());
    return (all || []).sort((a, b) => a.created - b.created).map(({ id, name, thumb, w, h, done }) => ({ id, name, thumb, w, h, done }));
  } catch (e) { return []; }
}
export const getPage = id => tx('pages', 'readonly', s => s.get(id));
export const getFill = id => tx('fills', 'readonly', s => s.get(id));
export const saveFill = (id, blob) => tx('fills', 'readwrite', s => s.put({ id, blob }));
export async function markDone(id) {
  const p = await getPage(id);
  if (p) { p.done = true; await tx('pages', 'readwrite', s => s.put(p)); }
}
export async function deletePage(id) {
  await tx('pages', 'readwrite', s => s.delete(id));
  await tx('fills', 'readwrite', s => s.delete(id));
}

const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const toBlob = (c, type = 'image/png') => new Promise(r => c.toBlob(r, type));

// Картинка → чистые чёрные линии на прозрачном фоне, обрезанные по рисунку.
export async function addPage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const MAX = 1400;
    const sc = Math.min(1, MAX / Math.max(img.width, img.height));
    const W = Math.round(img.width * sc), H = Math.round(img.height * sc);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
      const p = (y * W + i) * 4;
      if ((d[p] + d[p + 1] + d[p + 2]) / 3 < 150) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 <= x0 || y1 <= y0) throw new Error('empty');
    const m = 16;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    const src = x.getImageData(x0, y0, cw, ch);
    const out = new ImageData(cw, ch);
    for (let i = 0; i < src.data.length; i += 4) {
      const g = (src.data[i] + src.data[i + 1] + src.data[i + 2]) / 3;
      out.data[i] = out.data[i + 1] = out.data[i + 2] = 30;
      out.data[i + 3] = Math.max(0, Math.min(255, (235 - g) * 255 / 175));
    }
    const lc = document.createElement('canvas');
    lc.width = cw; lc.height = ch;
    lc.getContext('2d').putImageData(out, 0, 0);
    const lines = await toBlob(lc);
    const tc = document.createElement('canvas');
    const ts = 320 / Math.max(cw, ch);
    tc.width = Math.round(cw * ts); tc.height = Math.round(ch * ts);
    const tx2 = tc.getContext('2d');
    tx2.fillStyle = '#fff'; tx2.fillRect(0, 0, tc.width, tc.height);
    tx2.drawImage(lc, 0, 0, tc.width, tc.height);
    const thumb = tc.toDataURL('image/jpeg', 0.8);
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const name = file.name.replace(/\.[^.]+$/, '');
    await tx('pages', 'readwrite', s => s.put({ id, name, lines, thumb, w: cw, h: ch, created: Date.now(), done: false }));
    return id;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ——— Заливка ———
// Области между линиями: линии чуть утолщаем, чтобы цвет не «протекал» через щёлочки.
export function computeRegions(alpha, W, H) {
  const N = W * H;
  const wall = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (alpha[i] > 110) wall[i] = 1;
  const thick = wall.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (wall[i]) { thick[i - 1] = thick[i + 1] = thick[i - W] = thick[i + W] = 1; }
  }
  const label = new Int32Array(N).fill(-1);
  const sizes = [];
  const stack = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (thick[s] || label[s] >= 0) continue;
    const L = sizes.length;
    let top = 0, n = 0;
    stack[top++] = s; label[s] = L;
    while (top) {
      const i = stack[--top]; n++;
      const x = i % W;
      if (x > 0 && !thick[i - 1] && label[i - 1] < 0) { label[i - 1] = L; stack[top++] = i - 1; }
      if (x < W - 1 && !thick[i + 1] && label[i + 1] < 0) { label[i + 1] = L; stack[top++] = i + 1; }
      if (i >= W && !thick[i - W] && label[i - W] < 0) { label[i - W] = L; stack[top++] = i - W; }
      if (i < N - W && !thick[i + W] && label[i + W] < 0) { label[i + W] = L; stack[top++] = i + W; }
    }
    sizes.push(n);
  }
  // Пиксели «утолщения» отдаём соседней области, чтобы у линий не было белой каёмки.
  for (let pass = 0; pass < 2; pass++) {
    const next = label.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (label[i] >= 0) continue;
      const nb = label[i - 1] >= 0 ? label[i - 1] : label[i + 1] >= 0 ? label[i + 1] : label[i - W] >= 0 ? label[i - W] : label[i + W];
      if (nb >= 0) next[i] = nb;
    }
    label.set(next);
  }
  return { label, sizes };
}
