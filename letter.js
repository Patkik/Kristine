import {Delaunay} from 'd3-delaunay';
import {createNoise2D} from 'simplex-noise';
import gsap from 'gsap';

const ease = x => Math.min(1, Math.max(0, x));
const noise2D = createNoise2D();

function curl2D(x, y, t) {
 const e = 0.08, s = 0.0045;
 const n1 = noise2D(x * s, (y + e) * s + t) - noise2D(x * s, (y - e) * s + t);
 const n2 = noise2D((x + e) * s, y * s + t) - noise2D((x - e) * s, y * s + t);
 return [n1 / (2 * e), -n2 / (2 * e)];
}

// Generate crack-free organic Voronoi shards via d3-delaunay, slightly denser toward center/signature.
function cells(w, h) {
 const seeds = [];
 const cols = w > 420 ? 6 : 5;
 const rows = Math.min(7, Math.max(4, Math.round(h / 106)));
 for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
   let sx = (i + 0.16 + 0.68 * Math.random()) * w / cols;
   let sy = (j + 0.16 + 0.68 * Math.random()) * h / rows;
   // Pull seeds gently inward toward modal center for jewel-like mosaic balance
   sx = sx * 0.88 + w * 0.06;
   sy = sy * 0.88 + h * 0.06;
   seeds.push([sx, sy]);
  }
 }
 const voronoi = Delaunay.from(seeds).voronoi([0, 0, w, h]);
 const out = [];
 for (let i = 0; i < seeds.length; i++) {
  const poly = voronoi.cellPolygon(i);
  if (!poly || poly.length < 4) continue;
  const pts = poly.slice(0, -1);
  let cx = 0, cy = 0;
  for (const [px, py] of pts) { cx += px; cy += py; }
  cx /= pts.length; cy /= pts.length;
  out.push({x: cx, y: cy, pts});
 }
 return out;
}

function drawStar(ctx, x, y, r, color, alpha) {
 ctx.save();
 ctx.globalAlpha = alpha;
 ctx.fillStyle = color;
 ctx.shadowBlur = 10;
 ctx.shadowColor = color;
 ctx.beginPath();
 ctx.moveTo(x - r, y);
 ctx.lineTo(x - r * 0.22, y - r * 0.22);
 ctx.lineTo(x, y - r * 1.75);
 ctx.lineTo(x + r * 0.22, y - r * 0.22);
 ctx.lineTo(x + r, y);
 ctx.lineTo(x + r * 0.22, y + r * 0.22);
 ctx.lineTo(x, y + r * 1.75);
 ctx.lineTo(x - r * 0.22, y + r * 0.22);
 ctx.closePath();
 ctx.fill();
 ctx.restore();
}

