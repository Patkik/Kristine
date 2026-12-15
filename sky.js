export function nightSky(canvas) {
 const c = canvas.getContext('2d');
 let w = 0, h = 0;
 const glows = ['255,203,111', '167,220,255'].map(color => {
  const node = document.createElement('canvas'); node.width = node.height = 80;
  const g = node.getContext('2d'), a = g.createRadialGradient(40, 40, 0, 40, 40, 40);
  for (const [n, v] of [[0, 1], [.07, .93], [.12, .36], [.3, .14], [1, 0]]) a.addColorStop(n, 'rgba(' + color + ',' + v + ')');
  g.fillStyle = a; g.fillRect(0, 0, 80, 80); return node;
 });
 let seed = 4381;
 const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
 const dust = Array.from({length: 160}, () => [rnd(), rnd(), rnd(), rnd() * 6.28]);
 const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

 function glint(x, y, r, alpha) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = '#fff5cf';
  c.beginPath();
  c.moveTo(x - r, y); c.lineTo(x - r * .18, y - r * .18); c.lineTo(x, y - r * 1.5); c.lineTo(x + r * .18, y - r * .18);
  c.lineTo(x + r, y); c.lineTo(x + r * .18, y + r * .18); c.lineTo(x, y + r * 1.5); c.lineTo(x - r * .18, y + r * .18);
  c.closePath(); c.fill();
  c.restore();
 }

 return ({time: t, travel, panX, panY, film, age, step}) => {
  if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
   w = canvas.clientWidth; h = canvas.clientHeight;
   const ratio = Math.min(devicePixelRatio, 1.6);
   canvas.width = w * ratio; canvas.height = h * ratio; c.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  c.clearRect(0, 0, w, h);
  const u = Math.min(w, h), phone = w / h < 1.02;
  const heart = smooth((travel - 1.13) * 1.32) * (1 - smooth((travel - 2) * 1.45));
  const burst = smooth((film - 7.3) / 2) * (1 - smooth((film - 9.5) / 2.5));
  c.globalCompositeOperation = 'lighter';
  dust.forEach(([x, y, z, a], i) => {
   let X = x * w + Math.sin(t * .35 + a) * 19 - panX * z * 34, Y = ((y - t * .011 * z + 100) % 1) * h - panY * z * 24;
   let size = (4 + z * z * 26) * (.72 + .25 * Math.sin(t * 1.21 + a));
   let alpha = (.32 + .58 * z) * (.7 + .28 * Math.sin(t * .84 + a));
   if (i < 78 && heart > 0) {
    const b = i * 6.283 / 78, scale = u * (phone ? .006 : .0047) * (1 + .04 * Math.sin(t * 2.7));
    X += heart * (w * .5 + 16 * scale * Math.sin(b) ** 3 - X);
    Y += heart * (h * (phone ? .236 : .21) - scale * (13 * Math.cos(b) - 5 * Math.cos(2 * b) - 2 * Math.cos(3 * b) - Math.cos(4 * b)) - Y);
    size += heart * 7; alpha += heart * .28;
   } else if (burst && i < 92) {
    const r = (1.25 - burst * .75 + z * .67) * u * .54;
    X += burst * (w * (phone ? .5 : .717) + r * Math.sin(a) - X);
    Y += burst * (h * .5 + r * Math.cos(a) - Y); size *= 1 + burst;
   }
   c.globalAlpha = Math.min(1, alpha);
   c.drawImage(glows[i % 4 === 0 && i > 78 ? 1 : 0], X - size / 2, Y - size / 2, size, size);
   if (i % 14 === 0 && z > 0.68) glint(X, Y, 2.2 + 2.5 * Math.max(0, Math.sin(t * 1.8 + a)), alpha * 0.65);
  });
  if (step === 1) {
   const s = (age - .12) / 2.3;
   if (s > 0 && s < 1) {
    const x = w * (1.17 - s * 1.42), y = h * (.03 + .33 * s);
    const dx = w * .21, dy = -h * .049;
    const stroke = c.createLinearGradient(x, y, x + dx, y + dy); stroke.addColorStop(0, '#fff2bc'); stroke.addColorStop(1, '#fff2bc00');
    c.globalAlpha = Math.sin(s * Math.PI); c.strokeStyle = stroke; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke(); c.drawImage(glows[0], x - 28, y - 28, 56, 56);
   }
  }
  c.globalCompositeOperation = 'source-over';
  // Close petals catch the moonlight as they drift past the foreground.
  for (let i = 0; i < 12; i++) {
   const [x, y, z, a] = dust[i + 4], q = ((y + t * (.017 + z * .02)) % 1);
   const X = (i % 2 ? .91 : .09) * w + u * .16 * Math.sin(q * 6.28 + a) - panX * 48 * z;
   c.save(); c.translate(X, h * (q * 1.22 - .11) - panY * 38 * z); c.rotate(a + t * .57);
   const s = (.35 + z * .82) * u / 770; c.scale(s, s * (.58 + .42 * Math.sin(t * 1.32 + a)));
   c.globalAlpha = .18 + .43 * x; const g = c.createLinearGradient(-10, -4, 14, 5);
   g.addColorStop(0, '#b5efff'); g.addColorStop(.52, '#468ef7'); g.addColorStop(1, '#0f397e');
   c.fillStyle = g; c.beginPath(); c.moveTo(-15, -6); c.bezierCurveTo(4, -7, 7, -1, 14, 8); c.quadraticCurveTo(-7, 10, -15, -6); c.fill(); c.restore();
  }
  c.globalAlpha = 1;
 };
}
