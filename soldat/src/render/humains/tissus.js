// Les étoffes longues (jupe des robes, capes, tabard) ne traversent jamais les jambes : la carte graphique les pousse dehors, sommet par sommet.
//
// Chaque jambe est vue comme six boules posées sur ses os (cuisse, genou, mollet, talon, pied). Un point de tissu regarde dans SA direction (la jupe : vers le dehors,
// la cape : vers l'arrière) ; si une boule passe devant lui, il est porté juste derrière elle. Le tissu fait une tente douce autour de la jambe,
// pend droit sous le genou ou sous le talon, et remonte de ce qu'il a dû s'allonger. Rien n'est calculé par le processeur, et tous les gestes en profitent.
import * as THREE from 'three';

export const TISSU = { jupe: 1, cape: 2, tabard: 3 };
const OS = ['pelvis', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
/** Les boules d'une jambe : [os, de l'os, vers l'os, à quelle part du chemin, rayon mini, l'épaisseur se mesure-t-elle ?]. */
const BOULES = [['thigh', 'thigh', 'calf', 0.6, 0.075, 1], ['thigh', 'thigh', 'calf', 1, 0.07, 1], ['calf', 'calf', 'foot', 0.34, 0.06, 1], ['calf', 'calf', 'foot', 0.7, 0.055, 1], ['foot', 'foot', 'foot', 0, 0.062, 0], ['foot', 'foot', 'ball', 1, 0.05, 0]];
export const NB = BOULES.length * 2;
/** Sous une cape, l'arrière de la jupe compte aussi : [au-dessous du haut, part de la cuisse, rayon]. */
const ARRIERE = [[0.46, 0.85, 0.12], [0.8, 0.45, 0.13]], NT = NB + ARRIERE.length * 2;

/** Les nombres que la carte graphique lit. elan : retard du bas de la jupe (x, z dans le monde, en mètres) et sa torsion (radians). */
export const reglages = () => ({ uBoules: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, uOsTissu: { value: new Float32Array(OS.length) }, uElan: { value: new THREE.Vector4() }, uJupe: { value: new THREE.Vector4(1, 0.85, -0.035, 0) } });

/** Après habillage : place les boules sur ce corps, à l'épaisseur de ce qu'il porte vraiment aux jambes. G : la géométrie ; portes : les rangées de la palette qui habillent les jambes. */
export function mesureJambes(u, G, repos, noms, portes, robe) {
  const P = G.attributes.position.array, I = G.attributes.skinIndex.array, R = G.attributes.aRangee.array, B = u.uBoules.value, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), tranche = new Float32Array(NB);
  OS.forEach((n, i) => { u.uOsTissu.value[i] = noms.indexOf(n); });
  const axes = []; for (let k = 0; k < NB; k++) { const [, de, vers, t, r] = BOULES[k % 6], s = k < 6 ? 'l' : 'r'; a.copy(repos[`${de}_${s}`].p); b.copy(repos[`${vers}_${s}`].p); c.copy(a).lerp(b, t); if (k % 6 === 4) { c.y = 0.065; c.z -= 0.012; } else if (k % 6 === 5) c.y = 0.05; B[k].set(c.x, c.y, c.z, r); axes.push([a.clone(), b.clone()]); }
  // l'épaisseur : le point le plus loin de l'os, autour de la hauteur de chaque boule
  for (let i = 0; i < P.length / 3; i++) {
    if (!portes.includes(R[i * 4])) continue; const n = noms[I[i * 4]], m = /^(thigh|calf|foot|ball)_([lr])$/.exec(n); if (!m) continue;
    const o = m[2] === 'l' ? 0 : 6, y = P[i * 3 + 1];
    if (m[1] === 'foot' || m[1] === 'ball') { const e = B[o + 4], f = B[o + 5], d = (q) => Math.hypot(P[i * 3] - q.x, y - q.y, P[i * 3 + 2] - q.z), x = d(e), z = d(f); if (x < z) tranche[o + 4] = Math.max(tranche[o + 4], x); else tranche[o + 5] = Math.max(tranche[o + 5], z); continue; }
    for (let k = o; k < o + 4; k++) { if (Math.abs(y - B[k].y) > 0.075) continue; const [d, f] = axes[k], t = (y - d.y) / (f.y - d.y), x = P[i * 3] - d.x - (f.x - d.x) * t, z = P[i * 3 + 2] - d.z - (f.z - d.z) * t; tranche[k] = Math.max(tranche[k], Math.hypot(x, z)); }
  }
  for (let k = 0; k < NB; k++) B[k].w = Math.min(0.15, Math.max(B[k].w, tranche[k])) + 0.016;
  // le haut de la jupe, sa longueur, son axe
  u.uJupe.value.set(repos.thigh_l.p.y + 0.045, repos.thigh_l.p.y - 0.085, -0.035, robe ? 1 : 0);
}

/** À mettre dans le nuanceur de sommets (il faut l'attribut aRangee, dont le troisième nombre est un TISSU). */
export const TISSU_GLSL = `
  #ifdef USE_SKINNING
  uniform vec4 uBoules[${NB}], uElan, uJupe; uniform float uOsTissu[7];
  /** De combien un point p est poussé dans la direction D ; S : de côté, U : vers le haut. */
  float pousse(vec3 p, vec3 D, vec3 S, vec3 U, vec4 B[${NT}], float plus, float large) {
    float e = 0.0;
    for (int i = 0; i < ${NT}; i++) {
      vec3 q = B[i].xyz - p; float R = B[i].w + plus, s = abs(dot(q, S)), h = dot(q, U), a = dot(q, D) + R;
      e = max(e, a * (1.0 - smoothstep(0.78 * R, 0.78 * R + large, s)) * smoothstep(-R - 0.4, -0.95 * R, h));
    }
    return min(e, 0.62);
  }
  #endif`;
