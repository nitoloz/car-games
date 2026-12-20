// Звуки (синтез через Web Audio, без файлов) и голос (встроенный голос iPad).
const S = { sound: true, voice: true };
let ctx = null;
let voice = null;

export function configure(opts) { Object.assign(S, opts); }

export function unlock() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
  pickVoice();
}

function tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slideTo = null) {
  if (!S.sound || !ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(dur, vol = 0.15, freq = 1500, q = 1, when = 0) {
  if (!S.sound || !ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
}

export const sfx = {
  pop() { tone(500, 0.09, 'sine', 0.25, 0, 1100); },
  tap() { tone(700, 0.05, 'triangle', 0.12); },
  ding() { tone(880, 0.18, 'triangle', 0.2); tone(1320, 0.3, 'triangle', 0.15, 0.09); },
  star() { [988, 1319, 1568].forEach((f, i) => tone(f, 0.18, 'triangle', 0.15, i * 0.07)); },
  splash() { noise(0.3, 0.18, 1800, 0.6); },
  scrub() { noise(0.09, 0.08, 3500, 2); },
  bubble() { tone(300 + Math.random() * 500, 0.07, 'sine', 0.14, 0, 900 + Math.random() * 400); },
  honk() { tone(392, 0.14, 'square', 0.08); tone(392, 0.22, 'square', 0.08, 0.2); },
  whoosh() { noise(0.5, 0.14, 700, 0.5); },
  flip() { tone(420, 0.06, 'triangle', 0.1, 0, 620); },
  nope() { tone(260, 0.18, 'sine', 0.15, 0, 170); },
  step() { tone(520 + Math.random() * 60, 0.04, 'sine', 0.06); },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i > 3 ? 0.4 : 0.2, 'triangle', 0.16, i * 0.12)); },
};

function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang));
  voice = vs.find(v => /premium|enhanced|улучш/i.test(v.name)) || vs.find(v => /milena|милена/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = pickVoice;

export function say(text) {
  if (!S.voice || !text || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU';
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.pitch = 1.15;
    speechSynthesis.speak(u);
  } catch (e) { /* голоса нет — играем без него */ }
}
