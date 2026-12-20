import { sfx, say, unlock, configure } from './sound.js';
import { mascot } from './art.js';
import { listPages, addPage, deletePage } from './pages.js';
import carwash from './games/carwash.js';
import coloring from './games/coloring.js';
import maze from './games/maze.js';
import memory from './games/memory.js';

const GAMES = [carwash, coloring, maze, memory];

// ——— Хранилище (только на этом iPad) ———
const P = 'cg.';
export const store = {
  get(k, d) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};

const settings = () => store.get('settings', { sound: true, voice: true, name: '' });
configure(settings());

const PRAISE = ['Молодец', 'Ура', 'Здорово', 'Супер', 'Отлично', 'Ты справился'];
const pick = a => a[Math.floor(Math.random() * a.length)];

const app = document.getElementById('app');
const backBtn = document.getElementById('back');
let cleanup = null;
let onBack = null;
let gen = 0; // номер текущего экрана: отложенные действия старого экрана не срабатывают

const ICON_HOME = '<svg viewBox="0 0 48 48"><path d="M8 24 L24 9 L40 24 M13 20 V39 H35 V20" fill="none" stroke="#263238" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="20" y="27" width="8" height="12" fill="#ff7043"/></svg>';
const ICON_BACK = '<svg viewBox="0 0 48 48"><path d="M28 10 L14 24 L28 38" fill="none" stroke="#263238" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const api = {
  store, sfx, say, pick,
  name() { return settings().name.trim(); },
  photos() { return store.get('photos', []); },
  praise() { const n = api.name(); return pick(PRAISE) + (n ? ', ' + n : '') + '!'; },
  // Кнопка в левом верхнем углу: fn — шаг назад внутри игры, null — домой.
  setBack(fn) {
    onBack = fn;
    backBtn.innerHTML = fn ? ICON_BACK : ICON_HOME;
  },
  celebrate(cb, text) { const g = gen; celebrate(() => { if (g === gen && cb) cb(); }, text); },
  sparkle(x, y, n = 8, host = document.body) { sparkle(x, y, n, host); },
};

backBtn.addEventListener('click', () => {
  sfx.tap();
  if (onBack) onBack(); else home();
});

function clear() {
  gen++;
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } }
  cleanup = null;
  app.innerHTML = '';
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

function openGame(g) {
  clear();
  document.body.dataset.screen = g.id;
  backBtn.hidden = false;
  api.setBack(null);
  const el = document.createElement('div');
  el.className = 'screen game-' + g.id;
  app.appendChild(el);
  cleanup = g.start(el, api) || null;
}

// ——— Главный экран ———
function home() {
  clear();
  document.body.dataset.screen = 'home';
  backBtn.hidden = true;
  app.innerHTML = `
    <div class="screen home">
      <div class="hills"></div>
      <div class="home-cat">${mascot('cat-svg')}</div>
      <div class="tiles">${GAMES.map((g, i) => `
        <button class="tile" data-i="${i}" style="--c:${g.color}" aria-label="${g.title}">${g.tile()}</button>`).join('')}
      </div>
      <button class="parent" aria-label="Для родителей"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" class="ring"/><text x="20" y="27" text-anchor="middle" font-size="18">⚙︎</text></svg></button>
    </div>`;
  app.querySelectorAll('.tile').forEach(b => b.addEventListener('click', () => {
    sfx.pop();
    const g = GAMES[+b.dataset.i];
    say(g.title);
    openGame(g);
  }));
  const cat = app.querySelector('.home-cat');
  cat.addEventListener('click', () => {
    sfx.honk();
    cat.classList.remove('jump'); void cat.offsetWidth; cat.classList.add('jump');
    say(pick(['Привет! Во что поиграем?', 'Мяу! Выбирай игру!', 'Поехали играть!']));
  });
  setupParent(app.querySelector('.parent'));
}

// ——— Праздник ———
function celebrate(cb, text) {
  const ov = document.createElement('div');
  ov.className = 'celebrate';
  ov.innerHTML = `<canvas></canvas><div class="cel-cat">${mascot()}</div>`;
  document.body.appendChild(ov);
  sfx.fanfare();
  say(text || api.praise());
  const cv = ov.querySelector('canvas');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const c = cv.getContext('2d');
  const cols = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#fb8c00', '#f06292'];
  const bits = Array.from({ length: 140 }, () => ({
    x: Math.random() * cv.width, y: -Math.random() * cv.height * 0.6,
    vx: (Math.random() - 0.5) * 4 * dpr, vy: (2 + Math.random() * 4) * dpr,
    r: (5 + Math.random() * 7) * dpr, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
    col: pick(cols), star: Math.random() < 0.3,
  }));
  let alive = true;
  const t0 = performance.now();
  (function frame(t) {
    if (!alive) return;
    c.clearRect(0, 0, cv.width, cv.height);
    for (const b of bits) {
      b.x += b.vx; b.y += b.vy; b.a += b.va; b.vy += 0.04 * dpr;
      c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = b.col;
      if (b.star) { c.font = `${b.r * 3}px sans-serif`; c.fillText('⭐', -b.r, b.r); }
      else c.fillRect(-b.r, -b.r / 2, b.r * 2, b.r);
      c.restore();
    }
    if (t - t0 < 3000) requestAnimationFrame(frame);
  })(t0);
  let done = false;
  const finish = () => {
    if (done) return; done = true; alive = false;
    ov.classList.add('out');
    setTimeout(() => { ov.remove(); cb && cb(); }, 250);
  };
  setTimeout(finish, 2600);
  ov.addEventListener('click', () => { if (performance.now() - t0 > 900) finish(); });
}

