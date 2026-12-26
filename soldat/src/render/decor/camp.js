// Ce que l'histoire bâtit : une couche de plus sur le décor fixe. On compare ce que la partie demande (map.constructions, les relais, la couleur
// des bannières) à ce qui est debout. Ce qui arrive sort de terre, ce qui part s'enfonce : un seul objet animé, le « chantier ». Quand tout est
// posé, chaque pièce rejoint le paquet de son carré de 24 m, comme les accessoires fixes. Un seul petit travail par image, pour ne jamais bloquer.
import * as THREE from 'three';
import { ZONES } from '../../core/zones.js';
import { COULEURS } from '../../core/camp.js';
import { sin, cos, abs, min, max, floor, sqrt, borne, doux } from './outils.js';
import { MODELES, PAQUET, caseDe, fondre } from './accessoires.js';
import { panneaux } from './feux.js';
import { OMBRE_SIMPLE } from './ombres.js';

const LOIN = 45;                  // m : ce qui change plus loin du héros se fait sans spectacle
const PAN = { rempart: 3.32, rempart_pierre: 3.32 };                   // m : la largeur dessinée d'un pan
const MONTE = 0.8, DESCEND = 0.5, ETALE = 1.1, RETARD = 0.2;      // s : une pièce sort de terre, une autre s'enfonce ; du premier départ au dernier ; ce qui part a un peu d'avance
const BUDGET = 4;                 // ms par image pour préparer les pièces
const GRAINS = 240;               // bouffées de poussière d'un même chantier, au plus
const POUSSIERE = [0.16, 0.36];   // m : rayon d'une bouffée, de la plus fine à la plus grosse
const GRADE_RELAIS = 2;
/** Terre battue autour de ce qu'on bâtit : rayon en mètres, à la taille 1. */
const USE = { tente: 0.9, hutte: 1.6, etal: 1.2, forge: 1.7, tour_guet: 1.7, tas_buches: 0.4, tas_peaux: 0.5, sechoir: 0.7, chevalet: 1.0, mannequin: 0.9, ratelier: 0.6, porte_rempart: 2.0, chapelet: 0.3, bouteilles: 0.4, tas_rondins: 0.6 };

/** De combien c'est sorti de terre (0 à 1) : vite, un rien trop haut, puis en place. */
const sort = (t) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2;
const long = (x, z) => sqrt(x * x + z * z);           // bien plus vite que hypot, qui ferait des milliers d'appels ici
const versions = (p, n) => (n < 2 ? 0 : abs(Math.round(p.x * 7.3 + p.z * 11.7)) % n);

/**
 * @param {object} o
 *   groupe, matiere, feux : ceux du décor ; poser : voir creerPoseur ; carte : la carte du sol (cuireCarte), qu'on retouche sous les constructions ;
 *   raser(x, z, r) : couper l'herbe ; setFeu : celui du décor ; morts : les feux que l'histoire rallume, [[x, z], …] ;
 *   attise(x, z, k) : la taille du feu de camp qui brûle là ; soleil : de combien une ombre s'allonge, [en x, en z] par mètre de haut ; stage : pour n'envoyer à la carte graphique que le bout de sol qui change.
 */
