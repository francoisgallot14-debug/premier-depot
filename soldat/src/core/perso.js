// Le personnage que le joueur se crée : sa race, son visage, ses cheveux, son nom.
// Uniquement des choix, sans aucun effet sur le combat. La 3D et l'écran de création lisent ces listes.
// Les identifiants sont écrits dans les sauvegardes : on peut changer un nom ou une couleur, jamais un identifiant.

const choix = (id, nom, couleur) => (couleur ? { id, nom, couleur } : { id, nom });

/** Les rubriques, dans l'ordre de l'écran de création. */
export const RUBRIQUES = [
  { id: 'genre', nom: 'Genre' },
  { id: 'carrure', nom: 'Carrure' },
  { id: 'peau', nom: 'Teint' },
  { id: 'visage', nom: 'Visage' },
  { id: 'yeux', nom: 'Yeux' },
  { id: 'couleurYeux', nom: 'Couleur des yeux' },
  { id: 'sourcils', nom: 'Sourcils' },
  { id: 'nez', nom: 'Nez' },
  { id: 'bouche', nom: 'Bouche' },
  { id: 'cheveux', nom: 'Cheveux' },
  { id: 'couleurCheveux', nom: 'Couleur des cheveux' },
  { id: 'barbe', nom: 'Barbe' },
  { id: 'detail', nom: 'Détail' },
];

/** Les races. Une seule pour l'instant ; une autre s'ajoutera ici avec ses propres listes. */
export const RACES = {
  humain: {
    id: 'humain',
    nom: 'Humain',
    options: {
      genre: [choix('homme', 'Homme'), choix('femme', 'Femme')],
      carrure: [choix('fine', 'Fine'), choix('moyenne', 'Moyenne'), choix('large', 'Large')],
      peau: [
        choix('porcelaine', 'Porcelaine', '#ffe4d0'),
        choix('clair', 'Clair', '#ffd8b4'),
        choix('peche', 'Pêche', '#f6c497'),
        choix('dore', 'Doré', '#e5ab75'),
        choix('hale', 'Hâlé', '#cb8c58'),
        choix('ambre', 'Ambré', '#a96c40'),
        choix('brun', 'Brun', '#814d2e'),
        choix('ebene', 'Ébène', '#583323'),
      ],
      visage: [
        choix('ovale', 'Ovale'), choix('rond', 'Rond'), choix('carre', 'Carré'),
        choix('long', 'Long'), choix('anguleux', 'Anguleux'), choix('coeur', 'En cœur'),
      ],
      yeux: [choix('ronds', 'Ronds'), choix('amande', 'En amande'), choix('tombants', 'Tombants'), choix('plisses', 'Plissés')],
      couleurYeux: [
        choix('noir', 'Noir', '#2b211f'),
        choix('brun', 'Brun', '#6e4126'),
        choix('noisette', 'Noisette', '#97683a'),
        choix('miel', 'Miel', '#c08a35'),
        choix('vert', 'Vert', '#578a4c'),
        choix('gris', 'Gris', '#8896a0'),
        choix('bleu', 'Bleu', '#3f74b0'),
        choix('bleu_clair', 'Bleu clair', '#7db4d8'),
      ],
      sourcils: [choix('fins', 'Fins'), choix('droits', 'Droits'), choix('arques', 'Arqués'), choix('epais', 'Épais')],
      nez: [choix('petit', 'Petit'), choix('droit', 'Droit'), choix('large', 'Large'), choix('busque', 'Busqué')],
      bouche: [choix('fine', 'Fine'), choix('pleine', 'Pleine'), choix('large', 'Large'), choix('souriante', 'Souriante')],
      cheveux: [
        choix('rase', 'Crâne rasé'), choix('courts', 'Courts'), choix('ebouriffes', 'Ébouriffés'), choix('raie', 'Raie sur le côté'),
        choix('boucles', 'Bouclés'), choix('mi_longs', 'Mi-longs'), choix('longs', 'Longs'), choix('queue', 'Queue de cheval'),
        choix('tresse', 'Tresse'), choix('chignon', 'Chignon'), choix('macarons', 'Macarons'),
      ],
      couleurCheveux: [
        choix('noir', 'Noir', '#231d20'),
        choix('brun_fonce', 'Brun foncé', '#3a2620'),
        choix('brun', 'Brun', '#5a3520'),
        choix('chatain', 'Châtain', '#7b4c2b'),
        choix('chatain_clair', 'Châtain clair', '#a06d40'),
        choix('blond_fonce', 'Blond foncé', '#bd8f4e'),
        choix('blond', 'Blond', '#dcb466'),
        choix('blond_pale', 'Blond pâle', '#efdca6'),
        choix('auburn', 'Auburn', '#7a2f22'),
        choix('roux', 'Roux', '#bf5627'),
        choix('gris', 'Gris', '#8d8e93'),
        choix('blanc', 'Blanc', '#e8e6e0'),
      ],
      // permise pour tous
      barbe: [
        choix('aucune', 'Aucune'), choix('naissante', 'Barbe naissante'), choix('moustache', 'Moustache'),
        choix('bouc', 'Bouc'), choix('courte', 'Barbe courte'), choix('longue', 'Barbe longue'),
      ],
      detail: [
        choix('aucun', 'Aucun'), choix('taches', 'Taches de rousseur'), choix('cicatrice_joue', 'Cicatrice sur la joue'),
        choix('cicatrice_oeil', 'Cicatrice sur l’œil'), choix('peinture', 'Peinture de guerre'), choix('rides', 'Rides'),
      ],
    },
  },
};

