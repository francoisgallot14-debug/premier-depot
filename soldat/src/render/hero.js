// Le héros : un humain (humains/) conduit par l'état de la partie. Les postures, la marche et la cape sont dans animation/.
//
//   await chargeHumains() une fois, puis   const hero = createHero({ perso, equipement })   (sans rien : l'équipement de départ)
//   hero.update(dt, state) à chaque image · hero.onEvent(e, state) pour chaque événement · hero.habille({ perso, equipement }) quand il change de tenue
//   hero.vitrine(dt, { pose, x, y })      le même, vivant, sans partie en cours (création, fiche) ; x, y : où il regarde (radians, vers sa gauche et vers le haut)
//   hero.swordTip(v) · swordBase(v)       le tranchant de l'épée, le haut du bâton ou de l'arc, dans le monde, juste après update
//   hero.foyer(v) · mainLibre(v) · buste(v) · tete(v)   d'où partent flèches et sorts, où naît la magie, où l'on touche, où l'on écrit
//   hero.pain(m)                          ce qui reste du pain qu'il mange (0 : rien en main, 1 : entier) ; m reçoit sa place dans le monde (z : le bout qu'on mord, y : la croûte)
//   hero.step                             { n, x, z, side } : le dernier pied posé (n augmente à chaque pas)
import { SORTS, EQUIPEMENT_DEPART } from '../core/data.js';
import { OBJETS } from '../core/objets.js';
import { valide } from '../core/perso.js';
import { createHumain } from './humains/index.js';
import { createActeur, FAMILLES } from './animation/acteur.js';

/** Sort → geste, quand le sort ne le dit pas lui-même (champ « geste »). Les noms sont ceux de epee.js, arc.js et baton.js. */
const GESTES = {
  entaille: 'entaille', coup_de_grace: 'grace', bolas: 'lancer',
  tir_appuye: 'lache', perce_coeur: 'lache', fleche_plombee: 'bas', piege: 'pose', pluie_fleches: 'ciel', nasse: 'filet',
  boule_braise: 'jette', eclat_givre: 'enferme', onde_froide: 'frappe', colonne_feu: 'appelle', tombeau_glace: 'enferme',
};
const INCANTATIONS = { tir_appuye: 'vise', perce_coeur: 'perce', boule_braise: 'tisse' };
/** À défaut, selon le type du sort. */
const PAR_TYPE = { tir: ['lache', 'jette', 'lancer', 'vif'], frappe: ['entaille', 'pointe', 'vif'], zone: ['ciel', 'appelle', 'haut'], onde: ['frappe', 'haut', 'bas'], piege: ['pose', 'pousse'] };

/** L'équipement avec lequel on commence. */
export function equipementDeDepart() {
  const e = {}; for (const id of EQUIPEMENT_DEPART.pieces) if (OBJETS[id]) e[OBJETS[id].emplacement] = { base: id, score: 1, rarete: 'commun' };
  return e;
}