/** Après skinning_vertex. normale : penche aussi vNormal, pour que la lumière dessine le genou sous l'étoffe. */
export const pousseTissu = (normale) => `
  #ifdef USE_SKINNING
  if (aRangee.z > 0.5) {
    mat4 os = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW, bas = getBoneMatrix(uOsTissu[0]);
    vec3 p = (os * bindMatrix * vec4(position, 1.0)).xyz, p0 = p, D, U; float ech = length(os[0].xyz), prof = uJupe.x - position.y, plus = 0.0, large = 0.13;
    if (aRangee.z < 1.5) {                                // la jupe : vers le dehors ; son bas traîne et tourne en retard
      float k = clamp(prof / uJupe.y, 0.0, 1.0); k *= k;
      vec3 r = vec3(position.x, 0.0, position.z - uJupe.z); float t = uElan.w * k, c = cos(t), s = sin(t);
      p += mat3(bas) * (vec3(r.x * c + r.z * s, 0.0, r.z * c - r.x * s) - r); p.xz += uElan.xy * k * ech;
      D = normalize(mat3(bas) * r); U = normalize(bas[1].xyz);
    } else if (aRangee.z < 2.5) { D = -normalize(bas[2].xyz); U = normalize(bas[1].xyz); plus = 0.022 + 0.02 * uJupe.w; large = 0.16; }
    else { D = normalize(bas[2].xyz) * sign(position.z + 0.02); U = normalize(bas[1].xyz); }
    vec3 S = normalize(cross(U, D)); U = cross(D, S); vec4 B[${NT}]; bool dessus = aRangee.z > 1.5 && aRangee.z < 2.5 && uJupe.w > 0.5;
    for (int j = 0; j < 2; j++) {
      mat4 a = getBoneMatrix(uOsTissu[1 + j * 3]), b = getBoneMatrix(uOsTissu[2 + j * 3]), d = getBoneMatrix(uOsTissu[3 + j * 3]); int o = j * 6;
      B[o] = vec4((a * vec4(uBoules[o].xyz, 1.0)).xyz, uBoules[o].w * ech); B[o + 1] = vec4((a * vec4(uBoules[o + 1].xyz, 1.0)).xyz, uBoules[o + 1].w * ech);
      B[o + 2] = vec4((b * vec4(uBoules[o + 2].xyz, 1.0)).xyz, uBoules[o + 2].w * ech); B[o + 3] = vec4((b * vec4(uBoules[o + 3].xyz, 1.0)).xyz, uBoules[o + 3].w * ech);
      B[o + 4] = vec4((d * vec4(uBoules[o + 4].xyz, 1.0)).xyz, uBoules[o + 4].w * ech); B[o + 5] = vec4((d * vec4(uBoules[o + 5].xyz, 1.0)).xyz, uBoules[o + 5].w * ech);
${ARRIERE.map(([d, k, r], n) => `      B[${NB + n * 2} + j] = vec4(0.0, 0.0, 0.0, -9.0); if (dessus) { vec4 q = vec4(uBoules[o + 1].x, uJupe.x - ${d.toFixed(2)}, uJupe.z - (${(0.125 + 0.21 * (d - 0.1) - r).toFixed(3)}), 1.0); B[${NB + n * 2} + j] = vec4(mix((bas * q).xyz, (a * q).xyz, ${k.toFixed(2)}), ${r.toFixed(2)} * ech); }`).join('\n')}
    }
    float actif = aRangee.z > 1.5 && aRangee.z < 2.5 ? smoothstep(-0.12, 0.05, prof) : smoothstep(0.0, 0.1, prof), e = pousse(p, D, S, U, B, plus * ech, large * ech) * actif;
    float monte = min(0.16 * ech, 0.42 * e * e / max(0.25 * ech, prof * ech));                    // ce que l'étoffe prend en largeur, elle le perd en longueur
    if (aRangee.z < 1.5) { monte = min(monte, 0.95 * ech * max(0.0, prof) - dot(p - (bas * bindMatrix * vec4(position, 1.0)).xyz, U));   // jamais plus haut que la taille, même sur une cuisse levée
      if (normal.x * position.x + normal.z * (position.z - uJupe.z) < 0.0) { monte -= 0.013 * ech * smoothstep(0.0, 0.1, e); e = max(0.0, e - 0.013 * ech); } }   // la doublure reste dedans
    ${normale ? `if (e > 0.001) {
      float g = 0.03 * ech, ds = (pousse(p + S * g, D, S, U, B, plus * ech, large * ech) - pousse(p - S * g, D, S, U, B, plus * ech, large * ech)) * actif / (2.0 * g), du = (pousse(p + U * g, D, S, U, B, plus * ech, large * ech) - pousse(p - U * g, D, S, U, B, plus * ech, large * ech)) * actif / (2.0 * g);
      vec3 n = normalize(mat3(os) * normal), v = n - (S * clamp(ds, -0.85, 0.85) + U * clamp(du, -0.85, 0.85)) * dot(n, D);
      vNormal = normalize((viewMatrix * vec4(v, 0.0)).xyz);
    }` : ''}
    p += D * e + U * monte;
    transformed += (bindMatrixInverse * vec4(p - p0, 0.0)).xyz;
  }
  #endif`;
