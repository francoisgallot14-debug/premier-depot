// Planches de tous les effets, plusieurs instants par image. Choix par la taille de la fenêtre.
import { createWorld, drawCell, clearSheet } from './effets-scene.js';

const portrait = innerWidth / innerHeight < 1.25;
const cols = portrait ? 4 : 3;
const W = Math.floor(innerWidth / cols), H = portrait ? Math.round(W * 844 / 390) : Math.round(W * 390 / 844);
const rows = Math.max(1, Math.floor(innerHeight / H));
const CELLS = cols * rows;

/** Une planche : crée le monde, puis une image à chaque instant de `times` (secondes après `prep`). */
function sheet(name, { opts = {}, prep, times, zoom, during, dt = 1 / 60 }) {
  return { name, run: () => {
    clearSheet();
    const w = createWorld({ aspect: W / H, w: W, h: H, ...opts });
    prep?.(w);
    let t = 0, max = 0;
    times.slice(0, CELLS).forEach((goal, i) => {
      while (t < goal - 1e-6) { during?.(w, t); w.step(dt); t += dt; }
      const s = drawCell(w, (i % cols) * W, Math.floor(i / cols) * H, `${goal.toFixed(2)} s`, zoom);
      max = Math.max(max, s.fxCalls);
    });
    window.__max = Math.max(window.__max || 0, max);
    w.dispose();
  } };
}
const seq = (a, step) => Array.from({ length: CELLS }, (_, i) => a + i * step);
const face = [{ x: 0, z: 2.1 }];
const trois = [{ x: 0.3, z: 2.0 }, { x: -1.9, z: 0.6 }, { x: 1.8, z: -0.4 }];
const Z = portrait ? { zoom: 1.7, cx: 0.5, cy: 0.52 } : { zoom: 1.9, cx: 0.5, cy: 0.55 };

const list = [];
for (const dark of [false, true]) {
  const d = dark ? '-sombre' : '';
  const o = (x) => ({ dark, ...x });
  list.push(
    sheet(`epee${d}`, { opts: o({ wolves: face, passive: true }), prep: (w) => { w.target(1); w.until('swing'); w.run(0.1); }, times: seq(0, 1 / 30), zoom: Z }),
    sheet(`entaille${d}`, { opts: o({ wolves: face, passive: true }), prep: (w) => { w.target(1); w.run(0.8); w.cast('entaille'); w.run(0.06); }, times: seq(0, 0.05), zoom: Z }),
    sheet(`saignement${d}`, { opts: o({ wolves: face, passive: true }), prep: (w) => { w.target(1); w.run(0.8); w.cast('entaille'); w.run(1.12); }, times: seq(0, 0.09), zoom: Z }),
    sheet(`tourbillon${d}`, { opts: o({ wolves: trois, passive: true }), prep: (w) => { w.target(1); w.run(0.4); w.cast('tourbillon'); }, times: seq(0.08, 0.13) }),
    sheet(`tourbillon-fin${d}`, { opts: o({ wolves: trois, passive: true }), prep: (w) => { w.run(0.4); w.cast('tourbillon'); w.run(2.75); }, times: seq(0, 0.07) }),
    sheet(`bouclier${d}`, { opts: o({ wolves: [{ x: 0.9, z: 1.2 }] }), prep: (w) => { w.cast('bouclier'); }, times: seq(0.03, 0.09), zoom: Z }),
    sheet(`bouclier-brise${d}`, { opts: o({ wolves: trois }), prep: (w) => { w.cast('bouclier'); w.run(1.2); w.state.hero.shield.amount = 9; w.until('shield_end'); }, times: seq(0, 0.07), zoom: Z }),
    sheet(`charge${d}`, { opts: o({ wolves: [{ x: 0, z: 14, mode: 'idle' }], passive: true }), prep: (w) => { w.target(1); w.run(0.3); w.cast('charge'); }, times: seq(0.05, 0.1) }),
    sheet(`morsure${d}`, { opts: o({ wolves: [{ x: 0.9, z: 1.4 }] }), prep: (w) => { w.until('hit'); }, times: seq(0, 0.05), zoom: Z }),
    sheet(`mort${d}`, { opts: o({ wolves: [{ x: 0, z: 2.1, hp: 5 }], passive: true }), prep: (w) => { w.target(1); w.until('wolf_death'); }, times: seq(0, 0.08), zoom: Z }),
    sheet(`bouclier-temps${d}`, { opts: o({ wolves: [{ x: 0.9, z: 9, mode: 'idle' }] }), prep: (w) => { w.cast('bouclier'); w.run(6.55); }, times: seq(0, 0.14), zoom: Z }),
    sheet(`releve${d}`, { opts: o({ wolves: [] }), prep: (w) => { w.run(0.5); w.act([{ type: 'hero_revive', x: 0, z: 0 }]); }, times: seq(0.05, 0.1), zoom: Z }),
    sheet(`retour-loup${d}`, { opts: o({ wolves: [{ x: 1.2, z: 3, mode: 'idle' }], passive: true, hero: { hp: 160 } }), prep: (w) => { w.state.wolves[0].mode = 'return'; w.act([{ type: 'wolf_respawn', id: 1 }]); }, times: seq(0.05, 0.08), zoom: Z }),
    sheet(`cible${d}`, { opts: o({ wolves: [{ x: 0, z: 7, mode: 'idle' }], passive: true }), prep: (w) => { w.run(0.2); w.target(1); w.joy.y = 1; }, times: seq(0.05, portrait ? 0.16 : 0.15), zoom: Z }),
  );
}
window.__shots = list.filter((s) => !window.__only || window.__only.includes(s.name));
