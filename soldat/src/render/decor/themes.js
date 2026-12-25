// L'ambiance de chaque monde : toutes les couleurs et les dosages du décor sont ici, on peut les changer sans toucher au reste.
// Couleurs en hexadécimal, distances en mètres, « force » de 0 (rien) à 1 (à fond) sauf pour les lumières.

export const THEMES = {
  // ───────── Forêt de Chênebrume : bleu-vert profond, trouées de lumière dorée ─────────
  foret: {
    id: 'foret',
    soleil: [0.74, 0.86, 0.30],               // direction VERS le soleil
    lumiere: {                                // la Veilleuse est éteinte
      brume: 0x78aaa0,                        // couleur de l'air au loin (et du fond)
      vue: 1,                                 // on voit plus loin (> 1) ou moins loin (< 1)
      versSoleil: { c: 0xedd48f, large: 0.5, fin: 0.35 },          // l'air se dore du côté du soleil
      versHaut: { c: 0xcce0b8, force: 0.55, debut: 0.12, fin: 0.8 },
      versBas: [0.72, 0.80, 0.82],            // l'air vu d'en haut est plus sombre
      nappe: { force: 0.34, chute: 0.55, debut: 9, fin: 34 },      // brume au ras du sol
      ciel: 0xb2dfe2, solRenvoi: 0x55694a, douce: 2.2,             // lumière douce : d'en haut, d'en bas, force
      couleurSoleil: 0xffd092, forceSoleil: 4.0,
      exposition: 0.9,
      teinte: [1, 1, 1],                      // filtre final sur toute l'image
    },
    allumee: {                                // la Veilleuse brûle : seulement ce qui change
      brume: 0x93b598, vue: 1.16, versSoleil: { c: 0xffdc8c, large: 0.6, fin: 0.4 }, nappe: { force: 0.16, chute: 0.7, debut: 14, fin: 40 },
      ciel: 0xc8e6d4, solRenvoi: 0x6f7848, couleurSoleil: 0xffcb80, forceSoleil: 4.5, exposition: 0.95, teinte: [1.03, 1.0, 0.95],
    },
    horizon: { dessin: 'bois', sombre: [0.50, 0.66, 0.66], clair: 0xffffff },
    sol: {
      herbe: [0x3f6c58, 0x4f7a51], herbeClaire: [0x5f8c46, 0x7c994d], reflet: [1.32, 1.14, 0.80],
      humus: [0x52493b, 0x6c583f], feuille: [0x7c5535, 0xb58245], chemin: [0x795e46, 0xaa8c69], vase: 0x4a4636,
    },
    // couleurs des arbres, des rochers et des accessoires
    couleurs: {
      ecorce: 0x66503f, ecorceSombre: 0x3d302e, ecorceClaire: 0x92745a, ecorceSapin: 0x5b473e,
      mousse: 0x6f9440, mousseSombre: 0x3f6236,
      chene: [0x1f4a3f, 0x3d7a42, 0x86ad45],  // dessous, milieu, dessus
      sapin: [0x1d4d4c, 0x2b6a57, 0x5a9f6c],
      bouleau: [0x44703f, 0x7c9f45, 0xc2bd5c],
      tronc: 0xe9e2d2, troncOmbre: 0xa9aca6,
      pierre: 0x7b8790, pierreSombre: 0x465362, pierreClaire: 0xa0a7a4,
      bois: 0xd9b07a, boisCerne: 0xa87443,
      fougere: [0x1e5538, 0x74a846], plante: [0x1f5a40, 0x5f9d4c, 0x8fc067],
      buisson: [0x1c4a3a, 0x3c7a45, 0x7fae4c], ronce: [0x1a463c, 0x33704b, 0x6aa055], baie: 0xd8662e,
      planche: 0x9a7350, plancheSombre: 0x5e4433, toile: 0xe6d3ab, toileOmbre: 0xb58f66, guet: 0xa8402f, chaume: 0xc9a25e,
      fer: 0x59606b, lueur: 0xffc861, feu: 0xff9a3c,
    },
    arbres: { chene: ['chene'], sapin: ['sapin'], bouleau: ['bouleau'] },   // quels modèles pour chaque sorte d'arbre de la carte
    dehors: ['chene', 'sapin', 'sapin', 'bouleau'],                      // les arbres hors d'atteinte, dans la brume
    neige: 0,
    rais: { c: [1.0, 0.86, 0.52], force: 1 },
    poussieres: { c: [1.0, 0.90, 0.62], vive: [1.0, 0.93, 0.45], sorte: 'pollen', nombre: 1 },
    volants: ['feuilles', 'papillons'], feuilles: [0xdb9e38, 0xcc6b2e, 0xb8b847],
    nappes: { c: 0xb9d6c4, force: 0 },
    eau: { fond: 0x2f6a66, bord: 0x6f8f5a, reflet: 0.85, ecume: 0xd9efe0 },
  },

  // ───────── Marais de Tristelande : crépuscule violet et vert-de-gris, eaux noires qui gardent le ciel ─────────
  marais: {
    id: 'marais',
    soleil: [0.80, 0.50, -0.34],
    lumiere: {
      brume: 0x7d739c, vue: 0.98,
      versSoleil: { c: 0xf2a58c, large: 0.72, fin: 0.5 },
      versHaut: { c: 0x4a4a86, force: 0.9, debut: 0.05, fin: 0.7 },
      versBas: [0.62, 0.72, 0.78],
      nappe: { force: 0.62, chute: 0.8, debut: 5, fin: 26 },
      ciel: 0xa79be0, solRenvoi: 0x3f6a62, douce: 2.0,
      couleurSoleil: 0xffbd9c, forceSoleil: 3.1,
      exposition: 0.92, teinte: [1, 1, 1],
    },
    allumee: {
      brume: 0x9a7f96, vue: 1.16, versSoleil: { c: 0xffbd84, large: 0.85, fin: 0.6 }, nappe: { force: 0.3, chute: 1, debut: 9, fin: 34 },
      ciel: 0xc0a8d8, solRenvoi: 0x5e7058, couleurSoleil: 0xffc48c, forceSoleil: 3.8, exposition: 0.97, teinte: [1.05, 1.0, 0.94],
    },
    horizon: { dessin: 'marais', sombre: [0.42, 0.42, 0.56], clair: 0xffb9a0 },
    sol: {
      herbe: [0x2f5a55, 0x44695c], herbeClaire: [0x4c7a64, 0x6d8d66], reflet: [1.22, 1.10, 0.90],
      humus: [0x2e2f3a, 0x443f4a], feuille: [0x55434f, 0x86625c], chemin: [0x343c40, 0x5d6563], vase: 0x292c36,
    },
    couleurs: {
      ecorce: 0x504a55, ecorceSombre: 0x2a2734, ecorceClaire: 0x827a80, ecorceSapin: 0x484552,
      mousse: 0x6f8f5c, mousseSombre: 0x3c5a4c,
      chene: [0x243f42, 0x47695a, 0x8d9f6a],  // saule
      sapin: [0x213a44, 0x3a5f5c, 0x708f70],  // cyprès des eaux
      bouleau: [0x3f4a4a, 0x66756a, 0x98a184], // lichens de l'arbre mort
      tronc: 0xa79d9b, troncOmbre: 0x6c6470,
      pierre: 0x6d7381, pierreSombre: 0x3a3d50, pierreClaire: 0x9a9ca2,
      bois: 0xb99a7c, boisCerne: 0x7c5f50,
      fougere: [0x1f474a, 0x5f8f6c], plante: [0x1f4448, 0x3f6f66, 0x6f9a80],
      buisson: [0x233f42, 0x44665a, 0x7f9563], ronce: [0x203a40, 0x3b5e58, 0x6d8866], baie: 0xc06a8a,
      planche: 0x7d6a60, plancheSombre: 0x463b40, toile: 0xcdbba4, toileOmbre: 0x8a7078, guet: 0x97394a, chaume: 0x9c8a63,
      fer: 0x4c5060, lueur: 0xffc070, feu: 0xff9246,
    },
    arbres: { saule: ['saule'], mort: ['mort', 'cypres', 'mort', 'cypres', 'mort'], bouleau: ['mort', 'saule'], chene: ['saule'], sapin: ['cypres'] },
    dehors: ['cypres', 'saule', 'cypres', 'mort'],
    neige: 0,
    rais: { c: [1.0, 0.62, 0.50], force: 0.55 },
    poussieres: { c: [0.80, 0.66, 0.92], vive: [0.78, 1.0, 0.42], sorte: 'lucioles', nombre: 1.2 },
    volants: ['feuilles'], feuilles: [0xb98a78, 0x8d7f6a, 0xa5767c],
    nappes: { c: 0xb3a6c8, force: 0.34 },
    eau: { fond: 0x231f3a, bord: 0x3a3b45, reflet: 1, ecume: 0xb7a9cf },
  },

  // ───────── Cols de Givrelune : neige, soleil froid, ombres bleues ─────────
  cols: {
    id: 'cols',
    soleil: [0.70, 0.62, 0.46],
    lumiere: {
      brume: 0xa9c8e4, vue: 1.25,
      versSoleil: { c: 0xfff0d6, large: 0.55, fin: 0.5 },
      versHaut: { c: 0x5f97d6, force: 0.95, debut: 0.05, fin: 0.75 },
      versBas: [0.86, 0.92, 0.98],
      nappe: { force: 0.3, chute: 0.5, debut: 12, fin: 46 },
      ciel: 0x8fbdf4, solRenvoi: 0x8fa9cf, douce: 2.0,
      couleurSoleil: 0xffe6c4, forceSoleil: 3.1,
      exposition: 0.78, teinte: [1, 1, 1],
    },
    allumee: {
      brume: 0xc3cfdc, vue: 1.4, versSoleil: { c: 0xffdfa6, large: 0.7, fin: 0.6 }, nappe: { force: 0.14, chute: 0.7, debut: 18, fin: 54 },
      ciel: 0xa6c6ee, solRenvoi: 0xb7aeb8, couleurSoleil: 0xffd59e, forceSoleil: 3.4, exposition: 0.80, teinte: [1.04, 1.0, 0.95],
    },
    horizon: { dessin: 'montagnes', sombre: [0.52, 0.62, 0.78], clair: 0xf4f8ff },
    sol: {
      herbe: [0xb2c9e2, 0xc6d7ea], herbeClaire: [0xd3e0ee, 0xe6edf5], reflet: [1.04, 1.03, 1.0],
      humus: [0x59606c, 0x7c8590], feuille: [0x6f5c4c, 0x9a8468], chemin: [0x8f9cb2, 0xb3bccb], vase: 0x7f96b0,
    },
    couleurs: {
      ecorce: 0x5f5150, ecorceSombre: 0x37323c, ecorceClaire: 0x8c7d78, ecorceSapin: 0x54474a,
      mousse: 0xdfe9f4, mousseSombre: 0xa9c0dc,                           // ici, la « mousse » est de la neige
      chene: [0x1c3f52, 0x2f6066, 0x5c8a84],
      sapin: [0x1a3a50, 0x2a5a64, 0x568684],
      bouleau: [0x8fabcd, 0xc3d6ea, 0xf3f8fd],                             // feuillage pris dans le givre
      tronc: 0xd8d6d8, troncOmbre: 0x8a90a0,
      pierre: 0x74809a, pierreSombre: 0x3f4964, pierreClaire: 0x9aa6ba,
      bois: 0xcfae88, boisCerne: 0x94694c,
      buisson: [0x2c4a58, 0x7f9fae, 0xf2f7fc], ronce: [0x2a4a5c, 0x4d7280, 0xb9cfe0], baie: 0xd1503c,
      planche: 0x8d6d56, plancheSombre: 0x523f3b, toile: 0xd9cbb4, toileOmbre: 0x9c8078, guet: 0xa63a34, chaume: 0xb6946a,
      fer: 0x566074, lueur: 0xffc46a, feu: 0xff9a3c,
    },
    arbres: { sapin: ['sapin_neige', 'sapin_large', 'sapin_neige'], mort: ['givre', 'mort'], chene: ['sapin_large'], bouleau: ['givre'] },
    dehors: ['sapin_neige', 'sapin_large', 'sapin_neige'],
    neige: 1,                                 // neige posée sur tout ce qui regarde le ciel
    rais: { c: [1.0, 0.95, 0.85], force: 0.4 },
    poussieres: { c: [1.0, 1.0, 1.0], vive: [0.85, 0.95, 1.0], sorte: 'neige', nombre: 3 },
    volants: [], feuilles: [0xffffff, 0xffffff, 0xffffff],
    nappes: { c: 0xffffff, force: 0.2 },
    eau: { fond: 0x5f9cc4, bord: 0xcfe6f4, reflet: 0.55, ecume: 0xffffff, glace: 1 },
  },
};