export function creerCamp({ groupe, matiere, feux, poser, carte, raser, setFeu, attise, soleil, morts = [], zone = {}, stage = null }) {
  const debout = new Map(), cases = new Map(), paquets = [], tuiles = new Map(), foret = zone.id === 'foret';      // debout : clé → pièce ; tuiles : le sol d'avant, par carré
  let dernier = null, version = -1, chantier = null, encore = false, change = false, terre = [], tour = 0, hx = 0, hz = 0;

  // ───── la poussière
  const P = panneaux('poussiere', GRAINS, { aP: 4, aQ: 4 }, `attribute vec4 aP, aQ; uniform vec3 uEye; uniform float uT; varying vec2 vP; varying float vK, vG;
    void main() {
      float a = (uT - aP.w) / (0.42 + 0.26 * aQ.w), v1 = 1.0 - exp(-3.0 * max(a, 0.0));
      vec3 w = aP.xyz + vec3(aQ.y, 0.04 + 0.12 * aQ.w, aQ.z) * v1 + vec3(0.0, aQ.x * 0.4, 0.0), v = normalize(uEye - w), c = normalize(vec3(v.z, 0.0, -v.x)), h = cross(v, c);
      vP = vec2(position.x, position.y * 2.0 - 1.0); vK = a; vG = aQ.w * 6.28;
      w += (c * vP.x + h * vP.y * 0.62) * aQ.x * (0.4 + 0.6 * v1) + v * 0.12;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); if (a < 0.0 || a > 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, `varying vec2 vP; varying float vK, vG;
    void main() {
      float an = atan(vP.y, vP.x), d = length(vP) * (1.0 + 0.10 * sin(an * 5.0 + vG) + 0.06 * sin(an * 3.0 - vG * 2.0)), creux = smoothstep(0.4, 1.0, vK) * 0.9;
      float a = (1.0 - smoothstep(0.35, 0.98, d)) * smoothstep(creux - 0.35, creux + 0.05, d + 0.25 * (1.0 - vK)) * 0.40 * smoothstep(1.0, 0.25, vK);
      gl_FragColor = vec4(mix(vec3(0.66, 0.53, 0.37), vec3(0.88, 0.78, 0.60), smoothstep(-0.5, 0.6, vP.y + 0.3 * vP.x)), a);
    }`, {});
  P.mesh.material.uniforms.uT = { value: 0 }; P.mesh.renderOrder = 6.1; P.mesh.visible = false; groupe.add(P.mesh);
  /** De petites bouffées au ras du sol, au pied de tout ce qui bouge : jamais plus hautes que le genou, elles ne cachent rien. Écrit d'un coup : chaque grain sait quand il naît. */
  function poussiere(l) {
    const n = l.length ? borne(floor(GRAINS / l.length), 1, 9) : 0; let k = 0;
    for (const e of l) for (let i = 0; i < n && k < GRAINS; i++, k++) {
      const o = e.q.ombres[i % max(1, e.q.ombres.length)] || { x: e.q.x, z: e.q.z, r: 0.3 }, a = k * 2.4, r = o.r * (0.75 + 0.35 * ((k * 0.618) % 1)), c = cos(a), s = sin(a);
      P.a.aP.setXYZW(k, o.x + c * r, e.q.y + 0.08, o.z + s * r, e.t0 + 0.04 + 0.45 * ((k * 0.37) % 1) * e.duree);
      P.a.aQ.setXYZW(k, POUSSIERE[0] + (POUSSIERE[1] - POUSSIERE[0]) * ((k * 0.73) % 1) * min(1, 0.4 + e.q.haut * 0.3), c * 0.4, s * 0.4, (k * 0.29) % 1);
    }
    P.g.instanceCount = k; P.a.aP.needsUpdate = P.a.aQ.needsUpdate = true; P.mesh.visible = k > 0;
  }

  // ───── ce qu'il faut voir
  /** Les pans d'un rempart sont un peu trop écartés pour leur largeur : de combien élargir celui-ci pour qu'il touche le plus proche. */
  const joint = (p, tous) => borne((0.02 + tous.reduce((d, q) => (q !== p && q.type === p.type ? min(d, long(q.x - p.x, q.z - p.z)) : d), 9)) / PAN[p.type], 1, 1.18);
  /** Tout ce qui doit être debout : clé → { p, ton }. */
  function voulu(state) {
    const l = new Map(), m = state.map, c = state.camp || {}, ton = (foret && COULEURS.find((k) => k.id === c.couleur)?.hex) || '';
    const met = (p, t = '') => { let cle = `${p.type} ${p.x.toFixed(2)} ${p.z.toFixed(2)} ${(p.rot || 0).toFixed(2)} ${p.s || 1}`; while (l.has(cle)) cle += '+'; l.set(cle, { p, ton: t }); };
    for (const p of m.constructions || []) if (MODELES[p.type]) met(PAN[p.type] ? { ...p, large: joint(p, m.constructions) } : p, p.type === 'banniere' ? ton : '');
    if (foret && c.grade >= GRADE_RELAIS) for (const r of ZONES.foret.relais) {
      if (m.brume && m.brume.dist(r.x, r.z) >= 0) continue;            // encore dans la Blême
      const p = { type: 'relais', x: r.x, z: r.z, rot: r.yaw, s: 1 };
      met(p); if (c.relais?.[r.id]) met({ ...p, type: 'relais_lanterne' });
    }
    return l;
  }
  const batit = (cle, { p, ton }) => Object.assign(poser(p, versions(p, MODELES[p.type].variantes), 0.93 + 0.13 * abs(sin(p.x * 12.9 + p.z * 78.2)), ton), { cle, ton, k: 0, places: USE[p.type] ? [{ x: p.x, z: p.z, r: USE[p.type] * (p.s || 1) }] : [] });

  // ───── les paquets
  const casier = (cle) => { if (!cases.has(cle)) cases.set(cle, { l: [], sale: false, p: null }); return cases.get(cle); };
  function maille(nom) {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), matiere);
    m.name = nom; m.customDepthMaterial = OMBRE_SIMPLE; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 1.4; m.visible = false;
    groupe.add(m);
    return m;
  }
  /** Refait le paquet d'un carré avec ce qui y est debout. */
  function refait(c) {
    c.sale = false; change = true; c.p?.geo.dispose();
    if (!c.l.length) { if (c.p) { groupe.remove(c.p.m); paquets.splice(paquets.indexOf(c.p), 1); c.p = null; } return; }
    const f = fondre(c.l);
    if (!c.p) paquets.push(c.p = { m: maille('camp') });
    c.p.m.geometry = f.geo; Object.assign(c.p, f);
    for (const q of c.l) q.geo = f.geo;
  }
  const envoie = (attr, de, nb) => { attr.addUpdateRange(de, nb); attr.needsUpdate = true; };
  /** Retire une pièce d'un paquet sans le refaire : ses triangles deviennent des points. */
  function efface(q) { if (!q.geo) return; const t = q.geo.index; t.array.fill(q.v0, q.i0, q.i0 + q.i.length); envoie(t, q.i0, q.i.length); q.geo = null; }
  /** Une bannière change de couleur : la même forme, d'autres teintes. */
  function repeint(q, v) {
    q.ton = v.ton; q.c = batit(q.cle, v).c;
    const t = q.geo.attributes.color; t.array.set(q.c, q.v0 * 3); envoie(t, q.v0 * 3, q.nb * 3);
  }

  // ───── le sol sous les pieds : ombre peinte, contact, terre battue, retouchés dans la carte du sol, un carré à la fois
  const T = carte.tex.image, pas = carte.cote / T.width, px = (v) => borne(Math.round((v + carte.cote / 2) / pas), 0, T.width), region = new THREE.Box2(), coin = new THREE.Vector2();
  /** Repeint un carré du sol : ce qu'il était au départ, plus ce qui est debout (q.k : à quel point, de 0 à 1). */
  function terrasse(cle, tout) {
    const [a, b] = cle.split(',').map((v) => v * PAQUET), i0 = px(a), i1 = px(a + PAQUET), j0 = px(b), j1 = px(b + PAQUET), l = (i1 - i0) * 4, D = T.data, x0 = (i) => (i + 0.5) * pas - carte.cote / 2;
    if (l <= 0 || j1 <= j0) return;
    if (!tuiles.has(cle)) { const t = new Uint8Array(l * (j1 - j0)); for (let j = j0; j < j1; j++) t.set(D.subarray((j * T.width + i0) * 4, (j * T.width + i1) * 4), (j - j0) * l); tuiles.set(cle, t); }
    const neuf = tuiles.get(cle); for (let j = j0; j < j1; j++) D.set(neuf.subarray((j - j0) * l, (j - j0 + 1) * l), (j * T.width + i0) * 4);
    const rond = (x, z, R, f) => { for (let j = max(j0, px(z - R)); j < min(j1, px(z + R)); j++) for (let i = max(i0, px(x - R)); i < min(i1, px(x + R)); i++) f((j * T.width + i) * 4, x0(i), x0(j)); };
    for (const q of [...debout.values(), ...(chantier?.sortent || [])]) {
      if (!q.k || abs(q.x - a - PAQUET / 2) > PAQUET / 2 + 7 || abs(q.z - b - PAQUET / 2) > PAQUET / 2 + 7) continue;
      for (const o of q.places) rond(o.x, o.z, o.r + 4, (n, x, z) => { D[n] = min(D[n], D[n] + (max(0, long(x - o.x, z - o.z) - o.r + 1) * 63.75 - D[n]) * q.k); });
      for (const o of q.ombres) {
        const R = o.r * 1.6 + 0.7, dx = -soleil[0] * o.h, dz = -soleil[1] * o.h, l2 = dx * dx + dz * dz || 1e-6;
        rond(o.x, o.z, R, (n, x, z) => { D[n + 3] = max(D[n + 3], q.k * 255 * (1 - doux(o.r * 0.6, R, long(x - o.x, z - o.z)))); });
        rond(o.x + dx / 2, o.z + dz / 2, long(dx, dz) / 2 + o.r, (n, x, z) => {
          const u = borne(((x - o.x) * dx + (z - o.z) * dz) / l2, 0, 1), d = long(x - o.x - dx * u, z - o.z - dz * u), clair = 1 - 0.8 * doux(0.44, 0.78, D[n + 1] / 255);
          D[n + 2] = 255 - (255 - D[n + 2]) * (1 - 0.95 * clair * q.k * (1 - doux(o.r * 0.62, o.r * 1.05, d)));
        });
      }
    }
    if (tout || !stage?.renderer) { carte.tex.needsUpdate = true; return; }
    region.min.set(i0, j0); region.max.set(i1, j1); stage.renderer.copyTextureToTexture(carte.tex, carte.tex, region, coin.set(i0, j0));
  }
  /** Range cette pièce sous chaque carré de sol qu'elle touche. */
  function tuilesDe(q, l) { for (const cle of new Set([-1, 1].flatMap((g) => [-1, 1].map((h) => caseDe(q.x + g * 4.5, q.z + h * 4.5))))) { if (!l.has(cle)) l.set(cle, []); l.get(cle).push(q); } }

  // ───── les lumières
  function allume(q, anime) {
    q.feux = q.lumieres.map((l) => feux.ajouter(l.genre, l.x, l.y, l.z, l.taille, anime ? 0 : 1));
    for (const f of q.feux) feux.regler(f, 1, anime);
    if (q.type === 'marmite') attise(q.x, q.z, 0.6);                    // la flamme lèche la marmite, elle ne la traverse pas
  }
  function eteint(q) { for (const f of q.feux || []) feux.regler(f, 0); if (q.type === 'marmite') attise(q.x, q.z, 1); }
  const retire = (q) => { for (const f of q.feux || []) feux.retirer(f); q.feux = null; };
  const tond = (q) => { for (const o of q.ombres) raser(o.x, o.z, o.r * 0.8 + 0.05); };

  // ───── le chantier
  const C = { m: maille('chantier'), x: 0, y: 0, z: 0, r: 0, gros: 0, total: 0, debut: 0, geo: null };
  C.geo = C.m.geometry; paquets.push(C);
  /** Une pièce rejoint ce qui est debout. */
  function entre(q) { debout.set(q.cle, q); const c = casier(caseDe(q.x, q.z)); c.l.push(q); c.sale = true; tond(q); }
  function sortie(q) { debout.delete(q.cle); const c = casier(caseDe(q.x, q.z)); c.l.splice(c.l.indexOf(q), 1); c.sale = true; }

  function ouvre() {
    const { entrent, sortent } = chantier, proche = (q) => !MODELES[q.type].direct && long(q.x - hx, q.z - hz) < LOIN, sol = new Map();
    for (const q of sortent) { sortie(q); tuilesDe(q, sol); }
    for (const q of entrent) { entre(q); tuilesDe(q, sol); }
    const bouge = [], ajoute = (l, sens, duree, t) => { const v = l.filter(proche), p = min(0.17, ETALE / max(1, v.length - 1)); v.forEach((q, n) => bouge.push({ q: { ...q, petit: false }, vrai: q, sens, duree, t0: t + n * p, fait: false })); };
    ajoute(sortent, -1, DESCEND, 0); ajoute(entrent, 1, MONTE, sortent.some(proche) ? RETARD : 0);
    for (const q of sortent) { eteint(q); if (!proche(q)) q.k = 0; }
    for (const q of entrent) if (!proche(q)) { q.k = 1; allume(q, false); }
    change = true; chantier.t = 0;
    for (const [cle, l] of sol) terre.push({ cle, l, vu: l.filter((q) => sortent.includes(q)).length });
    if (!bouge.length) { chantier.etape = 'range'; return; }
    // ce qui part d'abord, puis ce qui arrive, carré par carré : à la fin, chaque carré rangé avance le début du dessin
    for (const e of bouge) e.cle = caseDe(e.q.x, e.q.z);
    bouge.sort((a, b) => a.sens - b.sens || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
    const f = fondre(bouge.map((e) => e.q));
    C.m.geometry.dispose(); C.m.geometry = f.geo; Object.assign(C, f, { debut: 0 });
    f.geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
    for (const e of bouge) if (e.sens < 0) efface(e.vrai);
    chantier.bouge = bouge; chantier.etape = 'monte'; chantier.fin = max(...bouge.map((e) => e.t0 + e.duree));
    poussiere(bouge); anime(0);
  }

  /** Place chaque pièce du chantier à l'instant t. */
  function anime(t) {
    const pos = C.geo.attributes.position, A = pos.array; let de = Infinity, a = 0;
    for (const e of chantier.bouge) {
      if (e.fait) continue;
      const { q } = e, u = borne((t - e.t0) / e.duree, 0, 1), k = e.sens > 0 ? sort(u) : 1 - u * u, o = MODELES[q.type].eclot && q.lumieres[0], n = q.nb * 3, d = q.v0 * 3;
      if (o) for (let i = 0; i < n; i += 3) { const s = max(0.001, k); A[d + i] = o.x + (q.p[i] - o.x) * s; A[d + i + 1] = o.y + (q.p[i + 1] - o.y) * s; A[d + i + 2] = o.z + (q.p[i + 2] - o.z) * s; }
      else { const y = (k - 1) * (q.haut + 0.15) * (k > 1 ? 0.6 : 1); for (let i = 1; i < n; i += 3) A[d + i] = q.p[i] + y; }
      de = min(de, d); a = max(a, d + n);
      e.vrai.k = e.sens > 0 ? u : 1 - u;
      if (e.sens > 0 && u > 0.6 && !e.vrai.feux) allume(e.vrai, true);
      if (u >= 1) e.fait = true;
    }
    if (a > de) envoie(pos, de, a - de);
  }

  /** Un pas du chantier. */
  function avance(dt) {
    const ch = chantier;
    if (ch.etape === 'prepare') {
      const t = performance.now();
      while (ch.reste.length && performance.now() - t < BUDGET) ch.entrent.push(batit(...ch.reste.shift()));
      if (!ch.reste.length) ch.etape = 'ouvre';
    } else if (ch.etape === 'ouvre') ouvre();
    else if (ch.etape === 'monte') { ch.t += dt; anime(ch.t); if (ch.t >= ch.fin) ch.etape = 'range'; } else {
      const c = ch.bouge.find((e) => e.sens > 0 && cases.get(e.cle).sale), k = c ? c.cle : [...cases.keys()].find((q) => cases.get(q).sale);
      if (k !== undefined) {
        refait(cases.get(k));
        const suivant = ch.bouge.find((e) => e.sens > 0 && cases.get(e.cle).sale);
        C.debut = suivant ? suivant.q.i0 : C.total;
      } else {
        C.debut = C.total = C.gros = 0; C.m.visible = false; change = true;
        for (const q of ch.sortent) retire(q);
        chantier = null;
        if (encore) { encore = false; maj(dernier, true); }
      }
    }
  }

  /**
   * Met le camp d'accord avec la partie. anime : sous nos yeux (sinon, tout de suite). Si un chantier est déjà en cours, la suite attend qu'il finisse.
   */
  function maj(state, bouge = true) {
    dernier = state; version = state.map.version;
    for (const [x, z] of morts) setFeu(x, z, (state.map.feuxAllumes || []).some((f) => long(f[0] - x, f[1] - z) < 1), bouge);
    const veut = voulu(state);
    for (const [cle, v] of veut) { const q = debout.get(cle); if (q?.geo && q.ton !== v.ton) repeint(q, v); }
    if (chantier) { if (bouge) { encore = true; return; } while (chantier) { encore = false; if (chantier.etape === 'monte') { chantier.t = chantier.fin; } avance(0); } }
    const sortent = [...debout.values()].filter((q) => !veut.has(q.cle)), reste = [...veut].filter(([cle]) => !debout.has(cle));
    if (!sortent.length && !reste.length) return;
    chantier = { etape: 'prepare', reste, entrent: [], sortent, bouge: [], t: 0, fin: 0 };
    if (bouge) return;
    const sol = new Map();
    for (const v of reste) { const q = batit(...v); q.k = 1; entre(q); allume(q, false); tuilesDe(q, sol); }
    for (const q of sortent) { sortie(q); eteint(q); retire(q); tuilesDe(q, sol); }
    chantier = null;
    for (const c of cases.values()) if (c.sale) refait(c);
    for (const cle of sol.keys()) terrasse(cle, true);
  }

  return {
    maj, paquets,
    /** Vrai tant que quelque chose monte ou descend, ou que le sol n'a pas fini de suivre. */
    get occupe() { return !!chantier || terre.length > 0; },
    /** À chaque image. Rend vrai si la découpe selon la vue est à refaire. */
    update(dt, heroX, heroZ) {
      hx = heroX; hz = heroZ;
      if (dernier && dernier.map.version !== version) maj(dernier, true);      // la Blême a reculé : un relais apparaît peut-être
      if (chantier) avance(dt);
      // le sol suit ce qui monte : un carré toutes les deux images, à tour de rôle, s'il a changé ; puis une dernière fois quand tout est posé
      if (terre.length && (tour ^= 1) && chantier?.etape !== 'range') for (let n = terre.length, fait = false; n && !fait; n--) {
        const c = terre.shift(), k = c.l.reduce((a, q) => a + q.k, 0);
        if (abs(k - c.vu) > (chantier ? 0.3 : 0)) { c.vu = k; terrasse(c.cle, false); fait = true; }
        if (chantier) terre.push(c);
      }
      if (P.mesh.visible) { const u = P.mesh.material.uniforms.uT; u.value = chantier ? chantier.t : u.value + dt; if (u.value > 4.5) P.mesh.visible = false; }
      const c = change; change = false;
      return c;
    },
    dispose() { for (const p of paquets) p.m.geometry.dispose(); P.g.dispose(); P.mesh.material.dispose(); },
  };
}
