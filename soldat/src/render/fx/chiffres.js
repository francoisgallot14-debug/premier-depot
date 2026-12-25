// Les chiffres de dégâts et les petites barres de vie : du HTML par-dessus l'image, réservé au départ.
import * as THREE from 'three';
import { smooth, sommetDe } from './commun.js';

// une petite miche fendue, la même que sur le bouton Manger
const MICHE = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 4 32 26"><path d="M3.4 17.6C2 11 8 6.6 16 6.6S30 11 28.6 17.6C28 20.4 26.6 21.6 26.6 23.4C26.6 26 24 27 16 27S5.4 26 5.4 23.4C5.4 21.6 4 20.4 3.4 17.6Z" fill="#d98d3c" stroke="#1a1420" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/><path d="M5 14.6C6.4 10.4 11 8.6 16 8.6S25.6 10.4 27 14.6C24 12.4 20.4 11.8 16 11.8S8 12.4 5 14.6Z" fill="#f6c479"/><path d="M9 12.6L12.4 19.4L10.8 20.2L7.2 13.6ZM15 11.8L18.4 19.2L16.8 20L13.2 12.4ZM21 12L24.2 18.4L22.6 19.2L19.2 12.2Z" fill="#fff0c4"/></svg>')}")`;

export const FX_CSS = `
.fx-calque{position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict;user-select:none;-webkit-user-select:none}
.fx-n,.fx-b{position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity}
.fx-n{font:800 30px/1 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.02em;white-space:nowrap;color:#fff;
 text-shadow:2px 0 #1a1420,-2px 0 #1a1420,0 2px #1a1420,0 -2px #1a1420,1.5px 1.5px #1a1420,-1.5px 1.5px #1a1420,1.5px -1.5px #1a1420,-1.5px -1.5px #1a1420,0 4px 3px rgba(10,6,14,.45)}
.fx-n.fx-auto{color:#fffdf6}
.fx-n.fx-tourbillon{color:#ffc23c}
.fx-n.fx-entaille{color:#ff5468}
.fx-n.fx-saignement{color:#ff5b6e}
.fx-n.fx-morsure{color:#ff5a3c}
.fx-n.fx-absorbe{color:#a6e0ff}
.fx-n.fx-alerte{color:#ffd23c;font-size:44px}
.fx-n.fx-sort{color:#ffe08a}
.fx-n.fx-feu{color:#ff9d3a}
.fx-n.fx-givre{color:#a8e6ff}
.fx-n.fx-poison{color:#a9e04c}
.fx-n.fx-critique{color:#ffd02e;text-shadow:2.5px 0 #7a1410,-2.5px 0 #7a1410,0 2.5px #7a1410,0 -2.5px #7a1410,2px 2px #7a1410,-2px 2px #7a1410,2px -2px #7a1410,-2px -2px #7a1410,0 5px 4px rgba(10,6,14,.5)}
.fx-n.fx-soin{color:#8dea77}
.fx-n.fx-repas{color:#ffe2b0}
.fx-n.fx-repas::after{content:'';display:inline-block;width:1.25em;height:1.02em;margin:0 0 -.18em .16em;background:${MICHE} 0/100% 100% no-repeat}
.fx-n.fx-xp{color:#ffe9a8;letter-spacing:0}
.fx-b{width:46px;height:7px;margin:-3.5px 0 0 -23px;border-radius:4px;background:#1b1620;box-shadow:0 0 0 1.5px #1b1620,0 2px 4px rgba(8,6,12,.4);overflow:hidden}
.fx-b i{position:absolute;inset:0;transform-origin:0 50%;border-radius:3px}
.fx-b .fx-perte{background:#fff0c9}
.fx-b .fx-vie{background:linear-gradient(#ff8a66,#e8452f)}
.fx-b.fx-cible{width:60px;height:9px;margin:-4.5px 0 0 -30px;border-radius:5px;box-shadow:0 0 0 1.5px #1b1620,0 0 0 2.5px #ffe3b0,0 2px 5px rgba(8,6,12,.5)}
`;

