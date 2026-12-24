// Fait jouer un robot pour mesurer la difficulté : « npm run balance ».
// Il attaque chaque meute, avec ou sans les sorts, et on regarde s'il s'en sort.
import { createGame, createMap, update, selectTarget, castSpell, spellStatus, getTarget, targetDistance, faitFace, FORET } from '../src/core/index.js';

const map = createMap(7), DT = 1 / 60, N = 60;

function fight(camp, seed, spells) {
  const s = createGame({ seed, map });
  const c = FORET.meutes[camp], h = s.hero;
  const pack = s.wolves.filter((w) => w.camp === camp);
  const l = Math.hypot(c.x, c.z);
  h.x = c.x * (1 - 13 / l); h.z = c.z * (1 - 13 / l);
  let wait = 0, perdu = 0;
  for (let t = 0; t < 90; t += DT) {
    if (!h.alive) return { win: false, hp: 0, t };
    if (pack.every((w) => w.mode === 'dead')) return { win: true, hp: h.hp, t };
    if (!getTarget(s)) {
      const next = pack.filter((w) => w.mode !== 'dead').sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
      selectTarget(s, next.id);
    }
    const w = getTarget(s), d = targetDistance(s);
    wait -= DT;
    if (spells && wait <= 0) {
      const near = pack.filter((o) => o.mode !== 'dead' && Math.hypot(o.x - h.x, o.z - h.z) < 3).length;
      const order = [d > 6 && 'charge', near >= 2 && 'tourbillon', near >= 1 && h.hp < 130 && 'bouclier', !w.bleed && 'entaille', near >= 1 && 'tourbillon'];
      const id = order.find((x) => x && spellStatus(s, x).usable);
      if (id) { castSpell(s, id); wait = 0.7; } // réflexes humains
    }
    // il s'oriente lui-même, comme un joueur : il tourne vers le loup avec un petit retard, et avance quand il est loin
    const dy = Math.atan2(w.x - h.x, w.z - h.z) - h.yaw, ecart = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (d > 2 || !faitFace(s, -0.35)) perdu += DT; else perdu = 0;
    const tourne = perdu > 0.25 ? -Math.max(-1, Math.min(1, ecart * 3)) : 0;
    update(s, { avance: d > 2 && Math.abs(ecart) < 0.8 ? 1 : 0, tourne }, DT);
  }
  return { win: false, hp: h.hp, t: 90 };
}

const rows = [];
for (const [name, camp] of [['1 loup', 0], ['2 loups', 3], ['3 loups', 6]]) {
  for (const spells of [false, true]) {
    const r = Array.from({ length: N }, (_, i) => fight(camp, i + 1, spells));
    const avg = (f) => r.reduce((a, x) => a + f(x), 0) / N;
    rows.push({ meute: name, sorts: spells ? 'oui' : 'non', victoires: `${Math.round(avg((x) => x.win) * 100)} %`, 'PV restants': Math.round(avg((x) => x.hp)), durée: `${avg((x) => x.t).toFixed(1)} s` });
  }
}
console.table(rows);
