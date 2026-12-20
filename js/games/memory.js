import { svg, mascot } from '../art.js';

// Наборы карточек: e — эмодзи или a — рисунок, n — что говорит голос.
const SETS = [
  { id: 'farm', items: [['🐄', 'Корова. Му-у!'], ['🐷', 'Свинка. Хрю-хрю!'], ['🐑', 'Овечка. Бе-е!'], ['🐔', 'Курочка. Ко-ко-ко!'], ['🐴', 'Лошадка. И-го-го!'], ['🐶', 'Собачка. Гав-гав!'], ['🐱', 'Кошка. Мяу!'], ['🦆', 'Уточка. Кря-кря!']] },
  { id: 'wild', items: [['🦁', 'Лев. Р-р-р!'], ['🐘', 'Слон'], ['🦒', 'Жираф'], ['🐻', 'Медведь'], ['🦊', 'Лиса'], ['🐵', 'Обезьянка'], ['🐯', 'Тигр'], ['🐼', 'Панда']] },
  { id: 'cars', items: [['🚗', 'Машинка'], ['🚕', 'Такси'], ['🚙', 'Джип'], ['🏎️', 'Гоночная машина'], ['🚌', 'Автобус'], ['🚚', 'Грузовик'], ['🛵', 'Мотороллер'], ['🚲', 'Велосипед']] },
  { id: 'special', items: [['🚒', 'Пожарная. Виу-виу!'], ['🚓', 'Полиция. Виу-виу!'], ['🚑', 'Скорая помощь'], ['🚜', 'Трактор. Др-р-р!'], ['🚂', 'Паровоз. Ту-ту!'], ['🚁', 'Вертолёт'], ['🏗️', 'Подъёмный кран'], ['🚛', 'Фура. Би-би!']] },
  { id: 'dino', art: true, items: [['trex', 'Тираннозавр. Р-р-р!'], ['diplo', 'Диплодок'], ['trike', 'Трицератопс'], ['stego', 'Стегозавр'], ['ptero', 'Птеродактиль'], ['raptor', 'Велоцираптор'], ['ankylo', 'Анкилозавр'], ['babydino', 'Динозаврик']] },
  { id: 'space', items: [['🚀', 'Ракета'], ['🪐', 'Планета'], ['🌙', 'Луна'], ['⭐', 'Звезда'], ['🛸', 'Летающая тарелка'], ['🌍', 'Земля'], ['☀️', 'Солнце'], ['👨‍🚀', 'Космонавт'], ['☄️', 'Комета'], ['🛰️', 'Спутник']] },
  { id: 'sea', items: [['🐠', 'Рыбка'], ['🐙', 'Осьминог'], ['🐳', 'Кит'], ['🦀', 'Краб'], ['🐢', 'Черепаха'], ['🦈', 'Акула'], ['🐬', 'Дельфин'], ['🦑', 'Кальмар']] },
  { id: 'fruit', items: [['🍎', 'Яблоко'], ['🍐', 'Груша'], ['🍌', 'Банан'], ['🍓', 'Клубника'], ['🍇', 'Виноград'], ['🍒', 'Вишня'], ['🍊', 'Апельсин'], ['🍉', 'Арбуз']] },
  { id: 'winter', items: [['⛷️', 'Лыжник'], ['🎿', 'Лыжи'], ['⛄', 'Снеговик'], ['❄️', 'Снежинка'], ['🧤', 'Варежки'], ['🧣', 'Шарф'], ['🏂', 'Сноуборд'], ['🛷', 'Санки']] },
  { id: 'family', photos: true, items: [] },
];
const SIZES = [4, 6, 8, 12];