const NB_CHIFFRES = 26, NB_BARRES = 8;
// taille affichée (1 = 30 px), durée (s), montée (px ; négatif : il descend, c'est toi qui perds des PV)
const STYLE = {
  auto: { s: 0.86, vie: 0.95, monte: 26 },
  tourbillon: { s: 0.80, vie: 0.8, monte: 24 },
  entaille: { s: 1, vie: 1.1, monte: 30 },
  sort: { s: 0.98, vie: 1.05, monte: 30 },
  feu: { s: 0.98, vie: 1.05, monte: 30 },
  givre: { s: 0.96, vie: 1.05, monte: 30 },
  poison: { s: 0.76, vie: 0.85, monte: 20 },
  saignement: { s: 0.85, vie: 0.9, monte: 22 },
  critique: { s: 1.3, vie: 1.25, monte: 36 },
  morsure: { s: 0.92, vie: 1, monte: -26 },
  absorbe: { s: 0.76, vie: 0.9, monte: -22 },
  soin: { s: 0.80, vie: 1.1, monte: 30 },
  repas: { s: 0.84, vie: 1.7, monte: 30 },
  xp: { s: 0.64, vie: 1.5, monte: 40 },
  alerte: { s: 1, vie: 0.95, monte: 6 },
};

function calque(overlay) {
  if (!document.getElementById('fx-css')) {
    const st = document.createElement('style');
    st.id = 'fx-css'; st.textContent = FX_CSS;
    document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.className = 'fx-calque';
  root.setAttribute('aria-hidden', 'true');
  overlay.appendChild(root);
  const size = { w: 1, h: 1 };
  const measure = () => { size.w = overlay.clientWidth || innerWidth; size.h = overlay.clientHeight || innerHeight; };
  measure();
  const ro = globalThis.ResizeObserver ? new ResizeObserver(measure) : null;
  ro?.observe(overlay);

  const nums = [];
  for (let i = 0; i < NB_CHIFFRES; i++) {
    const el = document.createElement('b');
    el.className = 'fx-n';
    el.appendChild(document.createTextNode(''));
    root.appendChild(el);
    nums.push({ el, on: false, genre: '', x: 0, y: 0, z: 0, age: 0, side: 0, push: 0, goal: 0, big: 1, follow: 0, sx: 0, sy: 0, half: 12, h: 24, by: 0, up: 0, num: 0 });
  }
  const bars = [];
  for (let i = 0; i < NB_BARRES; i++) {
    const el = document.createElement('div');
    el.className = 'fx-b';
    el.innerHTML = '<i class="fx-perte"></i><i class="fx-vie"></i>';
    root.insertBefore(el, root.firstChild);
    bars.push({ el, perte: el.firstChild, vie: el.lastChild, id: 0, a: 0, ghost: 1, wait: 0, shown: -1, shownG: -1, cible: false, hide: true });
  }
  return { root, size, nums, bars, measure, dispose() { ro?.disconnect(); root.remove(); } };
}

/** monstre(state, id) → le monstre, ou null. overlay absent : rien ne s'affiche, rien ne casse. */
export function createChiffres(overlay, map, monstre) {
  const ui = overlay ? calque(overlay) : null, v3 = new THREE.Vector3();
  let numero = 0, camM = null, camP = null, etat = null;
  /** Le bas du bandeau de la cible, en haut de l'écran, au-dessus de ce point (0 : rien à éviter). Un grand chef sort par le haut : ses chiffres passent dessous. */
  function bandeau(x) {
    if (etat?.hero.targetId == null) return 0;
    const { w, h } = ui.size;
    return h > w ? 150 : Math.abs(x - w / 2) < 175 ? 90 : 0;
  }

  /** Point du monde → pixels ; renvoie la profondeur (négative = derrière l'œil). */
  function toScreen(x, y, z) {
    v3.set(x, y, z).applyMatrix4(camM);
    const depth = -v3.z;
    if (depth < 0.3) return -1;
    v3.applyMatrix4(camP);
    v3.x = (v3.x * 0.5 + 0.5) * ui.size.w; v3.y = (0.5 - v3.y * 0.5) * ui.size.h;
    return depth;
  }

  /** Un chiffre qui monte part assez bas pour ne pas finir sur le bandeau. */
  function sousBandeau(side) { const b = bandeau(v3.x + side); if (b && v3.y < b + 70) v3.y = b + 70; }

  /** Fait sauter un chiffre. follow : l'id du monstre qu'il suit, ou -1 pour le personnage. side : décalage en pixels. */
  function nombre(genre, text, x, y, z, { side = 0, big = 1, follow = 0 } = {}) {
    if (!ui) return;
    let n = null, oldest = ui.nums[0];
    for (const c of ui.nums) {
      if (!c.on) { n = c; break; }
      if (c.age > oldest.age) oldest = c;
    }
    n = n || oldest;
    const st = STYLE[genre], h = 27 * st.s * big, half = text.length * 9 * st.s * big;
    n.on = false;
    // les chiffres déjà là s'écartent d'un cran (vers le haut, ou vers le bas pour ceux du soldat) : ils ne se recouvrent pas
    const seen = camM && genre !== 'alerte' && toScreen(x, y, z) > 0;
    if (seen && st.monte > 0) sousBandeau(side);
    const px = seen ? v3.x + side : 0, py = seen ? v3.y - 14 : 0;
    for (const c of ui.nums) {
      if (c.on && c.genre === 'alerte' && c.follow === follow && genre !== 'alerte') c.age = Math.max(c.age, STYLE.alerte.vie * 0.88);
    }
    Object.assign(n, { on: true, genre, x, y, z, side, big, follow, age: 0, push: 0, goal: 0, half, h, sx: px, sy: py, by: py, up: y - map.height(x, z), num: ++numero });
    if (seen) spread(Math.sign(st.monte));
    n.el.firstChild.data = text;
    n.el.className = `fx-n fx-${genre}`;
  }
  /** Espace les chiffres qui se suivent : chaque ancien doit finir un cran plus loin que les plus récents. */
  function spread(dir) {
    for (let pass = 0; pass < 4; pass++) {
      for (const a of ui.nums) {
        if (!a.on || a.genre === 'alerte' || Math.sign(STYLE[a.genre].monte) !== dir) continue;
        for (const b of ui.nums) {
          if (!b.on || b.num >= a.num || b.genre === 'alerte' || Math.sign(STYLE[b.genre].monte) !== dir) continue;
          if (Math.abs(a.sx - b.sx) > a.half + b.half) continue;
          const gap = restOf(b) - restOf(a) + (a.by - b.by) * dir, need = (a.h + b.h) * 0.5;
          if (gap < need && gap > -need * 1.5) b.goal += need - gap;
        }
      }
    }
  }
  const restOf = (c) => Math.abs(STYLE[c.genre].monte) + c.goal;
  const riseOf = (c) => { const t = Math.min(1, c.age / STYLE[c.genre].vie); return STYLE[c.genre].monte * (1 - (1 - t) * (1 - t)); };

  function updateNumbers(dt, state) {
    for (let i = 0; i < ui.nums.length; i++) {
      const n = ui.nums[i];
      if (!n.on) continue;
      n.age += dt;
      const st = STYLE[n.genre], t = n.age / st.vie;
      if (t >= 1) { n.on = false; n.el.style.opacity = '0'; continue; }
      if (n.follow) {
        const w = n.follow === -1 ? state.hero : monstre(state, n.follow);   // -1 : le soldat
        if (w && (w.mode !== 'dead')) { n.x = w.x; n.z = w.z; n.y = map.height(w.x, w.z) + n.up; }
      }
      n.push += (n.goal - n.push) * (1 - Math.exp(-22 * dt));
      const depth = toScreen(n.x, n.y, n.z);
      if (depth < 0) { n.el.style.opacity = '0'; continue; }
      if (st.monte > 0) sousBandeau(n.side);
      // il claque (petit → grand → normal), monte, puis s'efface
      const pop = n.age < 0.07 ? 0.45 + 0.75 * (n.age / 0.07) : 1.2 - 0.2 * smooth(0.07, 0.2, n.age);
      const s = ((st.s * n.big * pop) / 1.2) * Math.max(0.76, Math.min(1, 11 / depth));      // vue de haut : tout est plus petit, eux aussi
      const dir = st.monte < 0 ? -1 : 1, x = v3.x + n.side;
      let y = v3.y - riseOf(n) - n.push * dir - 14;
      n.sx = x; n.sy = y; n.by = v3.y - 14;
      if (n.genre === 'alerte') y += Math.sin(Math.min(1, n.age / 0.3) * Math.PI) * -10;
      n.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${s.toFixed(3)})`;
      n.el.style.opacity = (1 - smooth(0.68, 1, t)).toFixed(2);
    }
  }

  function updateBars(dt, state) {
    const h = state.hero;
    for (const b of ui.bars) if (b.id && !monstre(state, b.id)) { b.id = 0; b.a = 0; b.hide = true; b.el.style.opacity = '0'; }   // un renfort reparti
    const mobs = state.mobs || state.wolves;
    for (let i = 0; i < mobs.length; i++) {
      const w = mobs[i];
      const fight = w.mode === 'chase' || w.mode === 'alert';
      const want = w.mode !== 'dead' && (fight || w.hp < w.maxHp - 0.5) && Math.hypot(w.x - h.x, w.z - h.z) < 26;
      let bar = null, free = null;
      for (let k = 0; k < ui.bars.length; k++) { const b = ui.bars[k]; if (b.id === w.id) { bar = b; break; } if (!b.id && !free) free = b; }
      if (!bar) {
        if (!want || !free) continue;
        bar = free; bar.id = w.id; bar.a = 0; bar.ghost = w.hp / w.maxHp;
      }
      bar.a = want ? Math.min(1, bar.a + dt * 7) : Math.max(0, bar.a - dt * 4);
      const k = w.hp / w.maxHp;
      if (bar.ghost > k + 0.001) { if (w.hurtT > 0.28) bar.ghost = Math.max(k, bar.ghost - dt * 0.9); } else bar.ghost = k;
      if (bar.a <= 0) { bar.id = 0; }
      const depth = bar.a > 0 ? toScreen(w.x, map.height(w.x, w.z) + sommetDe(w) + 0.48, w.z) : -1;
      if (depth < 0 || v3.y < bandeau(v3.x) + 4 || v3.x < -60 || v3.x > ui.size.w + 60 || v3.y < -20 || v3.y > ui.size.h + 20) {
        if (!bar.hide) { bar.hide = true; bar.el.style.opacity = '0'; }
        continue;
      }
      bar.hide = false;
      const cible = h.targetId === w.id;
      if (cible !== bar.cible) { bar.cible = cible; bar.el.className = cible ? 'fx-b fx-cible' : 'fx-b'; }
      const s = Math.max(0.62, Math.min(1.05, 10.5 / depth));
      bar.el.style.transform = `translate3d(${v3.x.toFixed(1)}px,${(v3.y - 4).toFixed(1)}px,0) scale(${s.toFixed(3)})`;
      bar.el.style.opacity = bar.a.toFixed(2);
      if (Math.abs(k - bar.shown) > 0.002) { bar.shown = k; bar.vie.style.transform = `scaleX(${k.toFixed(3)})`; }
      if (Math.abs(bar.ghost - bar.shownG) > 0.004) { bar.shownG = bar.ghost; bar.perte.style.transform = `scaleX(${bar.ghost.toFixed(3)})`; }
    }
  }

  return {
    ui, nombre,
    /** Côté libre du personnage à l'écran, en pixels : à l'opposé de ce qui le frappe. (dx, dz) : de l'attaquant vers lui. */
    coteLibre: (dx, dz) => (camM && dx * camM.elements[0] + dz * camM.elements[8] < 0 ? -46 : 46),
    update(dt, state, camera) {
      etat = state; camM = camera.matrixWorldInverse; camP = camera.projectionMatrix;
      if (!ui) return;
      updateNumbers(dt, state);
      updateBars(dt, state);
    },
    clear() {
      if (!ui) return;
      for (const n of ui.nums) { n.on = false; n.el.style.opacity = '0'; }
      for (const b of ui.bars) { b.id = 0; b.a = 0; b.hide = true; b.el.style.opacity = '0'; }
    },
    resize() { ui?.measure(); },
    dispose() { ui?.dispose(); },
  };
}
