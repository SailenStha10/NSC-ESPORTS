const KEY = 'nsc-esports-sound';
let ctx;

export const soundOn = () => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } };
export const setSound = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage unavailable */ } };

const TUNES = { score: [660, 880], draw: [440, 550, 660], win: [523, 659, 784, 1047, 784, 1047] };

export function play(name) {
  if (!soundOn()) return;
  try {
    ctx ??= new AudioContext();
    TUNES[name].forEach((hz, i) => {
      const at = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.18, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.17);
    });
  } catch { /* no audio device */ }
}