export function createHero({ perso = null, equipement = null, niveauDetail = 'heros' } = {}) {
  const corps = createHumain({ perso: valide(perso || {}), equipement: equipement || equipementDeDepart(), niveauDetail }), acteur = createActeur(corps), { A, pantin } = acteur, { group, os } = corps;
  group.name = 'heros';
  let blow = null, bond = null, seul = 0;

  function choisit(kind, variant) {
    const F = acteur.famille;
    if (kind === 'auto') { const g = F.autos[(variant || 0) % F.autos.length]; return Object.values(F.gestes).find((x) => x[0] === g); }
    const s = SORTS[kind], nom = [s?.geste, GESTES[kind], ...(PAR_TYPE[s?.type] || [])].find((n) => F.gestes[n]);
    return F.gestes[nom] || Object.values(F.gestes)[0];
  }

  function update(dt, state) {
    const h = state.hero, F = acteur.famille;
    A.x = h.x; A.z = h.z; A.yaw = h.yaw; A.map = state.map; A.vivant = h.alive !== false; A.deadT = h.deadT || 0;
    A.repas = h.repas ? h.repas.t : -1;
    A.combat = !h.repas && (!!h.inCombat || h.targetId != null || !!h.blow || !!h.incante); A.regardX = null; A.attitude = null; A.flaner = true;
    if (h.blow && h.blow !== blow) acteur.frappe(choisit(h.blow.kind, h.blow.variant), h.blow.hitAt);
    blow = h.blow || null; A.coupT = blow ? blow.t : -1;
    const inc = h.incante; A.incante = null;
    if (inc) { const noms = F.incante || {}; A.incante = noms[SORTS[inc.id]?.geste] || noms[INCANTATIONS[inc.id]] || Object.values(noms)[0] || null; A.incanteK = inc.t / Math.max(0.05, inc.dur); }
    A.tient = !!h.mur; A.tourbillon = h.whirl || null; A.charge = !!h.charge; A.sonne = h.effets?.etourdi ? 1 : 0;
    if (bond && !h.bond) acteur.freine(); bond = h.bond || null; A.bond = bond; if (bond) bond.haut = bond.genre === 'brume' || bond.dur < 0.2 ? 0 : 0.55;
    acteur.anime(dt);
  }

  /** Réagit aux événements du jeu (docs/MONDE.md). */
  function onEvent(e) {
    if (e.type === 'hit' && e.target === 'hero') {
      const k = (acteur.pas.n + (seul++)) % 2 ? 1 : -1; acteur.choque(8.5, 6.5 * k, 1.2, 0.5); acteur.touche();
    } else if (e.type === 'absorb') acteur.choque(2.6, -2, 1.1, 1.4);
    else if (e.type === 'shield_start') acteur.pare();
    else if (e.type === 'charge_end') acteur.freine();
    else if (e.type === 'niveau' || e.type === 'quete_rendue') acteur.humeur('content', 0.9);
    else if (e.type === 'combat') { acteur.humeur('content', 0); if (e.on && A.vivant) acteur.choque(0, 0, 0.7, 0); }
  }

  /** Vivant, sans partie : il respire, cligne des yeux et suit du regard. */
  function vitrine(dt, vue = {}) {
    A.x = group.position.x; A.z = group.position.z; A.yaw = group.rotation.y; A.map = null; A.vivant = true; A.deadT = 0; A.combat = vue.pose === 'garde'; A.coupT = -1;
    A.incante = A.tourbillon = A.bond = A.attitude = null; A.charge = A.tient = false; A.sonne = 0; A.repas = -1; A.regardX = vue.x ?? null; A.regardY = vue.y || 0; A.flaner = vue.x === undefined && vue.flane !== false;
    acteur.anime(dt);
  }

  const point = (out, os1, p) => out.set(p[0], p[1], p[2]).applyMatrix4(os[os1].matrixWorld), CENTRE = [0, 0, 0], PAUME = [0, 0.1, 0.03];
  const lame = (out, bout) => { const a = corps.arme; return !a ? point(out, 'hand_r', CENTRE) : point(out, a.os, a.famille === 'arc' ? (bout ? a.pointes[0] : CENTRE) : a.famille === 'baton' ? (bout ? a.pointe : CENTRE) : bout ? a.pointe : a.base); };
  return {
    group, corps, update, onEvent, vitrine, step: acteur.pas, acteur,
    habille(o) { corps.habille({ perso: o.perso && valide(o.perso), equipement: o.equipement }); acteur.habille(); },
    /** Une petite fierté : il se redresse et sourit (nouvelle pièce d'équipement). */
    fier() { acteur.humeur('content', 1); acteur.choque(3, 0, -0.5, 0); },
    swordTip: (out) => lame(out, true), swordBase: (out) => lame(out, false),
    /** D'où partent les tirs : la pointe de la flèche, le foyer du bâton ; à l'épée, la main libre. */
    foyer(out) { const a = corps.arme; return a?.foyer ? point(out, a.os, a.foyer) : a?.famille === 'arc' ? point(out, 'bouclier', [0, 0, 0.12]) : point(out, 'hand_l', PAUME); },
    mainLibre: (out) => point(out, corps.arme?.famille === 'arc' ? 'hand_r' : 'hand_l', PAUME),
    pain(out) { const k = acteur.pain; if (k > 0) pantin.pain(acteur.famille === FAMILLES.baton, out); return k; },
    buste: (out) => point(out, 'spine_03', CENTRE),
    /** Juste au-dessus de la tête. */
    tete(out) { point(out, 'Head', CENTRE); out.y += (corps.M.taille - corps.M.tete + 0.12) * group.scale.y; return out; },
    dispose() { corps.dispose(); }, get pantin() { return pantin; },
  };
}
