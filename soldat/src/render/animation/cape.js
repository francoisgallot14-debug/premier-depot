// La cape : trois colonnes de points qui tombent, traînent dans l'air et butent sur le corps. Elles font tourner les 12 os cape{i}{j}.
import * as THREE from 'three';
import { norme } from './posture.js';

const C = 3, R = 5, n = C * R, DT = 1 / 75, SUIT = 0.55, VITE = 4.5, id = (i, j) => (j * C + i) * 3;
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
/** Le corps vu par la cape : [os, x, y, z (depuis l'os, axes du personnage), rayon]. */
const BOULES = [['spine_03', 0, 0.02, 0.03, 0.2], ['spine_01', 0, 0.02, 0.03, 0.185], ['pelvis', 0, 0, 0.04, 0.225], ['pelvis', 0, -0.13, 0.03, 0.225], ['clavicle', 0.13, 0, -0.06, 0.1], ['thigh', 0, -0.2, 0.02, 0.115], ['thigh', 0, -0.4, 0.01, 0.1], ['calf', 0, -0.15, -0.01, 0.1], ['calf', 0, -0.36, -0.04, 0.095], ['foot', 0, -0.035, -0.05, 0.095], ['upperarm', 0.13, 0, 0, 0.075]];

/** Sous une robe : l'ampleur de la jupe, en plus. */
const JUPE = [['pelvis', 0, -0.36, -0.02, 0.24], ['pelvis', 0, -0.62, -0.03, 0.285]];