function sparkle(x, y, n, host) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.textContent = pick(['✨', '⭐', '✨']);
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90;
    s.style.left = x + 'px'; s.style.top = y + 'px';
    s.style.setProperty('--dx', Math.cos(a) * d + 'px');
    s.style.setProperty('--dy', Math.sin(a) * d + 'px');
    host.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }
}

// ——— Уголок для родителей (долгое нажатие 3 секунды) ———
function setupParent(btn) {
  let timer = null;
  const start = e => {
    e.preventDefault();
    btn.classList.add('holding');
    timer = setTimeout(() => { btn.classList.remove('holding'); openParent(); }, 3000);
  };
  const stop = () => { clearTimeout(timer); btn.classList.remove('holding'); };
  btn.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, stop));
}

function openParent() {
  const s = settings();
  const ov = document.createElement('div');
  ov.className = 'parent-panel';
  ov.innerHTML = `
    <div class="pp">
      <h2>Для родителей</h2>
      <label class="row">Имя ребёнка (для похвалы голосом)
        <input id="pp-name" type="text" maxlength="20" value="" autocomplete="off"></label>
      <label class="row chk"><input id="pp-sound" type="checkbox"> Звуки</label>
      <label class="row chk"><input id="pp-voice" type="checkbox"> Голосовые подсказки</label>
      <div class="row">Фото для memory «Моя семья» (до 12, хранятся только на этом iPad)
        <div class="pp-photos"></div>
        <label class="pp-btn">Добавить фото<input id="pp-file" type="file" accept="image/*" multiple hidden></label>
        <p class="pp-msg" role="status"></p>
      </div>
      <div class="row">Раскраски из файлов (хранятся только на этом iPad)
        <div class="pp-photos pp-pages"></div>
        <label class="pp-btn">Добавить раскраски<input id="pp-pages" type="file" accept="image/*" multiple hidden></label>
        <p class="pp-msg pp-pmsg" role="status"></p>
      </div>
      <div class="row"><button class="pp-btn danger" id="pp-reset">Сбросить прогресс игр</button></div>
      <p class="pp-hint">Совет: включите «Гид-доступ» (Настройки → Универсальный доступ), чтобы ребёнок не выходил из приложения.</p>
      <button class="pp-btn primary" id="pp-close">Готово</button>
    </div>`;
  document.body.appendChild(ov);
  const $ = id => ov.querySelector('#' + id);
  $('pp-name').value = s.name || '';
  $('pp-sound').checked = s.sound;
  $('pp-voice').checked = s.voice;
  const msg = ov.querySelector('.pp-msg');

  const drawPhotos = () => {
    const ph = store.get('photos', []);
    ov.querySelector('.pp-photos').innerHTML = ph.map((src, i) =>
      `<div class="pp-ph"><img src="${src}" alt=""><button data-i="${i}" aria-label="Удалить">×</button></div>`).join('');
    ov.querySelectorAll('.pp-ph button').forEach(b => b.onclick = () => {
      const a = store.get('photos', []); a.splice(+b.dataset.i, 1); store.set('photos', a); drawPhotos();
    });
  };
  drawPhotos();

  $('pp-file').addEventListener('change', async e => {
    const files = [...e.target.files];
    let ph = store.get('photos', []);
    msg.textContent = 'Загружаю…';
    for (const f of files) {
      if (ph.length >= 12) break;
      try { ph.push(await shrink(f)); } catch (err) { /* пропускаем файл, который не открылся */ }
    }
    msg.textContent = store.set('photos', ph) ? `Фото: ${ph.length}` : 'Не хватило места, попробуйте меньше фото';
    e.target.value = '';
    drawPhotos();
  });

  const pmsg = ov.querySelector('.pp-pmsg');
  const drawPages = async () => {
    const pages = await listPages();
    const box = ov.querySelector('.pp-pages');
    box.innerHTML = pages.map(p => `<div class="pp-ph"><img src="${p.thumb}" alt=""><button data-id="${p.id}" aria-label="Удалить">×</button></div>`).join('');
    box.querySelectorAll('button').forEach(b => b.onclick = async () => { await deletePage(b.dataset.id); drawPages(); });
    if (!pmsg.textContent) pmsg.textContent = pages.length ? `Раскрасок: ${pages.length}` : '';
  };
  drawPages();
  $('pp-pages').addEventListener('change', async e => {
    const files = [...e.target.files];
    let ok = 0, bad = 0;
    for (const [i, f] of files.entries()) {
      pmsg.textContent = `Загружаю ${i + 1} из ${files.length}…`;
      try { await addPage(f); ok++; } catch (err) { bad++; }
    }
    e.target.value = '';
    pmsg.textContent = `Добавлено: ${ok}` + (bad ? `, не получилось: ${bad}` : '');
    drawPages();
  });

  let resetArmed = false;
  $('pp-reset').onclick = () => {
    if (!resetArmed) { resetArmed = true; $('pp-reset').textContent = 'Точно сбросить? Нажмите ещё раз'; return; }
    Object.keys(localStorage).filter(k => k.startsWith(P) && !/^cg\.(settings|photos)$/.test(k)).forEach(k => localStorage.removeItem(k));
    $('pp-reset').textContent = 'Прогресс сброшен';
  };

  $('pp-close').onclick = () => {
    const ns = { name: $('pp-name').value.trim(), sound: $('pp-sound').checked, voice: $('pp-voice').checked };
    store.set('settings', ns);
    configure(ns);
    ov.remove();
  };
}

function shrink(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const S = 360, side = Math.min(img.width, img.height);
      const cv = document.createElement('canvas');
      cv.width = cv.height = S;
      cv.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
      URL.revokeObjectURL(url);
      res(cv.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}

// Первое касание включает звук и голос (так требует iPad).
addEventListener('pointerdown', unlock, { capture: true });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

home();
