// Un robot joue TOUTE l'histoire des trois zones avec les vraies règles, en accéléré : « node tests/histoire.mjs ».
// Il prouve qu'aucune quête ne bloque, et mesure l'expérience et le temps passé à chaque niveau.
//   node tests/histoire.mjs                les trois zones à la fois, chacune dans son processus (moins d'une minute)
//   node tests/histoire.mjs --suite        une seule partie, du début à la fin (plus long, plus juste)
//   node tests/histoire.mjs --zone marais  une seule zone (quelques secondes)
//   options : --classe soldat|rodeur|mage  --spe 1|2|3 (ou le nom de la spécialisation)  --graine 7  --bavard
//             --annexes toutes|moitie|aucune : combien de quêtes en plus de l'histoire (toutes, si on ne dit rien)
//             --presse : il n'ouvre aucun coffre (sinon, il fait un crochet pour ceux qu'il voit)
//             --joueur habitue|maladroit|debutant : qui tient le téléphone (voir balance.mjs)
//             --sans-marchand : il ne vend ni n'achète jamais rien    --ancienne : la vie remonte toute seule, comme avant les repas (pour comparer)
//             --regles '{"ARGENT":{"repas":{"foret":9}}}' : essaie d'autres nombres de REPAS et ARGENT, sans toucher à data.js
//   node tests/histoire.mjs --etude        la nourriture et l'argent, sur des parties entières : les six spécialisations, trois joueurs, trois graines
//                                          (une dizaine de minutes ; --graines 2 --joueurs maladroit --spes lame,givre --zone foret pour moins)
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as R from '../src/core/index.js';
import { createMap } from '../src/core/map.js';
import { ZONES } from '../src/core/zones.js';
import * as M from '../src/core/monde.js';
import * as Q from '../src/core/quetes.js';
import * as T from '../src/core/talents.js';
import { CLASSES, SPECIALISATIONS } from '../src/core/classes.js';
import { XP_NIVEAUX } from '../src/core/niveaux.js';
import { creeRobot, joue, JOUEUR, MALADROIT, DEBUTANT } from './balance.mjs';

// ───────────────────────── Trouver son chemin ─────────────────────────

const PAS = 0.8, DEMI = 86, N = Math.round(2 * DEMI / PAS) + 1;
const VOISINS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

