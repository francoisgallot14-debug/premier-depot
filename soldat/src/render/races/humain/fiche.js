// Ce que l'atelier doit savoir de la race humaine pour ranger sa banque.
import * as THREE from 'three';
import { squeletteDe } from './squelette.js';

const TENUS = { arme: 'sword', bouclier: 'shield' };
export const FICHE = {
  os: () => squeletteDe('homme').os.map((o) => o.name),
  /** Finesse des positions, en mètres : plus serrée au visage. */
  pas: (id) => (/\/(tete|yeux|cils|sourcils|barbe)\//.test(id) ? 1.5e-4 : 2.5e-4),
  /** Un objet tenu est rangé une seule fois, pour tous les corps, dans le repère de son os : poignée à l'origine, lame ou face vers +z. */
  range(id, p) {
    const [genre, place, modele] = id.split('/'), os = TENUS[place]; if (!os) return [id, p];
    const inv = squeletteDe(genre).monde[os].clone().invert(), n = new THREE.Matrix3().setFromMatrix4(inv), v = new THREE.Vector3(), tourne = (A, m, dir) => { const o = new Float32Array(A.length); for (let i = 0; i < A.length; i += 3) { v.fromArray(A, i); if (dir) v.applyMatrix3(m); else v.applyMatrix4(m); v.toArray(o, i); } return o; };
    return [`${place}/${modele}`, { ...p, pos: tourne(p.pos, inv), nor: tourne(p.nor, n, true), lis: tourne(p.lis, n, true) }];
  },
};
