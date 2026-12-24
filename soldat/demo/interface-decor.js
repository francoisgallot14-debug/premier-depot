// Faux décor peint en 2D (forêt, soldat, loups) pour juger l'interface sans la 3D.
export function peint(canvas, { loup = null, soldat = true } = {}) {
  const W = canvas.clientWidth, H = canvas.clientHeight, dpr = devicePixelRatio || 1;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const ho = H * 0.36;
  const degr = (y0, y1, ...c) => { const d = g.createLinearGradient(0, y0, 0, y1); c.forEach((x, i) => d.addColorStop(i / (c.length - 1), x)); return d; };
  g.fillStyle = degr(0, H, '#6fae9a', '#a9cf9f', '#7fae58', '#4f8040', '#3a6636'); g.fillRect(0, 0, W, H);
  let r = 7; const al = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let couche = 0; couche < 4; couche++) {
    const n = Math.round(W / (26 + couche * 22)) + 2;
    for (let i = 0; i < n; i++) {
      const x = al() * W, l = (5 + couche * 7) * (0.7 + al() * 0.6), pied = ho + couche * couche * H * 0.03 + al() * 10;
      if (couche === 3 && Math.abs(x - W / 2) < W * 0.3) continue;
      g.fillStyle = ['#7fb3a0', '#5b9284', '#43705c', '#4d3a2b'][couche]; g.fillRect(x, 0, l, pied);
      g.fillStyle = ['#8cc0a4', '#5f9f80', '#3f7f5c', '#2f6a49'][couche];
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + (al() - 0.5) * l * 7, al() * ho * 0.55, l * (1.6 + al() * 1.6), 0, 7); g.fill(); }
    }
  }
  g.fillStyle = 'rgba(214,196,130,.45)'; g.beginPath(); g.moveTo(W * 0.4, H); g.quadraticCurveTo(W * 0.62, H * 0.6, W * 0.5, ho + 6); g.lineTo(W * 0.53, ho + 6); g.quadraticCurveTo(W * 0.72, H * 0.6, W * 0.68, H); g.fill();
  for (let i = 0; i < 90; i++) { const y = ho + 20 + al() * (H - ho), s = 3 + (y - ho) / H * 16; g.fillStyle = al() > 0.5 ? '#6d9d4a' : '#4a7a3c'; g.beginPath(); g.ellipse(al() * W, y, s * 1.6, s * 0.6, 0, 0, 7); g.fill(); }
  const sol = (x, y, w) => { g.fillStyle = 'rgba(20,40,25,.35)'; g.beginPath(); g.ellipse(x, y, w, w * 0.3, 0, 0, 7); g.fill(); };
  if (loup) {
    const [x, y, h] = loup; sol(x, y, h * 0.7);
    g.fillStyle = '#5d6880'; g.beginPath(); g.ellipse(x, y - h * 0.55, h * 0.62, h * 0.26, 0, 0, 7); g.fill();
    g.fillRect(x - h * 0.42, y - h * 0.5, h * 0.12, h * 0.5); g.fillRect(x + h * 0.32, y - h * 0.5, h * 0.12, h * 0.5);
    g.beginPath(); g.arc(x - h * 0.6, y - h * 0.8, h * 0.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - h * 0.7, y - h * 0.9); g.lineTo(x - h * 0.62, y - h * 1.2); g.lineTo(x - h * 0.5, y - h * 0.92); g.fill();
  }
  if (soldat) {                                        // vu de dos, à la taille du jeu
    const paysage = W > H, t = paysage ? H * 0.42 : 210, x = W / 2, y = (paysage ? H * 0.72 : H * 0.62);
    sol(x, y, t * 0.32);
    g.fillStyle = '#4b2f20'; g.fillRect(x - t * 0.15, y - t * 0.16, t * 0.12, t * 0.16); g.fillRect(x + t * 0.03, y - t * 0.16, t * 0.12, t * 0.16);
    g.fillStyle = '#a93526'; g.beginPath(); g.moveTo(x - t * 0.14, y - t * 0.62); g.lineTo(x + t * 0.14, y - t * 0.62); g.lineTo(x + t * 0.24, y - t * 0.12); g.lineTo(x - t * 0.24, y - t * 0.12); g.fill();
    g.fillStyle = '#aeb8c2'; g.beginPath(); g.arc(x, y - t * 0.78, t * 0.2, 0, 7); g.fill();
    g.fillStyle = '#c23a2c'; g.beginPath(); g.ellipse(x - t * 0.3, y - t * 0.36, t * 0.1, t * 0.18, 0, 0, 7); g.fill();
    g.fillStyle = '#dfe6ec'; g.fillRect(x + t * 0.27, y - t * 0.75, t * 0.045, t * 0.45);
  }
}