/** Les cases où un personnage passe à pied, et les chemins qui y mènent. marge : place gardée autour de lui. */
export function creeNav(map, marge = 0.52) {
  const libre = new Uint8Array(N * N), cout = new Float32Array(N * N), monde = (i) => i * PAS - DEMI;
  const num = (x, z) => Math.max(0, Math.min(N - 1, Math.round((z + DEMI) / PAS))) * N + Math.max(0, Math.min(N - 1, Math.round((x + DEMI) / PAS)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = monde(i), z = monde(j);
    if (Math.hypot(x, z) > map.radius - 0.5 || (map.brume && map.brume.dist(x, z) > -0.45)) continue;
    let ok = true, serre = 0;
    map.forNear(x, z, 2.2, (o) => { const d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < marge) ok = false; else if (d < 1) serre = 0.5; });
    libre[j * N + i] = ok ? 1 : 0;
    cout[j * N + i] = 1 + serre + (map.profondeur(x, z) > 0.1 ? 0.8 : 0);
  }
  /** La case libre la plus proche d'un point (à `r` mètres au plus), ou -1. */
  const pres = (x, z, r = 2.5) => {
    let best = -1, bd = r * r;
    const n = Math.ceil(r / PAS), c = num(x, z), ci = c % N, cj = (c / N) | 0;
    for (let j = Math.max(0, cj - n); j <= Math.min(N - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(N - 1, ci + n); i++) {
      const d = (monde(i) - x) ** 2 + (monde(j) - z) ** 2;
      if (libre[j * N + i] && d < bd) { bd = d; best = j * N + i; }
    }
    return best;
  };
  /** Distance à pied de chaque case jusqu'à un point : Float32Array, Infinity = pas de chemin. */
  const vers = (x, z, r) => {
    const dist = new Float32Array(N * N).fill(Infinity), depart = pres(x, z, r), seaux = [[]];
    if (depart < 0) return dist;
    dist[depart] = 0; seaux[0].push(depart);
    for (let s = 0; s < seaux.length; s++) {
      const file = seaux[s] || [];
      for (let f = 0; f < file.length; f++) {
        const c = file[f], i = c % N, j = (c / N) | 0, d = dist[c];
        if (((d * 2) | 0) < s) continue;
        for (const [di, dj, l] of VOISINS) {
          const a = i + di, b = j + dj, k = b * N + a;
          if (a < 0 || b < 0 || a >= N || b >= N || !libre[k]) continue;
          const nd = d + l * PAS * (cout[c] + cout[k]) / 2;
          if (nd < dist[k] - 1e-4) { dist[k] = nd; (seaux[(nd * 2) | 0] ||= []).push(k); }
        }
      }
    }
    return dist;
  };
  return { libre, vers, pres, num, x: (c) => monde(c % N), z: (c) => monde((c / N) | 0) };
}
const navs = new WeakMap();
/** Les chemins d'une carte. Elle change avec l'histoire (la Blême recule, le camp se construit) : on refait alors ses chemins. */
export const navDe = (map) => { let n = navs.get(map); if (!n || n.version !== map.version) navs.set(map, n = { version: map.version, nav: creeNav(map) }); return n.nav; };

// ───────────────────────── Le robot ─────────────────────────

const MARCHE = 1 / 30, COMBAT = 1 / 60;    // le robot se bat au rythme de balance.mjs, et marche deux fois plus grossièrement
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Ce qu'un vrai joueur fait en plus du robot : il lit, il fouille son sac, il se perd un peu. En secondes, ajoutées au temps mesuré. */
export const HUMAIN = { replique: 2, lettre: 1 / 20, quete: 6, objet: 7, talent: 15, indice: 40, marche: 8, flane: 1.5 };
/** Qui tient le téléphone : comment il se bat (voir balance.mjs), et sous quelle part de vie il s'arrête et mange. Le débutant s'inquiète tôt : il gâche une part de chaque repas. */
export const JOUEURS = { habitue: { ...JOUEUR, seuil: 0.55 }, maladroit: { ...MALADROIT, seuil: 0.6 }, debutant: { ...DEBUTANT, seuil: 0.7 } };
/**
 * Comment il se nourrit. chef : ce qu'il veut avoir en approchant d'un chef (à `pres` mètres).
 * stock : ce qu'il veut porter en quittant le marchand. sac : à partir de combien d'objets il fait le détour quand il est au refuge.
 */
export const FAIM = { chef: 0.88, pres: 40, stock: 8, sac: 5 };
/** L'ancienne règle, pour comparer : hors combat, la vie remontait toute seule (part par seconde). Elle n'existe plus dans le jeu. */
const ANCIENNE = 0.07;
/** Le temps de lire des répliques : le doigt qui touche l'écran, et vingt lettres par seconde (une réplique de cent lettres : 7 s). */
export const lit = (...textes) => textes.flat().reduce((t, x) => t + HUMAIN.replique + (x?.length || 0) * HUMAIN.lettre, 0);

const RANG_ZONE = Object.keys(ZONES), zoneDuPnj = (p) => RANG_ZONE.find((z) => ZONES[z].tableau.id === p || ZONES[z].pnj.some((o) => o.id === p));
/** La quête qui finit l'histoire de chaque zone : sa Veilleuse brûle. */
const DERNIERE = Object.fromEntries(RANG_ZONE.map((z) => [z, Q.ORDRE_QUETES.filter((id) => Q.QUETES[id].histoire && Q.QUETES[id].zone === z).pop()]));
/** À quelle étape du voyage se fait une quête : la zone la plus lointaine où elle mène, elle ou celles qu'il faut avoir rendues avant. */
export function etapeDe(id) {
  const q = Q.QUETES[id], z = [q.zone, zoneDuPnj(q.donneur), ...q.buts.map((b) => b.zone || (b.pnj ? zoneDuPnj(b.pnj) : q.zone)), ...q.requiert.map(etapeDe)];
  return z.sort((a, b) => RANG_ZONE.indexOf(b) - RANG_ZONE.indexOf(a))[0];
}
/** Les quêtes que ce joueur-là fait : l'histoire, et des à-côtés (toutes, moitie, aucune). Il ne saute jamais le début d'une suite. */
export function programme(annexes = 'toutes') {
  const garde = new Set();
  let vues = 0, prises = 0;
  for (const id of Q.ORDRE_QUETES) {
    if (Q.QUETES[id].histoire) { garde.add(id); continue; }
    vues++;
    if (annexes === 'aucune' || !Q.QUETES[id].requiert.every((k) => garde.has(k)) || (annexes === 'moitie' && prises * 2 >= vues)) continue;
    garde.add(id); prises++;
  }
  return Q.ORDRE_QUETES.filter((id) => garde.has(id));
}

export function creeJoueur(s, { bavard = false, spe, annexes, presse = false, joueur = 'habitue', ancienne = false, sansMarchand = false } = {}) {
  const robot = { t: 0, lecture: 0, morts: 0, vivres: {}, niveaux: { [s.hero.niveau]: 0 }, quetes: {}, grades: {}, auNiveau: {}, xp: {}, tues: {}, coffres: 0, refaits: 0, journal: [] };
  const input = { avance: 0, cote: 0, tourne: 0 };
  let champ = null, cle = '', bloque = 0, bx = 0, bz = 0, detour = 0;
  let coince = 0, butte = 0, ox = 0, oz = 0, prudent = 0;
  const bras = creeRobot(s.seed, JOUEURS[joueur]), { seuil } = JOUEURS[joueur];
  const dit = (...a) => { if (bavard) console.log(`${(robot.t / 60).toFixed(1)} min  niv ${s.hero.niveau}`, ...a); };

  const horloge = () => robot.t * HUMAIN.flane + robot.lecture;
  let autour = '';
  function pas(dt = MARCHE) {
    if (bavard && s.hero.inCombat) autour = s.mobs.filter((w) => w.mode === 'chase').map((w) => `${w.espece} ${w.niveau} (${Math.round(w.hp / w.maxHp * 100)} %)`).join(', ');
    if (ancienne && s.hero.alive && !s.hero.inCombat) s.hero.hp = Math.min(s.hero.maxHp, s.hero.hp + s.hero.maxHp * ANCIENNE * dt);
    const v = compte(), ev = R.update(s, input, dt);
    robot.t += dt;
    tient(v, dt);
    for (const e of ev) {
      robot.onEv?.(e);
      if (e.type === 'hit' || e.type === 'absorb') coup = robot.t;
      if (e.type === 'niveau') { robot.niveaux[e.n] = horloge(); robot.lecture += HUMAIN.talent; grandit(); dit('── niveau', e.n); }
      else if (e.type === 'xp') robot.xp[e.source] = (robot.xp[e.source] || 0) + e.amount;
      else if (e.type === 'mob_mort') robot.tues[e.espece] = (robot.tues[e.espece] || 0) + 1;
      else if (e.type === 'repas') v.manges++;
      else if (e.type === 'repas_fin') { if (!e.fini) v.coupes++; }
      else if (e.type === 'repas_trouve') v.trouves += e.n;
      else if (e.type === 'achat') { v.achetes += e.repas; v.depensees += e.pieces; }
      else if (e.type === 'vente') { v.vendus += e.objets.length; v.gagnees += e.pieces; }
      else if (e.type === 'hero_death') { robot.morts++; v.morts++; dit('mort :', autour, `à ${Math.round(s.hero.x)}, ${Math.round(s.hero.z)}`); }
      else if (e.type === 'quete_rendue') { robot.quetes[e.id] = horloge(); robot.auNiveau[e.id] = s.hero.niveau; if (Q.QUETES[e.id].contrat) { robot.contratsFaits = faits() + 1; if (contratsVus.has(e.id)) robot.refaits++; contratsVus.add(e.id); } dit('rendue', e.id, e.xp, 'xp', 'puissance', Math.round(s.hero.puissance)); }
      else if (e.type === 'quete_prise') dit('prise', e.id);
      else if (e.type === 'lecture') robot.lecture += lit(e.texte);
    }
  }
  // ── Les comptes de la nourriture et de l'argent, zone par zone ──
  const compte = () => robot.vivres[s.zone] ||= { temps: 0, humain: 0, morts: 0, manges: 0, coupes: 0, trouves: 0, achetes: 0, vendus: 0, gagnees: 0, depensees: 0, restantes: s.pieces, repas: s.repas, visites: 0, repos: 0, secs: 0, secT: 0, secMax: 0, pauvre: 0 };
  let lu = 0, sec = -1;
  /** « À sec » : blessé (sous le seuil), plus rien à manger, et le combat est fini. Cela dure jusqu'à ce qu'il ait de quoi manger, ou qu'il soit guéri. */
  function tient(v, dt) {
    const h = s.hero, but = horloge();
    v.temps += dt; v.humain += but - lu; lu = but;
    if (!s.quetes.faites.includes(DERNIERE[s.zone])) { v.restantes = s.pieces; v.repas = s.repas; }      // ce qui reste quand l'histoire de la zone est finie
    const faim = h.alive && h.hp < h.maxHp * seuil && s.repas === 0 && !h.repas;
    if (!faim || ancienne) { sec = -1; return; }
    if (sec < 0) { if (h.inCombat) return; sec = 0; v.secs++; if (bourse() < R.prixRepas(s.zone, s)) v.pauvre++; }
    sec += dt; v.secT += dt; v.secMax = Math.max(v.secMax, sec);
  }
  /** Ce qu'il peut dépenser : ses pièces, et ce que vaut le contenu de son sac (rien n'y est mieux que ce qu'il porte : voir habille). */
  const bourse = () => s.pieces + s.sac.reduce((t, o) => t + R.prixDe(o, s), 0);

  function grandit() {
    const h = s.hero, spes = CLASSES[h.classe].specialisations;
    if (h.niveau >= 5 && !h.spe && !h.inCombat) T.choisisSpe(s, spes.includes(spe) ? spe : spes[Math.min(spes.length, Math.max(1, Number(spe) || 1)) - 1]);
    // comme quelqu'un qui a une idée en tête : la spécialisation d'abord, et un talent jusqu'au bout avant le suivant
    const suite = Object.values(T.TALENTS).filter((t) => t.classe === h.classe).sort((a, b) => (b.spe === h.spe) - (a.spe === h.spe));
    for (let encore = true; encore && h.points > 0;) {
      encore = false;
      for (const t of suite) while (h.points > 0 && T.prendTalent(s, t.id).ok) encore = true;
    }
  }
  function habille() {
    for (const o of s.sac.slice()) {
      if (!R.baseDe(o)) continue;
      const mieux = R.comparer(s, o.uid);
      if (mieux > 0 && (!R.peutPorter || R.peutPorter(s.hero.classe, o))) { if (R.equiper(s, o.uid).ok) robot.lecture += HUMAIN.objet; } 
    }
    // le sac se remplit entre deux passages au refuge : il jette ce qui vaut le moins
    while (s.sac.length > 26) R.jeter(s, s.sac.reduce((a, b) => (R.prixDe(b) < R.prixDe(a) ? b : a)).uid);
  }
  const tourneVers = (x, z) => {
    const h = s.hero, e = angle(h.yaw, Math.atan2(x - h.x, z - h.z));
    input.tourne = Math.abs(e) < 0.06 ? 0 : -Math.max(-1, Math.min(1, e * 3));
    return Math.abs(e);
  };
  const ennemi = () => {
    const h = s.hero;
    let best = null, bd = 18;
    for (const w of s.mobs) if (w.mode === 'chase' || w.mode === 'alert') { const d = Math.hypot(w.x - h.x, w.z - h.z); if (d < bd) { bd = d; best = w; } }
    return best;
  };

  /** Se bat une image contre une cible, comme le robot de balance.mjs : sorts, distances, esquives trois fois sur quatre. */
  let coup = 0, vuCombat = -9, contourne = 0, cote = 1, lui = null, bas = 0, basT = 0, approche = 0;
  function combat(w) {
    if (s.hero.targetId !== w.id) R.selectTarget(s, w.id);
    Object.assign(input, joue(s, bras));
    // chacun pousse contre un bout du même rocher : au bout de 4 s sans un coup, il en fait le tour, comme n'importe qui
    if (robot.t - vuCombat > 1) coup = robot.t;
    vuCombat = robot.t;
    if (robot.t - coup > 4 && s.hero.speed < 0.6 && w.mode === 'chase') { contourne = robot.t + 1.4; coup = robot.t; cote = -cote; }
    if (robot.t < contourne) { input.avance = 0.4; input.cote = cote; }
    // il tire de loin sur un monstre qui ne peut pas venir : celui-ci renonce, guérit, revient, sans fin. Au bout de 45 s sans l'avoir entamé davantage, il va le chercher
    if (lui !== w.id || w.hp < bas) { lui = w.id; bas = w.hp; basT = robot.t; } else if (robot.t - basT > 45) { basT = robot.t; approche = robot.t + 5; }
    if (robot.t < approche) va(w.x, w.z, 3);
    pas(COMBAT);
  }

  /** Il a reculé dans un recoin où la grille ne passe pas : la case libre la plus proche est derrière un mur. Il regarde par où sortir, en ligne droite. */
  let sortie = null;
  function trouveSortie(nav) {
    const h = s.hero;
    let best = null, bd = Infinity, gene;
    for (let k = 0; k < 24; k++) for (let l = 3; l <= 9; l += 1.5) {
      const dx = Math.sin(k * Math.PI / 12), dz = Math.cos(k * Math.PI / 12), c = nav.pres(h.x + dx * l, h.z + dz * l, 0.6);
      if (c < 0 || !(champ[c] < bd)) continue;
      gene = false;
      for (let q = 0.4; q <= l; q += 0.4) { const x = h.x + dx * q, z = h.z + dz * q; s.map.forNear(x, z, 3, (o) => { if (Math.hypot(o.x - x, o.z - z) < o.r + R.SOLDAT.rayon - 0.05) gene = true; }); }
      if (!gene) { bd = champ[c]; best = { x: h.x + dx * l, z: h.z + dz * l, t: robot.t + 4 }; }
    }
    return best;
  }

  /** Marche vers un point. Renvoie true quand on y est. Se défend en route. */
  function va(x, z, assez = 1.4) {
    const h = s.hero, nav = navDe(s.map);
    if (Math.hypot(x - h.x, z - h.z) < assez) { input.avance = input.cote = input.tourne = 0; return true; }
    const c = `${s.zone}:${s.map.version}:${Math.round(x)}:${Math.round(z)}`;
    if (c !== cle) { cle = c; champ = nav.vers(x, z, 5); bloque = 0; }
    if (sortie) {
      const e = tourneVers(sortie.x, sortie.z);
      input.avance = e < 0.3 ? 1 : 0; input.cote = 0;
      if (robot.t > sortie.t || Math.hypot(sortie.x - h.x, sortie.z - h.z) < 0.6) sortie = null;
      return false;
    }
    // descend le champ de distances, en regardant quelques cases plus loin
    let q = nav.pres(h.x, h.z, 2.5);
    if (q < 0 || champ[q] === Infinity) return (sortie = trouveSortie(nav)) ? false : null;      // un passage d'un mètre, trop étroit pour la grille
    for (let k = robot.t < prudent ? 2 : 4; k > 0; k--) {
      let best = q, bd = champ[q];
      const i = q % N, j = (q / N) | 0;
      for (const [di, dj] of VOISINS) { const n = (j + dj) * N + i + di; if (champ[n] < bd) { bd = champ[n]; best = n; } }
      if (best === q) break;
      q = best;
    }
    const e = tourneVers(nav.x(q), nav.z(q));
    input.avance = e < 1.2 ? 1 : 0; input.cote = 0;
    if (Math.hypot(h.x - bx, h.z - bz) > 0.8) { bx = h.x; bz = h.z; bloque = 0; } else if ((bloque += MARCHE) > 1.5) {
      // il pousse contre un obstacle : un pas de côté ; encore au même endroit, de l'autre côté, plus longtemps, puis en reculant
      butte = Math.hypot(h.x - ox, h.z - oz) < 2.5 ? butte + 1 : 0; ox = h.x; oz = h.z;
      detour = 0.6 + 0.3 * Math.min(butte, 6); bloque = 0.5; prudent = robot.t + 6;      // et il regarde où il met les pieds
      if (butte > 4 && (sortie = trouveSortie(nav))) { detour = 0; butte = 0; }
    }
    if (detour > 0) { detour -= MARCHE; input.cote = butte % 2 ? -1 : 1; if (butte > 3) input.avance = -1; }
    return false;
  }

  const arrete = () => { input.avance = input.cote = input.tourne = 0; };
  let souffle = 0, courses = false;                                     // il est en route pour le marchand (ou pour le feu) : il y va comme il est
  /** Blessé et tranquille : il s'arrête et mange, jusqu'au bout. Renvoie true si une image (ou un détour) vient de passer. */
  function seSoigne(but) {
    const h = s.hero, part = h.hp / h.maxHp;
    if (ancienne) { if (part >= (but.chef ? 0.97 : 0.8) || h.inCombat) return false; arrete(); pas(); return true; }
    if (h.repas) { arrete(); pas(); return true; }
    if (part >= (but.chef && Math.hypot(but.x - h.x, but.z - h.z) < FAIM.pres ? FAIM.chef : seuil)) return false;
    if (s.repas > 0) {                                     // le combat vient de finir : il souffle avant de pouvoir manger (si on le poursuit encore de loin, il repart)
      if (!h.inCombat) { souffle = 0; R.mange(s); } else if ((souffle += MARCHE) > 9) { if (souffle > 15) souffle = 0; return false; }
      arrete(); pas(); return true;
    }
    if (h.inCombat || courses) return false;
    // plus rien à manger : le feu s'il brûle déjà, sinon le marchand s'il a de quoi payer deux repas ; sinon il continue, et fait attention
    if (s.veilleuses.includes(s.zone) && !s.monde.feu) return auFeu();
    return !sansMarchand && !!R.marchandDe(s.zone, s) && bourse() >= 2 * R.prixRepas(s.zone, s) && marchand();
  }
  /** Le feu d'une Veilleuse rallumée soigne gratuitement. */
  function auFeu() {
    const v = ZONES[s.zone].veilleuse;
    courses = true;
    const la = vers({ x: v.x, z: v.z, assez: 2 }) === 'la' && M.interactionProche(s)?.type === 'veilleuse' && M.interagit(s).ok;
    courses = false;
    if (la) compte().repos++;
    return la;
  }
  /** Chez le marchand de la zone : il vend tout ce qui n'est pas mieux que ce qu'il porte, et refait un petit stock de repas. */
  let passage = -999;
  function marchand() {
    const qui = R.marchandDe(s.zone), p = Q.placePnj(s, qui);
    courses = true;
    const la = vers({ x: p.x, z: p.z, assez: 1.9 }) === 'la';
    courses = false;
    if (!la) return false;
    habille();
    passage = robot.t; compte().visites++; robot.lecture += HUMAIN.marche;
    if (s.sac.length && !R.vendre(s, qui, s.sac.map((o) => o.uid)).ok) throw new Error(`${qui} refuse d'acheter`);
    const n = Math.min(FAIM.stock - s.repas, Math.floor(s.pieces / R.prixRepas(s.zone, s)));
    if (n > 0 && !R.acheteRepas(s, qui, n).ok) throw new Error(`${qui} refuse de vendre`);
    pas();
    return true;
  }
  /** Au refuge pour une quête : il en profite, si le sac est lourd ou s'il n'a presque plus rien à manger. */
  function auMarche() {
    if (ancienne || sansMarchand || !R.marchandDe(s.zone, s) || s.hero.inCombat || robot.t - passage < 60 || !s.map.estRefuge(s.hero.x, s.hero.z)) return;
    if (s.sac.length >= FAIM.sac || (s.repas <= FAIM.stock / 2 && bourse() >= 2 * R.prixRepas(s.zone, s))) marchand();
  }

  /** Une seconde de vie : se défendre, se soigner, ou avancer vers le but. But : { x, z, assez, chef, butin }. Renvoie 'la' quand on y est. */
  function vers(but, limite = 90) {
    let fin = robot.t + limite;
    while (robot.t < fin) {
      const h = s.hero;
      if (!h.alive) { input.avance = input.cote = input.tourne = 0; for (let k = 0; k < 60; k++) pas(); R.revive(s); robot.lecture += 5; return 'mort'; }
      const w = ennemi();
      if (w) { combat(w); continue; }
      const avant = robot.t;
      if (!but.butin && seSoigne(but)) { fin += robot.t - avant; continue; }       // le temps d'un repas ou d'un détour ne compte pas
      const la = va(but.x, but.z, but.assez);
      if (la === null) { arrete(); for (let k = 0; k < 15; k++) pas(); return 'bloque'; }       // téléporté derrière une falaise : le jeu l'en ramène, encore faut-il lui en laisser le temps
      pas();
      if (la) return 'la';
    }
    return 'temps';
  }
  const butin = () => { for (const b of s.butins.slice()) if (Math.hypot(b.x - s.hero.x, b.z - s.hero.z) < 9) { vers({ x: b.x, z: b.z, assez: 1.5, butin: true }, 8); R.ramasser(s, b.id); } habille(); };

  /** Parle à quelqu'un : écoute, rend ce qui est prêt, prend ce qui est proposé. */
  function parle(pnj) {
    const p = Q.placePnj(s, pnj);
    if (vers({ x: p.x, z: p.z, assez: 1.9 }) !== 'la') return false;
    M.dialogue(s, pnj);
    let fait = false;
    const promotion = () => { const d = pnj === 'brune' && R.promotionPrete(s) && M.dialogue(s, pnj).promotion; if (!d) return; robot.lecture += lit(d.dit, d.charge, d.avantage); fait = R.promeut(s).ok || fait; robot.grades[d.rang] = horloge(); dit('── grade', d.nom); };
    for (const id of Q.quetesDuPnj(s, pnj).pretes) {
      const c = Q.recompenseDe(s, id).choix, rang = c.map((o) => R.comparer(s, o.uid) ?? o.score - (s.equipement[R.baseDe(o).emplacement]?.score || 0));
      robot.lecture += HUMAIN.quete + lit(Q.textesDe(s, id, 'rendu'));
      fait = Q.rendQuete(s, id, rang.indexOf(Math.max(...rang))).ok || fait;
    }
    promotion();
    for (const id of Q.quetesDuPnj(s, pnj).proposees) {
      if (Q.QUETES[id].contrat ? !robot.contrats : !aSaPortee(id) || !voulues.includes(id)) continue;
      robot.lecture += HUMAIN.quete + lit(Q.textesDe(s, id, 'propose'));
      fait = Q.prendQuete(s, id).ok || fait;
    }
    habille();
    auMarche();
    return fait;
  }

  let voulues = [];
  /** Une quête de son niveau, ou un de plus. Celles qui mènent dans une autre zone se prennent en passant : on les fera là-bas. */
  const faisable = (id) => Q.QUETES[id].niveau <= s.hero.niveau + 1;
  const aSaPortee = (id) => faisable(id) || etapeDe(id) !== zoneDuPnj(Q.QUETES[id].donneur);
  /** La zone où se fait la suite d'une quête en cours. */
  function zoneDe(id) {
    const q = Q.QUETES[id], v = Q.butsDe(s, id);
    if (Q.estPrete(s, id)) return Q.placePnj(s, q.rend).zone;
    const ouverts = q.buts.filter((b, k) => !v[k].fait && !v[k].ferme).map((b) => b.zone || (b.pnj ? Q.placePnj(s, b.pnj).zone : q.zone));
    return ouverts.includes(s.zone) ? s.zone : ouverts[0];
  }
  /** Un coffre à deux pas du chemin, dans un coin qui n'est pas trop dangereux : il fait le crochet, une fois par coffre. */
  const vusCoffres = new Set();
  function crochet() {
    const h = s.hero, sur = (c) => ZONES[s.zone].meutes.every((m) => Math.hypot(m.x - c.x, m.z - c.z) > 14 || (m.niveaux[1] <= h.niveau + 1 && m.rang !== 'chef'));
    const c = s.coffres.find((o) => !o.ouvert && !vusCoffres.has(o.id) && Math.hypot(o.x - h.x, o.z - h.z) < 22 && sur(o));
    if (!c) return false;
    vusCoffres.add(c.id);
    if (vers({ x: c.x, z: c.z, assez: 1.7 }, 60) !== 'la' || M.interactionProche(s)?.type !== 'coffre') return true;
    if (M.interagit(s).ok) { robot.coffres++; pas(); butin(); }
    return true;
  }
  /** Marche vers la porte qui mène à une autre zone, et la passe. */
  const VERS = { foret: { marais: 'marais', cols: 'marais' }, marais: { foret: 'foret', cols: 'cols' }, cols: { foret: 'marais', marais: 'marais' } };
  const voyage = (zone) => passe(ZONES[s.zone].passages.find((p) => p.vers === VERS[s.zone][zone]));

  // après deux échecs de suite, il fait autre chose et revient plus fort : au niveau suivant, ou après deux contrats
  const echecs = {}, cherches = new Set(), contratsVus = new Set();
  const rate = (id) => { const e = echecs[id] ||= { n: 0, jusqua: 0, contrats: 0 }; if (++e.n % 2 === 0) { e.jusqua = s.hero.niveau + 1; e.contrats = faits() + 2; } };
  const faits = () => robot.contratsFaits || 0;
  const remise = (id) => { const e = echecs[id]; return !!e && s.hero.niveau < e.jusqua && faits() < e.contrats; };

  /** Fait avancer une quête en cours : va où le suivi le dit, et s'occupe de ce qu'il y trouve. */
  function avance(id) {
    const e = s.quetes.encours[id];
    if (!e) return;
    // le robot ne suit qu'une quête : on l'épingle, puis on lit le repère que voit le joueur
    if (s.quetes.epingles[0] !== id) { s.quetes.epingles = [id]; s.monde.change = true; }
    input.avance = input.cote = input.tourne = 0; pas();
    const v = Q.suivi(s).find((x) => x.id === id);
    let ou = v?.ou;
    if (!ou) throw new Error(`pas de repère pour ${id}`);
    if (!ou.ici) { passe(ou); return; }
    if (v.prete) { parle(Q.QUETES[id].rend); return; }
    const buts = Q.QUETES[id].buts, avant = JSON.stringify(e.compte);
    // un repère qui ne montre qu'un grand rond : un vrai joueur relit la phrase et cherche, le robot connaît l'endroit mais compte ce temps-là
    const flou = buts.find((b, k) => b.indice && !v.buts[k].fait && !v.buts[k].ferme && b.indice.x === ou.x && b.indice.z === ou.z);
    if (flou) {
      const Z = ZONES[s.zone], vrai = flou.unique ? Z.meutes.find((m) => m.nom === flou.unique) : flou.objet ? Z.objets.find((o) => o.objet === flou.objet) : Z.points.find((p) => p.id === flou.lieu);
      ou = { ...ou, x: vrai.x, z: vrai.z, r: flou.unique ? vrai.r : 2 };
      if (!cherches.has(`${id}${flou.lieu || flou.objet || flou.unique}`)) { cherches.add(`${id}${flou.lieu || flou.objet || flou.unique}`); robot.lecture += HUMAIN.indice; }
    }
    // le repère montre le but ouvert le plus proche : on en déduit ce qu'on est venu faire
    const chasse = buts.some((b, k) => (b.type === 'tuer' || b.type === 'butin') && !v.buts[k].fait && !v.buts[k].ferme && [b.espece].flat().some((x) => ZONES[s.zone].meutes.some((m) => m.espece === x && m.x === ou.x && m.z === ou.z)));
    const chef = chasse && ZONES[s.zone].meutes.some((m) => m.x === ou.x && m.z === ou.z && m.rang === 'chef');
    const r = vers({ x: ou.x, z: ou.z, chef, assez: chasse ? Math.max(3, ou.r - 1) : ou.r > 4 ? ou.r - 0.6 : 1.7 });
    if (r === 'bloque' && ++coince < 20) { for (let k = 0; k < 15; k++) pas(); return; }
    if (r !== 'bloque') coince = 0;
    if (r === 'bloque') throw new Error(`pas de chemin vers ${ou.nom} (${id})`);
    if (r === 'mort') rate(id);
    if (r !== 'la') return;
    if (chasse) {
      const especes = buts.filter((b, k) => !v.buts[k].fait && b.espece).flatMap((b) => [b.espece].flat());
      const fin = robot.t + 40;
      while (robot.t < fin && s.hero.alive && s.quetes.encours[id] && !Q.estPrete(s, id)) {
        const h = s.hero, w = s.mobs.filter((o) => o.mode !== 'dead' && especes.includes(o.espece) && Math.hypot(o.homeX - ou.x, o.homeZ - ou.z) < 12).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
        if (!w) break;
        const la = vers({ x: w.x, z: w.z, assez: CLASSES[h.classe].portee - 0.6 }, 1);
        if (la === 'bloque') { input.avance = input.cote = input.tourne = 0; pas(); }       // il est entre deux arbres : on attend qu'il en sorte
        else if (la === 'la' && !ennemi()) combat(w);
        if (w.mode === 'dead') butin();
      }
      if (!s.hero.alive) rate(id); else butin();
    } else {
      for (let k = 0; k < 3; k++) {
        const p = M.interactionProche(s);
        if (!p) break;
        if (p.type === 'butin') { R.ramasser(s, p.id); continue; }
        if (p.type === 'passage') break;
        const o = M.interagit(s);
        if (!o.ok) throw new Error(`${id} : ${p.type} ${p.id} refuse (${o.reason})`);
        robot.lecture += lit(o.dialogue?.repliques || []);
        pas();
        if (JSON.stringify(s.quetes.encours[id]?.compte) !== avant) break;
      }
    }
  }
  function passe(ou) {
    const zone = s.zone;
    if (vers({ x: ou.x, z: ou.z, assez: 2 }) !== 'la') return;
    const p = M.interactionProche(s);
    if (p?.type !== 'passage') return;
    const o = M.interagit(s);
    if (!o.ok && o.code === 'bleme') throw new Error(`porte fermée : ${o.reason}`);
    if (s.zone !== zone) dit('zone', s.zone);
    pas();
  }

  /** Joue jusqu'à ce que toutes les quêtes de ces zones soient rendues. heures : on arrête là, c'est qu'une quête bloque. */
  robot.joue = (zones, heures = 6) => {
    voulues = programme(annexes).filter((id) => zones.includes(etapeDe(id)));
    let vide = 0;
    grandit(); habille();
    while (robot.t < heures * 3600) {
      const reste = voulues.filter((id) => !s.quetes.faites.includes(id));
      if (!reste.length) { pas(); return true; }
      if (s.hero.points > 0 && !s.hero.inCombat) grandit();       // un niveau gagné en plein combat : il place son point dès que c'est calme, comme l'aide le rappelle au joueur
      if (!presse && s.hero.alive && crochet()) continue;
      const cours = Object.keys(s.quetes.encours), iciDabord = (a, b) => (zoneDe(b) === s.zone) - (zoneDe(a) === s.zone);
      const pretes = cours.filter((id) => Q.estPrete(s, id) && zoneDe(id) === s.zone);
      if (pretes.length) { avance(pretes[0]); continue; }
      if (R.promotionPrete(s) && Q.placePnj(s, 'brune').zone === s.zone) { parle('brune'); continue; }
      // d'abord prendre ce qu'on propose ici et qui est à notre portée
      const offre = (id) => Q.disponible(s, id) && aSaPortee(id), ouest = (id) => Q.placePnj(s, Q.QUETES[id].donneur)?.zone;
      const prend = reste.find((id) => offre(id) && ouest(id) === s.zone);
      if (prend) { parle(Q.QUETES[prend].donneur); continue; }
      // puis la quête la plus facile, d'abord dans la zone où on est ; rapporter une réponse au loin se fait quand il n'y a plus rien ici
      const facile = cours.filter((id) => !Q.QUETES[id].contrat && !remise(id) && (faisable(id) || Q.estPrete(s, id))).sort((a, b) => iciDabord(a, b) || Q.QUETES[a].niveau - Q.QUETES[b].niveau)[0];
      if (facile) { if (zoneDe(facile) === s.zone) avance(facile); else voyage(zoneDe(facile)); vide = 0; continue; }
      for (const id of cours) if (Q.QUETES[id].contrat && Q.QUETES[id].zone !== s.zone) Q.abandonneQuete(s, id);    // on ne refait pas toute la route pour un contrat
      const k = cours.find((id) => Q.QUETES[id].contrat && s.quetes.encours[id]);
      if (k) { avance(k); continue; }
      const ailleurs = reste.find(offre);
      if (ailleurs && ouest(ailleurs) !== s.zone) { voyage(ouest(ailleurs)); continue; }
      // pas le niveau : le tableau d'affichage est là pour ça
      robot.contrats = true; robot.nbContrats = (robot.nbContrats || 0) + 1;
      const t = `tableau_${s.zone}`;
      if (!Object.values(ZONES).some((z) => z.tableau.id === t) || !parle(t)) { if (++vide > 40) throw new Error(`rien à faire : ${reste.join(', ')}`); }
      robot.contrats = false;
    }
    throw new Error(`trop long : il reste ${voulues.filter((id) => !s.quetes.faites.includes(id)).join(', ')}`);
  };
  robot.horloge = horloge;
  robot.prepare = () => { grandit(); habille(); };
  /** Un seul combat, pour mesurer : gagné ? en combien de temps ? avec combien de vie en moins ? */
  robot.duel = (max = 180) => {
    const t = robot.t;
    while (robot.t - t < max && s.hero.alive) { const w = ennemi() || s.mobs.find((o) => o.mode !== 'dead' && Math.hypot(o.x - s.hero.x, o.z - s.hero.z) < 25); if (!w) break; combat(w); }
    return { gagne: s.hero.alive, temps: robot.t - t, vie: s.hero.hp / s.hero.maxHp };
  };
  return robot;
}
// ───────────────────────── Parties toutes prêtes ─────────────────────────

/** Ce qu'on a en poche en arrivant dans une zone (le maladroit du milieu, mesuré par --etude, arrondi). */
const BOURSE = { foret: 0, marais: 350, cols: 2600 };
/** Une partie au début d'une zone, avec l'histoire d'avant déjà faite, un équipement et une bourse normaux pour ce niveau. */
export function partieA(zone, { classe = 'soldat', graine = 7, annexes } = {}) {
  const avant = { foret: [], marais: ['foret'], cols: ['foret', 'marais'] }[zone], niveau = { foret: 1, marais: 5, cols: 10 }[zone];
  const faites = programme(annexes).filter((id) => avant.includes(etapeDe(id)));
  // la première quête d'une zone se prend chez un personnage de la zone d'avant : on part donc de là
  const s = R.createGame({ seed: graine, graineButin: graine * 31, classe, niveau, zone, pieces: BOURSE[zone], quetes: { faites }, veilleuses: avant });
  if (niveau > 1) {
    for (const e of R.EMPLACEMENTS) {
      const o = R.tireObjet(s, { niveau: niveau - 1, rarete: 'commun', emplacement: e, classe });
      if (o) { s.sac.push(o); R.equiper(s, o.uid); }
    }
    const passe = Object.keys(ZONES)[Object.keys(ZONES).indexOf(zone) - 1];
    M.changeZone(s, passe);
  }
  return s;
}

const minutes = (t) => (t < 3600 ? `${(t / 60).toFixed(1)} min` : `${Math.floor(t / 3600)} h ${String(Math.round(t % 3600 / 60)).padStart(2, '0')}`);

/** Change des nombres de data.js pour cette partie-là : { REPAS: { depart, laisse: {…} }, ARGENT: { repas: {…} } }. */
const applique = (cible, neuf) => { for (const k in neuf) if (neuf[k] && typeof neuf[k] === 'object') applique(cible[k], neuf[k]); else cible[k] = neuf[k]; };
/** Joue une zone, ou « tout » : une seule partie du début à la fin. */
export function joueZone(zone, opts = {}) {
  if (opts.regles) applique({ REPAS: R.REPAS, ARGENT: R.ARGENT }, opts.regles);
  const tout = zone === 'tout', s = partieA(tout ? 'foret' : zone, opts), r = creeJoueur(s, opts), t0 = performance.now(), depart = s.hero.niveau;
  r.joue(tout ? Object.keys(ZONES) : [zone], opts.heures || (tout ? 14 : 5));
  return { zone: tout ? 'Tout' : zone, depart, vivres: r.vivres, fin: s.hero.niveau, xp: s.hero.xp, temps: r.t, humain: r.horloge(), lecture: r.lecture, morts: r.morts, contrats: r.contratsFaits || 0, refaits: r.refaits, coffres: r.coffres, niveaux: r.niveaux, quetes: r.quetes, auNiveau: r.auNiveau, sources: r.xp, tues: r.tues, puissance: s.hero.puissance, calcul: performance.now() - t0 };
}

/** Le tableau de marche : combien de temps à chaque niveau, d'où vient l'expérience. */
function raconte(l) {
  let total = 0;
  for (const z of l) {
    console.log(`\n═══ ${ZONES[z.zone]?.nom || z.zone} : niveau ${z.depart} → ${z.fin} en ${minutes(z.humain)} (robot : ${minutes(z.temps)}, lecture ${minutes(z.lecture)}), ${z.morts} mort(s), ${z.contrats} contrat(s) dont ${z.refaits} refait(s), ${z.coffres} coffre(s), puissance ${Math.round(z.puissance)}, calcul ${(z.calcul / 1000).toFixed(1)} s`);
    const x = Object.values(z.sources).reduce((a, b) => a + b, 0);
    console.log('    expérience :', Object.entries(z.sources).map(([k, v]) => `${k} ${v} (${Math.round(v / x * 100)} %)`).join(', '));
    console.log('    niveaux    :', Object.entries(z.niveaux).filter(([, t]) => t).map(([n, t]) => `${n} à ${minutes(total + t)}`).join(', '));
    console.log('    quêtes     :', Object.entries(z.quetes).map(([id, t]) => `${id} ${minutes(t)} (niv ${z.auNiveau[id]}, conseillé ${Q.QUETES[id].niveau})`).join(', '));
    console.log('    monstres   :', Object.entries(z.tues).map(([k, n]) => `${k} ${n}`).join(', '));
    for (const [k, v] of Object.entries(z.vivres)) console.log(`    vivres     : ${k}, ${minutes(v.humain)}, ${v.morts} mort(s) ; repas : ${v.manges} mangés (${v.coupes} coupés), ${v.trouves} trouvés, ${v.achetes} achetés, reste ${v.repas} ; pièces : ${v.gagnees} gagnées (${v.vendus} objets), ${v.depensees} dépensées, reste ${v.restantes} ; ${v.visites} fois chez le marchand, ${v.repos} au feu ; à sec ${v.secs} fois dont ${v.pauvre} sans le sou, ${minutes(v.secT)} en tout, ${minutes(v.secMax)} au plus long`);
    total += z.humain;
  }
  console.log(`\nToute l'histoire : ${minutes(total)}. Il faut ${XP_NIVEAUX.reduce((a, b) => a + b, 0)} points d'expérience pour le niveau 15.`);
}

/** Lance des parties dans leur propre processus, `lourds` à la fois. l : [{ zone, opts }]. Renvoie leurs résultats, dans l'ordre (null : le robot n'a pas fini). */
function enParallele(l, lourds) {
  const recus = l.map(() => null);
  let k = 0;
  const suivant = () => new Promise((ok) => {
    const i = k++;
    if (i >= l.length) return ok();
    const p = fork(fileURLToPath(import.meta.url), [JSON.stringify(l[i])]);
    p.on('message', (m) => { recus[i] = m; });
    p.on('exit', () => { if (!recus[i]) console.log(`pas finie : ${JSON.stringify(l[i])}`); ok(suivant()); });
  });
  return Promise.all(Array.from({ length: lourds }, suivant)).then(() => recus);
}
const milieu = (l) => { const t = l.slice().sort((a, b) => a - b); return t.length ? t[t.length >> 1] : 0; };
/** La nourriture et l'argent, sur beaucoup de parties entières : une ligne par joueur et par zone (la partie du milieu ; « pire » : la plus mauvaise). */
async function etude({ graines, joueurs, spes, zone: ou, ...opts }) {
  const l = [];
  for (const joueur of joueurs) for (const spe of spes) for (let g = 1; g <= graines; g++) l.push({ zone: ou, opts: { ...opts, joueur, spe, classe: SPECIALISATIONS[spe].classe, graine: g } });
  const r = await enParallele(l, 2), dit = [], par = [];
  for (const joueur of joueurs) for (const zone of Object.keys(ZONES)) {
    const v = l.map((o, i) => (o.opts.joueur === joueur ? r[i]?.vivres[zone] : null)).filter(Boolean), m = (f) => milieu(v.map(f)), pire = (f) => Math.max(...v.map(f));
    if (!v.length) continue;
    dit.push({ joueur, zone, minutes: Math.round(m((x) => x.humain) / 60), morts: `${m((x) => x.morts)} (pire ${pire((x) => x.morts)})`, mangés: m((x) => x.manges), trouvés: m((x) => x.trouves), achetés: `${m((x) => x.achetes)} (${Math.min(...v.map((x) => x.achetes))} à ${pire((x) => x.achetes)})`, 'pièces gagnées': m((x) => x.gagnees), dépensées: m((x) => x.depensees), 'reste en partant': `${m((x) => x.restantes)} (${Math.min(...v.map((x) => x.restantes))} à ${pire((x) => x.restantes)})`, 'à sec': `${m((x) => x.secs)} (pire ${pire((x) => x.secs)})`, 'sans le sou': pire((x) => x.pauvre), 'plus long à sec': `${Math.round(pire((x) => x.secMax))} s` });
  }
  for (const joueur of joueurs) for (const spe of spes) {
    const z = r.filter((x, i) => x && l[i].opts.joueur === joueur && l[i].opts.spe === spe), tot = (x, k) => Object.values(x.vivres).reduce((a, v) => a + v[k], 0);
    par.push({ joueur, spe, finies: `${z.length} sur ${graines}`, heures: (milieu(z.map((x) => x.humain)) / 3600).toFixed(2), morts: z.map((x) => x.morts).join(' '), mangés: milieu(z.map((x) => tot(x, 'manges'))), achetés: milieu(z.map((x) => tot(x, 'achetes'))), 'à sec': z.map((x) => tot(x, 'secs')).join(' '), 'pièces à la fin': z.map((x) => x.vivres[ou === 'tout' ? 'cols' : ou].restantes).join(' ') });
  }
  console.table(dit); console.table(par);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.send) {
    const { zone, opts } = JSON.parse(process.argv[2]);
    process.send(joueZone(zone, opts));
  } else {
    const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; }, a = (n) => args.includes(`--${n}`);
    const opts = { classe: opt('classe', 'soldat'), graine: Number(opt('graine', 7)), spe: opt('spe'), annexes: opt('annexes', 'toutes'), presse: a('presse'), bavard: a('bavard'), joueur: opt('joueur', 'habitue'), ancienne: a('ancienne'), sansMarchand: a('sans-marchand'), regles: JSON.parse(opt('regles', 'null')) };
    if (a('etude')) await etude({ ...opts, zone: opt('zone', 'tout'), graines: Number(opt('graines', 3)), joueurs: opt('joueurs', Object.keys(JOUEURS).join()).split(','), spes: opt('spes', Object.keys(SPECIALISATIONS).join()).split(',') });
    else if (opt('zone')) raconte([joueZone(opt('zone'), opts)]);
    else if (a('suite')) raconte([joueZone('tout', opts)]);
    else {
      const l = await enParallele(Object.keys(ZONES).map((zone) => ({ zone, opts })), 3), rate = Object.keys(ZONES).filter((_, i) => !l[i]);
      if (rate.length) throw new Error(`le robot n'a pas fini : ${rate.join(', ')}`);
      raconte(l);
    }
  }
}
