// Un robot joue TOUTE l'histoire des trois zones avec les vraies règles, en accéléré : « node tests/histoire.mjs ».
// Il prouve qu'aucune quête ne bloque, et mesure l'expérience et le temps passé à chaque niveau.
//   node tests/histoire.mjs                les trois zones à la fois, chacune dans son processus (moins d'une minute)
//   node tests/histoire.mjs --suite        une seule partie, du début à la fin (plus long, plus juste)
//   node tests/histoire.mjs --zone marais  une seule zone (quelques secondes)
//   options : --classe soldat|rodeur|mage  --spe 1|2|3 (ou le nom de la spécialisation)  --graine 7  --bavard
//             --annexes toutes|moitie|aucune : combien de quêtes en plus de l'histoire (toutes, si on ne dit rien)
//             --presse : il n'ouvre aucun coffre (sinon, il fait un crochet pour ceux qu'il voit)
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as R from '../src/core/index.js';
import { createMap } from '../src/core/map.js';
import { ZONES } from '../src/core/zones.js';
import * as M from '../src/core/monde.js';
import * as Q from '../src/core/quetes.js';
import * as T from '../src/core/talents.js';
import { CLASSES } from '../src/core/classes.js';
import { XP_NIVEAUX } from '../src/core/niveaux.js';
import { creeRobot, joue } from './balance.mjs';

// ───────────────────────── Trouver son chemin ─────────────────────────

const PAS = 0.8, DEMI = 86, N = Math.round(2 * DEMI / PAS) + 1;
const VOISINS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

