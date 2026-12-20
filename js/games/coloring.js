import { svg, ART, ORDER, fillCount } from '../art.js';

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

    function picker() {
      api.setBack(null);
      el.innerHTML = `<div class="picker">${ORDER.map(id => {
        const st = api.store.get(key(id), null);
        return `<button class="pick" data-id="${id}" aria-label="${ART[id].name}">${svg(id, st ? 'saved' : 'blank', st && st.c)}${st && st.done ? '<span class="badge">⭐</span>' : ''}</button>`;
      }).join('')}</div>`;
      el.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => { api.sfx.pop(); paint(b.dataset.id); }));
    }

    function paint(id) {
      api.setBack(picker);
      const n = fillCount(id);
      const st = api.store.get(key(id), null) || { c: Array(n).fill(null), done: false };
      el.innerHTML = `
        <div class="col-wrap">
          <div class="col-pic">${svg(id, 'saved', st.c)}</div>
          <div class="palette">${COLORS.map(([c, nm]) => `<button class="sw${c === color ? ' on' : ''}" style="--c:${c}" data-c="${c}" aria-label="${nm}"></button>`).join('')}</div>
        </div>`;
      api.say(ART[id].name + '! Выбирай цвет и раскрашивай.');
      el.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => {
        color = b.dataset.c;
        el.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
        api.sfx.tap();
        api.say(COLORS.find(c => c[0] === color)[1]);
      }));
      const pic = el.querySelector('.col-pic svg');
      pic.addEventListener('pointerdown', e => {
        const t = e.target.closest('.f');
        if (!t) return;
        const i = +t.dataset.i;
        t.setAttribute('fill', color);
        st.c[i] = color;
        api.sfx.pop();
        api.store.set(key(id), st);
        const filled = st.c.filter(Boolean).length;
        if (!st.done && filled >= Math.ceil(n * 0.85)) {
          st.done = true;
          api.store.set(key(id), st);
          setTimeout(() => api.celebrate(null, 'Какая красота! ' + api.praise()), 400);
        }
      });
    }

    picker();
  },
};
