// Vue de dessus des trois zones, pour vérifier la carte d'un coup d'œil : node scripts/shot.mjs demo/monde-vue.js --out test-output/monde --size 1200x1200
import { createMap } from '../src/core/map.js';
import { ZONES, ACCESSOIRES } from '../src/core/zones.js';

const T = 1200, cv = document.getElementById('c'), g = cv.getContext('2d');
cv.width = cv.height = T;
const SOL = { foret: [86, 128, 74], marais: [118, 120, 84], cols: [206, 216, 226] };
const EAU = { foret: '#4f8fb0', marais: '#4b6d6a', cols: '#a9d3ea' };
const ARBRE = { chene: '#2f6a3a', sapin: '#1f5140', bouleau: '#7fa05a', mort: '#6b5b4c', saule: '#5d7a45' };

function dessine(id) {
  const Z = ZONES[id], map = createMap(id, 7), k = T / 2 / (Z.rayon + 7), X = (x) => T / 2 + x * k, Y = X;
  // relief ombré, comme sur une carte
  const im = g.createImageData(T, T), c = SOL[id];
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const x = (i - T / 2) / k, z = (j - T / 2) / k, q = (j * T + i) * 4, d = Math.hypot(x, z);
    const h = map.height(x, z), pente = (h - map.height(x + 0.8, z + 0.8)) * 0.55;
    let l = 0.82 - pente * 0.6 + h * 0.018; if (d > Z.rayon) l *= 0.6;
    const p = map.profondeur(x, z) > 0.02 ? 0.72 : 0;
    const e = [parseInt(EAU[id].slice(1, 3), 16), parseInt(EAU[id].slice(3, 5), 16), parseInt(EAU[id].slice(5, 7), 16)];
    for (let n = 0; n < 3; n++) im.data[q + n] = c[n] * l * (1 - p) + e[n] * p * (0.9 + map.profondeur(x, z) * 0.3);
    im.data[q + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const rond = (x, z, r, coul, plein = true, w = 1.5) => { g.beginPath(); g.arc(X(x), Y(z), Math.max(1.5, r * k), 0, 7); if (plein) { g.fillStyle = coul; g.fill(); } else { g.strokeStyle = coul; g.lineWidth = w; g.stroke(); } };
  if (Z.gel) for (const e of map.eaux) rond(e.x, e.z, e.r, EAU[id]);
  const chemin = (l, coul, w, tirets = []) => { g.beginPath(); l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p.x), Y(p.z))); g.strokeStyle = coul; g.lineWidth = w; g.setLineDash(tirets); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.setLineDash([]); };
  for (const t of map.trails) chemin(t, 'rgba(214,184,128,.85)', Z.largeurSentier * 2 * k);
  for (const t of map.coulees) chemin(t, 'rgba(255,255,255,.35)', 2, [5, 6]);
  for (const t of map.trees) rond(t.x, t.z, t.edge ? 1.3 : 0.95 * t.scale, ARBRE[t.type]);
  for (const r of map.rocks) rond(r.x, r.z, r.r, r.mur ? '#6d7480' : '#9a9fa6');
  for (const r of map.stumps) rond(r.x, r.z, r.r, '#7a5636');
  for (const p of map.props) {
    const f = ACCESSOIRES[p.type]; g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(-p.rot); g.scale(k * p.s, k * p.s);
    g.fillStyle = p.type === 'pont_bois' ? '#b98a55' : p.type === 'veilleuse' ? '#ffcf6b' : /tente|hutte/.test(p.type) ? '#c9683c' : /palissade|tonneau|caisse|charrette|etal|barque|tronc/.test(p.type) ? '#5d3f27' : '#e4e0d4';
    g.fillRect(-f.l / 2, -f.p / 2, f.l, f.p); g.restore();
  }
  rond(Z.refuge.x, Z.refuge.z, Z.refuge.r, '#fff2b0', false, 3);
  g.font = 'bold 13px sans-serif'; g.textAlign = 'center';
  const mot = (t, x, z, coul, dy = 0) => { g.lineWidth = 3.5; g.strokeStyle = 'rgba(20,20,25,.85)'; g.strokeText(t, X(x), Y(z) + dy); g.fillStyle = coul; g.fillText(t, X(x), Y(z) + dy); };
  for (const m of Z.meutes) { rond(m.x, m.z, m.r, m.rang ? '#ff3d3d' : '#ff9d6b', false, 2); mot(`${m.n} ${m.espece} ${m.niveaux.join('-')}`, m.x, m.z, m.rang ? '#ff8a8a' : '#ffd2b8', 4); }
  for (const l of Z.lieux) mot(l.nom, l.x, l.z, '#fff', -l.r * k * 0.7);
  for (const p of Z.objets) rond(p.x, p.z, 0.6, '#ff5cf0');
  for (const p of Z.points) { rond(p.x, p.z, 0.8, '#4ff'); mot(p.id, p.x, p.z, '#7ff', -8); }
  for (const p of Z.coffres) { g.fillStyle = '#ffa800'; g.fillRect(X(p.x) - 5, Y(p.z) - 5, 10, 10); }
  for (const p of Z.caches) { g.fillStyle = '#b46bff'; g.fillRect(X(p.x) - 6, Y(p.z) - 6, 12, 12); mot(p.id.replace(`${id}_`, ''), p.x, p.z, '#dcb8ff', 18); }
  for (const p of Z.pnj) { rond(p.x, p.z, 0.8, '#fff'); mot(p.id, p.x, p.z, '#ffff9c', -7); }
  for (const p of Z.passages) { rond(p.x, p.z, p.r, '#5f5', false, 3); mot(`→ ${p.vers}`, p.x, p.z, '#8f8', 18); }
  rond(Z.depart.x, Z.depart.z, 0.7, '#f00');
}
window.__shots = Object.keys(ZONES).map((id) => ({ name: id, run: async () => dessine(id) }));