/** Les cases où un personnage passe à pied, et les chemins qui y mènent. marge : place gardée autour de lui. */
export function creeNav(map, marge = 0.52) {
  const libre = new Uint8Array(N * N), cout = new Float32Array(N * N), monde = (i) => i * PAS - DEMI;
  const num = (x, z) => Math.max(0, Math.min(N - 1, Math.round((z + DEMI) / PAS))) * N + Math.max(0, Math.min(N - 1, Math.round((x + DEMI) / PAS)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = monde(i), z = monde(j);
    if (Math.hypot(x, z) > map.radius - 0.5) continue;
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
const navs = new Map();
export const navDe = (map) => { if (!navs.has(map)) navs.set(map, creeNav(map)); return navs.get(map); };

// ───────────────────────── Le robot ─────────────────────────

const MARCHE = 1 / 30, COMBAT = 1 / 60;    // le robot se bat au rythme de balance.mjs, et marche deux fois plus grossièrement
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Ce qu'un vrai joueur fait en plus du robot : il lit, il fouille son sac, il se perd un peu. En secondes, ajoutées au temps mesuré. */
export const HUMAIN = { replique: 2, lettre: 1 / 20, quete: 6, objet: 7, talent: 15, indice: 40, flane: 1.5 };
/** Le temps de lire des répliques : le doigt qui touche l'écran, et vingt lettres par seconde (une réplique de cent lettres : 7 s). */
export const lit = (...textes) => textes.flat().reduce((t, x) => t + HUMAIN.replique + (x?.length || 0) * HUMAIN.lettre, 0);

const RANG_ZONE = Object.keys(ZONES), zoneDuPnj = (p) => RANG_ZONE.find((z) => ZONES[z].tableau.id === p || ZONES[z].pnj.some((o) => o.id === p));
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

export function creeJoueur(s, { bavard = false, spe, annexes, presse = false } = {}) {
  const robot = { t: 0, lecture: 0, morts: 0, niveaux: { [s.hero.niveau]: 0 }, quetes: {}, auNiveau: {}, xp: {}, tues: {}, coffres: 0, refaits: 0, journal: [] };
  const input = { avance: 0, cote: 0, tourne: 0 };
  let champ = null, cle = '', bloque = 0, bx = 0, bz = 0, detour = 0;
  let coince = 0, butte = 0, ox = 0, oz = 0, prudent = 0;
  const bras = creeRobot(s.seed);
  const dit = (...a) => { if (bavard) console.log(`${(robot.t / 60).toFixed(1)} min  niv ${s.hero.niveau}`, ...a); };

  const horloge = () => robot.t * HUMAIN.flane + robot.lecture;
  let autour = '';
  function pas(dt = MARCHE) {
    if (bavard && s.hero.inCombat) autour = s.mobs.filter((w) => w.mode === 'chase').map((w) => `${w.espece} ${w.niveau} (${Math.round(w.hp / w.maxHp * 100)} %)`).join(', ');
    const ev = R.update(s, input, dt);
    robot.t += dt;
    for (const e of ev) {
      robot.onEv?.(e);
      if (e.type === 'niveau') { robot.niveaux[e.n] = horloge(); robot.lecture += HUMAIN.talent; grandit(); dit('── niveau', e.n); }
      else if (e.type === 'xp') robot.xp[e.source] = (robot.xp[e.source] || 0) + e.amount;
      else if (e.type === 'mob_mort') robot.tues[e.espece] = (robot.tues[e.espece] || 0) + 1;
      else if (e.type === 'hero_death') { robot.morts++; dit('mort :', autour, `à ${Math.round(s.hero.x)}, ${Math.round(s.hero.z)}`); }
      else if (e.type === 'quete_rendue') { robot.quetes[e.id] = horloge(); robot.auNiveau[e.id] = s.hero.niveau; if (Q.QUETES[e.id].contrat) { robot.contratsFaits = faits() + 1; if (contratsVus.has(e.id)) robot.refaits++; contratsVus.add(e.id); } dit('rendue', e.id, e.xp, 'xp', 'puissance', Math.round(s.hero.puissance)); }
      else if (e.type === 'quete_prise') dit('prise', e.id);
      else if (e.type === 'lecture') robot.lecture += lit(e.texte);
    }
  }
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
    while (s.sac.length > 20) R.jeter(s, s.sac[0].uid);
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
  function combat(w) {
    if (s.hero.targetId !== w.id) R.selectTarget(s, w.id);
    Object.assign(input, joue(s, bras));
    pas(COMBAT);
  }

  /** Marche vers un point. Renvoie true quand on y est. Se défend en route. */
  function va(x, z, assez = 1.4) {
    const h = s.hero, nav = navDe(s.map);
    if (Math.hypot(x - h.x, z - h.z) < assez) { input.avance = input.cote = input.tourne = 0; return true; }
    const c = `${s.zone}:${Math.round(x)}:${Math.round(z)}`;
    if (c !== cle) { cle = c; champ = nav.vers(x, z, 5); bloque = 0; }
    // descend le champ de distances, en regardant quelques cases plus loin
    let q = nav.pres(h.x, h.z, 2.5);
    if (q < 0 || champ[q] === Infinity) return null;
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
    }
    if (detour > 0) { detour -= MARCHE; input.cote = butte % 2 ? -1 : 1; if (butte > 3) input.avance = -1; }
    return false;
  }

  /** Une seconde de vie : se défendre, se soigner, ou avancer vers le but. But : { x, z, assez }. Renvoie 'la' quand on y est. */
  function vers(but, limite = 90) {
    const fin = robot.t + limite;
    while (robot.t < fin) {
      const h = s.hero;
      if (!h.alive) { input.avance = input.cote = input.tourne = 0; for (let k = 0; k < 60; k++) pas(); R.revive(s); robot.lecture += 5; return 'mort'; }
      const w = ennemi();
      if (w) { combat(w); continue; }
      if (h.hp < h.maxHp * (but.chef ? 0.97 : 0.8) && !h.inCombat) { input.avance = input.cote = input.tourne = 0; pas(); continue; }
      const la = va(but.x, but.z, but.assez);
      if (la === null) return 'bloque';
      pas();
      if (la) return 'la';
    }
    return 'temps';
  }
  const butin = () => { for (const b of s.butins.slice()) if (Math.hypot(b.x - s.hero.x, b.z - s.hero.z) < 9) { vers({ x: b.x, z: b.z, assez: 1.5 }, 8); R.ramasser(s, b.id); } habille(); };

  /** Parle à quelqu'un : écoute, rend ce qui est prêt, prend ce qui est proposé. */
  function parle(pnj) {
    const p = Q.placePnj(s, pnj);
    if (vers({ x: p.x, z: p.z, assez: 1.9 }) !== 'la') return false;
    M.dialogue(s, pnj);
    let fait = false;
    for (const id of Q.quetesDuPnj(s, pnj).pretes) {
      const c = Q.recompenseDe(s, id).choix, rang = c.map((o) => R.comparer(s, o.uid) ?? o.score - (s.equipement[R.baseDe(o).emplacement]?.score || 0));
      robot.lecture += HUMAIN.quete + lit(Q.textesDe(s, id, 'rendu'));
      fait = Q.rendQuete(s, id, rang.indexOf(Math.max(...rang))).ok || fait;
    }
    for (const id of Q.quetesDuPnj(s, pnj).proposees) {
      if (Q.QUETES[id].contrat ? !robot.contrats : !aSaPortee(id) || !voulues.includes(id)) continue;
      robot.lecture += HUMAIN.quete + lit(Q.textesDe(s, id, 'propose'));
      fait = Q.prendQuete(s, id).ok || fait;
    }
    habille();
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

/** Une partie au début d'une zone, avec l'histoire d'avant déjà faite et un équipement normal pour ce niveau. */
export function partieA(zone, { classe = 'soldat', graine = 7, annexes } = {}) {
  const avant = { foret: [], marais: ['foret'], cols: ['foret', 'marais'] }[zone], niveau = { foret: 1, marais: 5, cols: 10 }[zone];
  const faites = programme(annexes).filter((id) => avant.includes(etapeDe(id)));
  // la première quête d'une zone se prend chez un personnage de la zone d'avant : on part donc de là
  const s = R.createGame({ seed: graine, graineButin: graine * 31, classe, niveau, zone, quetes: { faites }, veilleuses: avant });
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

export function joueZone(zone, opts = {}) {
  const s = partieA(zone, opts), r = creeJoueur(s, opts), t0 = performance.now(), depart = s.hero.niveau;
  r.joue([zone], opts.heures || 5);
  return { zone, depart, fin: s.hero.niveau, xp: s.hero.xp, temps: r.t, humain: r.horloge(), lecture: r.lecture, morts: r.morts, contrats: r.contratsFaits || 0, refaits: r.refaits, coffres: r.coffres, niveaux: r.niveaux, quetes: r.quetes, auNiveau: r.auNiveau, sources: r.xp, tues: r.tues, puissance: s.hero.puissance, calcul: performance.now() - t0 };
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
    total += z.humain;
  }
  console.log(`\nToute l'histoire : ${minutes(total)}. Il faut ${XP_NIVEAUX.reduce((a, b) => a + b, 0)} points d'expérience pour le niveau 15.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
  const opts = { classe: opt('classe', 'soldat'), graine: Number(opt('graine', 7)), spe: opt('spe'), annexes: opt('annexes', 'toutes'), presse: args.includes('--presse'), bavard: args.includes('--bavard') };
  if (process.send) {
    process.send(joueZone(args[0], opts));
  } else if (opt('zone')) raconte([joueZone(opt('zone'), opts)]);
  else if (args.includes('--suite')) {
    const s = partieA('foret', opts), r = creeJoueur(s, opts), t0 = performance.now();
    r.joue(Object.keys(ZONES), 12);
    raconte([{ zone: 'Tout', depart: 1, fin: s.hero.niveau, temps: r.t, humain: r.horloge(), lecture: r.lecture, morts: r.morts, contrats: r.contratsFaits || 0, refaits: r.refaits, coffres: r.coffres, niveaux: r.niveaux, quetes: r.quetes, auNiveau: r.auNiveau, sources: r.xp, tues: r.tues, puissance: s.hero.puissance, calcul: performance.now() - t0 }]);
  } else {
    const l = await Promise.all(Object.keys(ZONES).map((z) => new Promise((ok, ko) => {
      const p = fork(fileURLToPath(import.meta.url), [z, ...args]);
      let recu = null;
      p.on('message', (m) => { recu = m; });
      p.on('exit', (code) => (recu ? ok(recu) : ko(new Error(`${z} : le robot n'a pas fini (code ${code})`))));
    })));
    raconte(l);
  }
}