const NOM_MAX = 16;
const PAR_DEFAUT = {
  race: 'humain', nom: 'Soldat',
  genre: 'homme', carrure: 'moyenne', peau: 'clair', visage: 'ovale', yeux: 'ronds', couleurYeux: 'brun',
  sourcils: 'droits', nez: 'petit', bouche: 'souriante', cheveux: 'ebouriffes', couleurCheveux: 'brun', barbe: 'aucune', detail: 'aucun',
};

/** Le personnage proposé au départ. */
export const personnageParDefaut = () => ({ ...PAR_DEFAUT });

/** Le choix fait dans une rubrique : trouveChoix(perso, 'peau') → { id, nom, couleur }. */
export function trouveChoix(perso, rubrique) {
  const p = valide(perso);
  return RACES[p.race].options[rubrique]?.find((c) => c.id === p[rubrique]) || null;
}

/**
 * Nettoie un nom : lettres de toutes les langues, chiffres, espaces, tirets et apostrophes, 16 caractères au plus.
 * Renvoie '' s'il ne reste rien : l'écran de création peut ainsi demander un nom.
 */
export function nettoieNom(texte) {
  if (typeof texte !== 'string') return '';
  const propre = texte.slice(0, 400).normalize('NFC')
    .replace(/['‘`´]/g, '’')
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N} ’-]/gu, '')
    .replace(/ +/g, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '');       // commence par une lettre ou un chiffre
  return [...propre].slice(0, NOM_MAX).join('').trim();
}

/** Un personnage au hasard. rng : celui de createRng. Le nom déjà tapé peut être gardé. */
export function hasard(rng, nom) {
  const p = { ...PAR_DEFAUT, nom: nettoieNom(nom) || PAR_DEFAUT.nom };
  for (const [rubrique, liste] of Object.entries(RACES[p.race].options)) p[rubrique] = rng.pick(liste).id;
  // Un visage sur deux reste sans détail, et la barbe au hasard est pour les hommes (à la main, chacun choisit).
  const sansBarbe = rng.next() < 0.4, sansDetail = rng.next() < 0.5;
  if (sansBarbe || p.genre === 'femme') p.barbe = 'aucune';
  if (sansDetail) p.detail = 'aucun';
  return p;
}

/** Rend toujours un personnage complet : ce qui manque ou n'existe pas reprend la valeur de départ. Ne plante jamais. */
export function valide(perso) {
  const brut = perso && typeof perso === 'object' ? perso : {};
  const race = typeof brut.race === 'string' && Object.hasOwn(RACES, brut.race) ? brut.race : PAR_DEFAUT.race;
  const p = { race, nom: nettoieNom(brut.nom) || PAR_DEFAUT.nom };
  for (const [rubrique, liste] of Object.entries(RACES[race].options)) {
    const trouve = liste.find((c) => c.id === brut[rubrique]) || liste.find((c) => c.id === PAR_DEFAUT[rubrique]) || liste[0];
    p[rubrique] = trouve.id;
  }
  return p;
}