function bestGrid(n, W, H, gap) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cw = Math.min((W - gap * (cols - 1)) / cols, ((H - gap * (rows - 1)) / rows) * 0.8);
    if (!best || cw > best.cw) best = { cols, rows, cw, ch: cw / 0.8 };
  }
  return best;
}

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export default {
  id: 'memory',
  title: 'Найди пару',
  color: '#9575cd',
  tile: () => `<svg viewBox="0 0 400 300">
    <g transform="rotate(-8 130 150)"><rect x="60" y="50" width="140" height="190" rx="22" fill="#fff" stroke="#fff" stroke-width="8"/><text x="130" y="175" font-size="96" text-anchor="middle">🦖</text></g>
    <g transform="rotate(8 270 150)"><rect x="200" y="50" width="140" height="190" rx="22" fill="#ffca28" stroke="#fff" stroke-width="8"/><circle cx="270" cy="145" r="40" fill="#ffe082"/><text x="270" y="170" font-size="64" text-anchor="middle">❓</text></g></svg>`,

  start(el, api) {
    let timers = [];

    const items = set => set.photos
      ? api.photos().map((src, i) => [src, ''])
      : set.items;

    function sets() {
      timers.forEach(clearTimeout); timers = [];
      api.setBack(null);
      const list = SETS.filter(s => !s.photos || api.photos().length >= 2);
      el.innerHTML = `<div class="picker" style="--n:4">${list.map(s => {
        const it = items(s).slice(0, 4);
        return `<button class="setpick" data-s="${s.id}">${it.map(([x]) => `<span class="si">${s.photos ? `<img src="${x}" alt="">` : s.art ? svg(x, 'color', null, { noBg: true }) : x}</span>`).join('')}</button>`;
      }).join('')}</div>`;
      el.querySelectorAll('.setpick').forEach(b => b.addEventListener('click', () => {
        api.sfx.pop();
        const s = SETS.find(x => x.id === b.dataset.s);
        play(s, api.store.get('memory.lvl.' + s.id, 0));
      }));
    }

    function play(set, lvl) {
      timers.forEach(clearTimeout); timers = [];
      api.setBack(sets);
      const pool = shuffle([...items(set)]);
      const pairs = Math.min(SIZES[lvl] / 2, pool.length);
      const chosen = pool.slice(0, pairs);
      const deck = shuffle(chosen.flatMap((it, i) => [{ it, i }, { it, i }]));
      el.innerHTML = `<div class="dots">${SIZES.map((_, i) => `<button data-l="${i}" class="${i < lvl ? 'done' : ''}${i === lvl ? ' cur' : ''}" aria-label="Уровень ${i + 1}"></button>`).join('')}</div><div class="mm-board"></div>`;
      el.querySelectorAll('.dots button').forEach(b => b.addEventListener('click', () => { api.sfx.tap(); play(set, +b.dataset.l); }));
      const board = el.querySelector('.mm-board');
      const top = 80, side = 110, gap = 16;
      const W = el.clientWidth - side * 2, H = el.clientHeight - top - 24;
      const g = bestGrid(deck.length, W, H, gap);
      const bw = g.cols * g.cw + (g.cols - 1) * gap, bh = g.rows * g.ch + (g.rows - 1) * gap;
      Object.assign(board.style, {
        gridTemplateColumns: `repeat(${g.cols}, ${g.cw}px)`, gridAutoRows: g.ch + 'px', gap: gap + 'px',
        left: (el.clientWidth - bw) / 2 + 'px', top: top + (H - bh) / 2 + 'px',
      });
      board.style.setProperty('--fs', g.cw * 0.62 + 'px');
      const back = mascot();
      board.innerHTML = deck.map((c, k) => {
        const [x] = c.it;
        const face = set.photos ? `<img src="${x}" alt="">` : set.art ? svg(x, 'color', null, { noBg: true }) : `<span class="emo">${x}</span>`;
        return `<button class="card" data-k="${k}" aria-label="Карточка"><div class="in"><div class="backside">${back}</div><div class="face">${face}</div></div></button>`;
      }).join('');
      if (lvl === 0) api.say('Найди две одинаковые карточки!');

      let open = [], lock = false, found = 0;
      board.querySelectorAll('.card').forEach(b => b.addEventListener('click', () => {
        if (lock || b.classList.contains('open')) return;
        b.classList.add('open');
        api.sfx.flip();
        open.push(b);
        if (open.length < 2) return;
        const [a, c] = open;
        open = [];
        if (deck[+a.dataset.k].i === deck[+c.dataset.k].i) {
          found++;
          timers.push(setTimeout(() => {
            a.classList.add('matched'); c.classList.add('matched');
            api.sfx.ding();
            const said = deck[+a.dataset.k].it[1];
            api.say(said || api.pick(['Пара!', 'Нашёл!', 'Ура!']));
            if (found === pairs) {
              const next = Math.min(lvl + 1, SIZES.length - 1);
              api.store.set('memory.lvl.' + set.id, next);
              timers.push(setTimeout(() => api.celebrate(() => play(set, next)), 1100));
            }
          }, 350));
        } else {
          lock = true;
          timers.push(setTimeout(() => { a.classList.remove('open'); c.classList.remove('open'); lock = false; }, 1300));
        }
      }));
    }

    sets();
    return () => timers.forEach(clearTimeout);
  },
};