export function magicLetter(note, {chime, quiet, rustle, reduced}) {
 const page = note.querySelector('.paper');
 const close = note.querySelector('#close');
 const sweepEl = note.querySelector('.sealSweep');
 let flight = null, wantExit = false;

 function finish(exit) {
  flight?.remove();
  flight = null;
  note.removeAttribute('data-flight');
  if (exit) {
   note.close();
   note.classList.remove('depart');
   quiet(false);
  } else if (wantExit) {
   leave();
  } else {
   if (sweepEl && !reduced) {
    gsap.fromTo(sweepEl, {xPercent: -120, opacity: 0.9}, {xPercent: 140, opacity: 0, duration: 0.72, ease: 'power2.out'});
   }
   close.focus({preventScroll: true});
  }
 }

 function launch(exit) {
  if (reduced) { finish(exit); return; }
  const scroll = page.scrollTop;
  const rect = page.getBoundingClientRect();
  const {width: w, height: h, left, top} = rect;
  const W = innerWidth, H = innerHeight;
  const layer = document.createElement('div');
  const dust = document.createElement('canvas');
  layer.className = 'pieces';
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  note.append(layer);
  flight = layer;
  if (exit) note.classList.add('depart');
  note.dataset.flight = exit ? 'out' : 'in';

  const parts = cells(w, h), rnd = Math.random;
  const maxDist = Math.hypot(w * 0.5, h * 0.5) || 1;
  for (const tile of parts) {
   const {x, y, pts} = tile;
   const node = document.createElement('div');
   const piece = page.cloneNode(true);
   piece.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
   const ax = pts.map(p => p[0]), ay = pts.map(p => p[1]);
   const l = Math.floor(Math.min(...ax)), t = Math.floor(Math.min(...ay));
   node.className = 'piece';
   Object.assign(node.style, {
    left: left + l + 'px',
    top: top + t + 'px',
    width: Math.ceil(Math.max(...ax) - l) + 'px',
    height: Math.ceil(Math.max(...ay) - t) + 'px',
    clipPath: 'polygon(' + pts.map(([a, b]) => (a - l).toFixed(1) + 'px ' + (b - t).toFixed(1) + 'px').join(',') + ')',
    transformOrigin: (x - l) + 'px ' + (y - t) + 'px'
   });
   Object.assign(piece.style, {left: -l + 'px', top: -t + 'px', width: w + 'px', height: h + 'px'});
   node.append(piece);
   layer.append(node);
   piece.scrollTop = scroll;

   const rad = Math.hypot(x - w * 0.5, y - h * 0.5) / maxDist;
   const angle = Math.atan2(y - h * 0.5, x - w * 0.5) + 0.42 * (rnd() - 0.5);
   Object.assign(tile, {
    node,
    angle,
    rad,
    // Entrance arrives outside-in / top-to-bottom; exit cracks radially center-outward!
    delay: exit ? (0.14 + 0.19 * rad + 0.08 * rnd()) : (0.08 + 0.24 * (1 - rad) + 0.09 * rnd()),
    turn: 175 * (rnd() - 0.5),
    flipX: 115 * (rnd() - 0.5),
    flipY: 145 * (rnd() - 0.5),
    speed: 0.72 + 0.48 * rnd(),
    dots: Array.from({length: 6}, () => [rnd() - 0.5, rnd() - 0.5, rnd(), rnd()])
   });
  }
  layer.append(dust);

  const ratio = Math.min(1.5, devicePixelRatio);
  const ctx = dust.getContext('2d');
  dust.width = W * ratio;
  dust.height = H * ratio;
  ctx.scale(ratio, ratio);

  // Free ambient invocation motes swirling in curl field
  const swirlMotes = Array.from({length: 44}, (_, i) => ({
   a: i * 0.62,
   r: (0.15 + 0.85 * rnd()) * Math.min(W, H) * 0.42,
   s: 1.4 + 2.4 * rnd(),
   gold: i % 3 !== 0,
   phase: rnd() * 6.28
  }));

  const start = performance.now(), duration = exit ? 1540 : 1960;
  let bell = false, crackTone = false;
  rustle(1.2, 970, 0.14);
  chime(exit ? [81, 78, 74, 69] : [69, 74, 78, 81]);

  function step(now) {
   if (flight !== layer) return;
   const p = ease((now - start) / duration);
   if (p >= 1 || W !== innerWidth || H !== innerHeight) { finish(exit); return; }

   if (!exit && p > 0.72 && !bell) { bell = true; chime([86, 90]); }
   if (exit && p > 0.16 && !crackTone) { crackTone = true; chime([76, 83]); }

   ctx.clearRect(0, 0, W, H);
   ctx.globalCompositeOperation = 'lighter';

   // 1. Celestial invocation halo during entrance assembly / crack burst on exit
   const cx = left + w * 0.5, cy = top + h * 0.5;
   const haloAlpha = exit
    ? Math.sin(ease(p / 0.48) * Math.PI) * 0.68
    : Math.sin(ease(p / 0.68) * Math.PI) * 0.62;
   if (haloAlpha > 0.01) {
    const rRing = Math.min(w, h) * (exit ? 0.25 + 0.55 * p : 0.68 - 0.32 * p);
    ctx.save();
    ctx.globalAlpha = haloAlpha;
    ctx.strokeStyle = exit ? '#8bd0ff' : '#ffe39c';
    ctx.lineWidth = 1.6;
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#ffd573';
    ctx.beginPath();
    ctx.arc(cx, cy, rRing, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, rRing * 0.86, p * 3.1, p * 3.1 + Math.PI * 1.45);
    ctx.strokeStyle = '#9bd6ff';
    ctx.stroke();
    ctx.restore();
   }

   // 2. Ambient curl-noise stardust streams swirling around the letter
   const swirlFade = Math.sin(p * Math.PI);
   for (const m of swirlMotes) {
    const ang = m.a + (exit ? 1 : -1) * p * 3.2;
    const rad = exit ? m.r * (0.35 + p * 1.25) : m.r * (1.28 - p * 0.92);
    const sx = cx + Math.cos(ang) * rad;
    const sy = cy + Math.sin(ang) * rad - (exit ? p * H * 0.22 : 0);
    const [vx, vy] = curl2D(sx, sy, p * 1.4 + m.phase);
    drawStar(ctx, sx + vx * 24, sy + vy * 24, m.s * (0.65 + 0.45 * swirlFade), m.gold ? '#ffe8a4' : '#9ed9ff', swirlFade * 0.72);
   }

   // 3. Exit radial crack ignition BEFORE shards separate
   if (exit && p < 0.48) {
    const crackWave = ease(p / 0.28);
    const crackFade = 1 - ease((p - 0.24) / 0.24);
    for (const {pts, rad} of parts) {
     if (rad > crackWave * 1.15) continue;
     ctx.save();
     ctx.globalAlpha = crackFade * 0.85;
     ctx.strokeStyle = rad < 0.45 ? '#fff0b3' : '#8ed2ff';
     ctx.shadowBlur = 12;
     ctx.shadowColor = '#ffbe4c';
     ctx.lineWidth = 1.9;
     ctx.beginPath();
     for (const [u, v] of pts) ctx.lineTo(left + u, top + v);
     ctx.closePath();
     ctx.stroke();
     ctx.restore();
    }
   }

   // 4. Individual Voronoi shards + curl air drift + kintsugi golden lock seams
   for (const {node, x, y, pts, angle, delay, turn, flipX, flipY, speed, dots} of parts) {
    const t = ease((p - delay) / 0.56);
    const a = exit ? t : 1 - t;
    const f = a * a * (2 - a);
    const b = Math.sin(a * Math.PI);
    const s = 1 - 0.80 * f;

    const [nx, ny] = curl2D(left + x, top + y, p * 1.8 + angle);
    const swirlX = nx * 32 * b, swirlY = ny * 32 * b;
    const dx = f * Math.cos(angle) * W * 0.52 * speed + b * 68 * Math.sin(angle) + swirlX;
    const dy = f * (Math.sin(angle) * H * 0.40 * speed - (exit ? H * 0.38 : 0)) - b * 48 * Math.cos(angle) + swirlY;

    node.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,${(-185 * f).toFixed(1)}px) rotateZ(${(turn * f).toFixed(1)}deg) rotateY(${(flipY * b).toFixed(1)}deg) rotateX(${(flipX * b * 0.5).toFixed(1)}deg) scale(${s.toFixed(3)})`;
    node.style.opacity = ease((1 - a) * 3.8);
    node.style.setProperty('--shine', (0.72 * b).toFixed(3));

    const light = ease((1 - a) * 2.8) * ease(a * 12);
    if (light > 0) {
     for (const [u, v, r, m] of dots) {
      const X = left + x + dx + u * (76 + 98 * f);
      const Y = top + y + dy + v * 120 + Math.sin(p * 9 + m * 24) * 10 - (exit ? f * 36 : 0);
      const z = (0.75 + 2.1 * r) * (0.64 + 0.44 * Math.cos(p * 19 + m * 55));
      drawStar(ctx, X, Y, z, m > 0.48 ? '#ffe8a4' : '#a8deff', light);
     }
    }

    // Kintsugi gold-leaf weld flash as shard settles (entrance) or detaches (exit)
    const seamGlow = 1 - Math.abs(a - 0.05) * 10.5;
    if (seamGlow > 0) {
     ctx.save();
     ctx.globalAlpha = seamGlow * 0.92;
     ctx.shadowBlur = 12;
     ctx.shadowColor = '#ffbe4c';
     ctx.strokeStyle = '#fff5bc';
     ctx.lineWidth = 2.2;
     ctx.beginPath();
     for (const [u, v] of pts) ctx.lineTo(left + u, top + v);
     ctx.closePath();
     ctx.stroke();
     ctx.restore();
    }
   }

   ctx.globalCompositeOperation = 'source-over';
   requestAnimationFrame(step);
  }
  step(start);
 }

 function leave() {
  if (!note.open || note.dataset.flight === 'out') return;
  if (flight) { wantExit = true; return; }
  launch(true);
 }

 close.onclick = leave;
 note.oncancel = e => { e.preventDefault(); leave(); };
 note.onclick = e => { if (e.target === note) leave(); };

 return () => {
  if (note.open) return;
  wantExit = false;
  note.showModal();
  page.scrollTop = 0;
  quiet(true);
  launch(false);
 };
}