export function createCape(corps, pantin) {
  const { os, repos, group } = corps, pos = new Float64Array(n * 3), old = new Float64Array(n * 3), rest = new Float64Array(n * 3), from = new Float64Array(C * 3), to = new Float64Array(C * 3);
  const v = V(), w = V(), t1 = V(), t2 = V(), nn = V(), M = new THREE.Matrix4(), q = Qn(), gq = Qn(), par = Qn(), liens = [], bones = [], restQ = [];
  const toutes = [...BOULES, ...JUPE].flatMap(([b, x, y, z, r]) => (os[b] ? [[b, x, y, z, r]] : [[`${b}_l`, x, y, z, r], [`${b}_r`, -x, y, z, r]])).map(([b, x, y, z, r]) => ({ t: pantin.T[b], local: new THREE.Vector3(x, y, z), r, p: V() })), nues = toutes.slice(0, -JUPE.length); let boules = nues;
  const get = (arr, k, out) => out.set(arr[k], arr[k + 1], arr[k + 2]);
  for (let j = 1; j < R; j++) for (let i = 0; i < C; i++) { bones.push(os[`cape${i}${j}`]); restQ.push(Qn()); }
  /** Repère du morceau de cape qui part du point (i, j − 1) vers (i, j). */
  function repere(arr, i, j, out) {
    get(arr, id(Math.max(0, i - 1), j), t1).sub(get(arr, id(Math.min(C - 1, i + 1), j), v)); get(arr, id(i, j - 1), t2).sub(get(arr, id(i, j), v)).normalize();
    nn.crossVectors(t1, t2).normalize(); t1.crossVectors(t2, nn);
    return out.setFromRotationMatrix(M.makeBasis(t1, t2, nn));
  }
  // le bas d'une robe est en retard sur le corps : il traîne en courant, continue sur sa lancée à l'arrêt, tourne après les hanches
  const elan = corps.materiaux.tissu.uElan.value, elanV = new Float64Array(3); let cap = 0;
  function traine(dt, vx, vz) {
    const yaw = group.rotation.y, w = dt > 1e-5 ? Math.atan2(Math.sin(yaw - cap), Math.cos(yaw - cap)) / dt : 0, v = Math.max(1, norme(vx, vz) / 6); cap = yaw; if (!corps.robe) return;
    if (!api.prete) { elan.set(0, 0, 0, 0); elanV.fill(0); }
    const bx = -vx / v * 0.026, bz = -vz / v * 0.026, bt = Math.max(-0.42, Math.min(0.42, -w * 0.085)), n = Math.min(8, Math.ceil(dt * 90)), h = Math.min(dt, 0.08) / (n || 1);
    for (let i = 0; i < n; i++) { elanV[0] += ((bx - elan.x) * 70 - elanV[0] * 7) * h; elanV[1] += ((bz - elan.y) * 70 - elanV[1] * 7) * h; elanV[2] += ((bt - elan.w) * 70 - elanV[2] * 7) * h; elan.x += elanV[0] * h; elan.y += elanV[1] * h; elan.w += elanV[2] * h; }
  }
  let hPrev = DT, temps = 0, ondeT = 0, ventX = 0, ventZ = 0, px = 0, pz = 0, echelle = 1;
  const api = {
    prete: false, porte: false,
    /** Après habille() : la cape au repos de ce corps, et y en a-t-il une ? */
    mesure(porte) {
      api.porte = porte; api.prete = false; boules = corps.robe ? toutes : nues; liens.length = 0;
      for (let i = 0; i < C; i++) { for (let j = 0; j < R - 1; j++) repos[`cape${i}${j + 1}`].p.toArray(rest, id(i, j)); get(rest, id(i, R - 2), v).sub(get(rest, id(i, R - 3), w)).multiplyScalar(0.7).add(get(rest, id(i, R - 2), w)).toArray(rest, id(i, R - 1)); }
      for (let j = 1, k = 0; j < R; j++) for (let i = 0; i < C; i++, k++) repere(rest, i, j, restQ[k]).invert();
      const lie = (a, b, k) => liens.push(a, b, get(rest, a, v).distanceTo(get(rest, b, w)), k);
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { if (j) lie(id(i, j - 1), id(i, j), 1); if (i && j) { lie(id(i - 1, j), id(i, j), 1); lie(id(i - 1, j - 1), id(i, j), 0.5); lie(id(i, j - 1), id(i - 1, j), 0.5); } if (j > 1) lie(id(i, j - 2), id(i, j), -0.5); if (i === 2 && j) lie(id(0, j), id(2, j), -0.8); }
      if (!porte) for (const b of bones) { b.quaternion.copy(repos[b.name].lq); b.matrix.compose(b.position, b.quaternion, b.scale); }
    },
    /** (vx, vz) : sa vitesse dans le monde ; sol : hauteur du sol sous lui. */
    update(dt, sol, vx, vz) {
      const dos = pantin.T.spine_03; echelle = group.scale.x; gq.setFromEuler(group.rotation); traine(dt, vx, vz); if (!api.porte) api.prete = true;
      if (!api.porte) { ecrit(dos); return; }
      temps += dt;
      const monde = (t, l, out) => out.copy(l).applyQuaternion(t.D).add(t.p).multiplyScalar(echelle).applyQuaternion(gq).add(group.position);
      const ancre = (k, out) => monde(dos, get(rest, k, v).sub(repos.spine_03.p), out);
      for (let i = 0; i < C; i++) ancre(id(i, 0), w).toArray(to, i * 3);
      for (const b of boules) monde(b.t, b.local, b.p);
      if (!api.prete) { for (let k = 0; k < n; k++) ancre(k * 3, w).toArray(pos, k * 3); old.set(pos); from.set(to); api.prete = true; ventX = ventZ = 0; px = group.position.x; pz = group.position.z; }
      if (dt > 1e-5) {
        // la cape voyage avec lui ; sa vitesse devient un vent contraire, plafonné : jamais de tissu étiré
        const mx = group.position.x - px, mz = group.position.z - pz, vit = norme(vx, vz), f = vit > 9 ? 9 / vit : 1, k = 1 - Math.exp(-dt * 12);
        px += mx; pz += mz;
        for (let p = 0; p < n * 3; p += 3) { pos[p] += mx; old[p] += mx; pos[p + 2] += mz; old[p + 2] += mz; }
        for (let p = 0; p < C * 3; p += 3) { from[p] += mx; from[p + 2] += mz; }
        // elle accompagne à moitié les gestes du buste : sans cela, chaque coup la ferait claquer
        for (let c = 0; c < 3; c++) { let d = 0; for (let i = 0; i < C; i++) d += to[i * 3 + c] - from[i * 3 + c]; d *= SUIT / C; for (let p = C * 3 + c; p < n * 3; p += 3) { pos[p] += d; old[p] += d; } }
        // en reculant, le vent plaquerait le tissu contre les talons : on le retient
        w.set(0, 0, 1).applyQuaternion(gq); const pousse = Math.max(0, -(vx * w.x + vz * w.z)) * f * 0.7;
        ventX += (-vx * f - w.x * pousse - ventX) * k; ventZ += (-vz * f - w.z * pousse - ventZ) * k;
        const pas = Math.min(6, Math.ceil(dt / DT - 1e-3)), h = Math.min(dt, 0.1) / pas;
        for (let s = 1; s <= pas; s++) { avance(s / pas, sol, h, dos); hPrev = h; }
        from.set(to);
      }
      ecrit(dos);
    },
  };

  const E = V(), haut = V(), avant = V();
  function avance(k, sol, h, dos) {
    for (let i = 0; i < C * 3; i++) { pos[i] = from[i] + (to[i] - from[i]) * k; old[i] = pos[i]; }
    const force = norme(ventX, ventZ), air = 3.2; ondeT += h * (6.5 + force * 0.8);
    haut.set(0, 1, 0).applyQuaternion(dos.D).applyQuaternion(gq); avant.set(0, 0, 1).applyQuaternion(dos.D).applyQuaternion(gq); E.copy(dos.p).multiplyScalar(echelle).applyQuaternion(gq).add(group.position);
    const brise = Math.sin(temps * 1.7) * 0.3 + 0.2;
    for (let j = 1; j < R; j++) for (let i = 0; i < C; i++) {
      const p = id(i, j); let sx = (pos[p] - old[p]) / hPrev, sy = (pos[p + 1] - old[p + 1]) / hPrev, sz = (pos[p + 2] - old[p + 2]) / hPrev; const v = norme(sx, sy, sz); if (v > VITE) { const k = VITE / v; sx *= k; sy *= k; sz *= k; }
      const onde = force * Math.sin(ondeT - j * 1.35 + i * 1.1) * (j / R);
      old[p] = pos[p]; old[p + 1] = pos[p + 1]; old[p + 2] = pos[p + 2];
      pos[p] += (sx + (ventX + brise - sx) * air * h) * h;
      pos[p + 1] += (sy + (-9.8 + force * 0.55 - sy * air + onde * 1.9) * h) * h;
      pos[p + 2] += (sz + (ventZ + brise * 0.6 - sz) * air * h) * h;
    }
    for (let it = 0; it < 4; it++) {
      for (let l = 0; l < liens.length; l += 4) {
        const a = liens[l], b = liens[l + 1], len = liens[l + 2] * echelle, dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, wa = a < C * 3 ? 0 : 1, r = liens[l + 3];
        if (r < 0 && d > len * 0.94) continue;                                   // force négative : un lien qui empêche seulement de se replier
        const f = ((d - (r < 0 ? len * 0.94 : len)) / d) * Math.abs(r) / (wa + 1);
        if (wa) { pos[a] += dx * f; pos[a + 1] += dy * f; pos[a + 2] += dz * f; }
        pos[b] -= dx * f; pos[b + 1] -= dy * f; pos[b + 2] -= dz * f;
      }
      for (let p = C * 3; p < n * 3; p += 3) {
        for (let l = 0; l < boules.length; l++) { const o = boules[l], r = o.r * echelle, dx = pos[p] - o.p.x, dy = pos[p + 1] - o.p.y, dz = pos[p + 2] - o.p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r && d2 > 1e-8) { const f = r / Math.sqrt(d2); pos[p] = o.p.x + dx * f; pos[p + 1] = o.p.y + dy * f; pos[p + 2] = o.p.z + dz * f; } }
        if (pos[p + 1] < sol + 0.03) { pos[p + 1] = sol + 0.03; old[p] += (pos[p] - old[p]) * 0.6; old[p + 2] += (pos[p + 2] - old[p + 2]) * 0.6; }
        // elle reste derrière lui et sous ses épaules : jamais retournée par-dessus la tête
        const x = pos[p] - E.x, y = pos[p + 1] - E.y, z = pos[p + 2] - E.z, monte = x * haut.x + y * haut.y + z * haut.z - (0.02 - 0.05 * Math.floor(p / (C * 3))) * echelle, devant = x * avant.x + y * avant.y + z * avant.z + 0.1 * echelle;
        if (monte > 0) { pos[p] -= haut.x * monte; pos[p + 1] -= haut.y * monte; pos[p + 2] -= haut.z * monte; }
        if (devant > 0) { pos[p] -= avant.x * devant; pos[p + 1] -= avant.y * devant; pos[p + 2] -= avant.z * devant; }
      }
    }
  }
  /** Points du monde → rotations des os, de haut en bas. */
  function ecrit(dos) {
    const inv = q1.copy(gq).invert();
    for (let j = 1, k = 0; j < R; j++) for (let i = 0; i < C; i++, k++) {
      const b = bones[k];
      if (api.porte) { repere(pos, i, j, q).multiply(restQ[k]).premultiply(inv); if (j === 1) par.copy(dos.D).multiply(repos.spine_03.q); else par.copy(tours[k - C]); tours[k].copy(q); b.quaternion.copy(par.invert()).multiply(q); b.matrix.compose(b.position, b.quaternion, b.scale); }
      b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    }
  }
  const q1 = Qn(), tours = bones.map(() => Qn());
  return api;
}
