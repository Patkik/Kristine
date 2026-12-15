import {Delaunay} from 'd3-delaunay';
import {createNoise2D} from 'simplex-noise';
import gsap from 'gsap';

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
 const cols = w > 420 ? 5 : 4;
 const rows = Math.min(5, Math.max(3, Math.round(h / 130)));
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

// Read the visible text positions in one pass before adding any moving layers.
// Offsets are relative to the scrolling article, including its padding.
function blocksOnPage(page) {
 const scroll = page.scrollTop;
 return Array.from(page.children)
  .filter(el => !el.classList.contains('sealSweep'))
  .map(el => ({
   el, x: el.offsetLeft, y: el.offsetTop - scroll,
   width: getComputedStyle(el).width, height: el.offsetHeight
  }));
}

function makePiece({x, y, pts}, blocks) {
 const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
 const l = Math.floor(Math.min(...xs)), t = Math.floor(Math.min(...ys));
 const r = Math.ceil(Math.max(...xs)), b = Math.ceil(Math.max(...ys));
 const node = document.createElement('div');
 node.className = 'piece';
 Object.assign(node.style, {
  left: l + 'px', top: t + 'px', width: r - l + 'px', height: b - t + 'px',
  backgroundPosition: -l + 'px ' + -t + 'px',
  clipPath: 'polygon(' + pts.map(([a, b]) => (a - l).toFixed(2) + 'px ' + (b - t).toFixed(2) + 'px').join(',') + ')',
  transformOrigin: (x - l) + 'px ' + (y - t) + 'px'
 });
 node.style.setProperty('--border-x', 12 - l + 'px');
 node.style.setProperty('--border-y', 12 - t + 'px');
 // Only include blocks that intersect this tile, with a little room for
 // handwritten descenders and the tilted signature. No inner scroll views.
 for (const block of blocks) {
  const slack = block.el.classList.contains('sign') ? 32 : 6;
  if (block.y > b + slack || block.y + block.height < t - slack) continue;
  const line = block.el.cloneNode(true);
  line.removeAttribute('id');
  Object.assign(line.style, {
   left: block.x - l + 'px', top: block.y - t + 'px', width: block.width, margin: '0'
  });
  node.append(line);
 }
 return node;
}

// Build a few reusable, transparent star clusters outside playback. Only
// the seam mask depends on the current page size and needs a live canvas.
function cluster(blue) {
 const stamp = document.createElement('canvas');
 stamp.width = stamp.height = 40;
 const ctx = stamp.getContext('2d', {willReadFrequently: true});
 const color = blue ? '144,212,255' : '255,207,93';
 const glow = ctx.createRadialGradient(20, 20, 0, 20, 20, 20);
 glow.addColorStop(0, 'rgba(' + color + ',.85)');
 glow.addColorStop(1, 'rgba(' + color + ',0)');
 ctx.fillStyle = glow;
 ctx.fillRect(0, 0, 40, 40);
 ctx.fillStyle = blue ? '#edfbff' : '#fffae2';
 ctx.fill(new Path2D('M20 10L21.3 18.7 25 20 21.3 21.3 20 30 18.7 21.3 15 20 18.7 18.7Z'));
 const tile = document.createElement('canvas');
 tile.width = tile.height = 128;
 const paint = tile.getContext('2d', {willReadFrequently: true});
 paint.globalCompositeOperation = 'lighter';
 for (let i = 0; i < 8; i++) {
  const u = i ? 14 + Math.random() * 100 : 64;
  const v = i ? 14 + Math.random() * 100 : 64;
  const r = i ? 1.1 + Math.random() * 1.9 : 4.4;
  paint.drawImage(stamp, u - r * 4, v - r * 4, r * 8, r * 8);
 }
 const img = new Image(128, 128);
 img.className = 'letterDust';
 img.alt = '';
 img.src = tile.toDataURL();
 return img;
}

let sprites;
function prepareStars() {
 if (!sprites) sprites = [true, false, false, true, false, false].map(cluster);
 return sprites;
}

// A single flash follows the same Voronoi edges as the pieces.
function goldSeams(parts, w, h) {
 const canvas = document.createElement('canvas');
 canvas.className = 'letterSeams';
 canvas.width = Math.ceil(w);
 canvas.height = Math.ceil(h);
 const ctx = canvas.getContext('2d');
 ctx.lineJoin = 'round';
 ctx.beginPath();
 for (const {pts} of parts) {
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
  ctx.closePath();
 }
 for (const [width, color] of [[9,'#ffc35442'], [4,'#ffca68b3'], [1.7,'#fffde5']]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
 }
 return canvas;
}

export function magicLetter(note, {chime, quiet, rustle, reduced}) {
 const page = note.querySelector('.paper');
 const close = note.querySelector('#close');
 const sweep = note.querySelector('.sealSweep');
 const animated = !reduced && window.Animation && window.KeyframeEffect;
 let flight = null, ready = null, pending = null;

 function finish() {
  if (!flight) return;
  const {exit, layer, animations, bell} = flight;
  flight = null;
  window.removeEventListener('resize', finish);
  clearTimeout(bell);
  for (const a of animations) {
   a.onfinish = null;
   a.cancel();
  }
  layer?.remove();
  note.removeAttribute('data-flight');
  if (exit) {
   note.close();
   note.classList.remove('depart');
   quiet(false);
  } else {
   if (sweep && animated) {
    gsap.fromTo(sweep, {xPercent: -120, opacity: .8}, {xPercent: 140, opacity: 0, duration: .56, ease: 'power2.out'});
   }
   close.focus({preventScroll: true});
  }
 }

 function build(exit, {width: w, height: h}) {
  const layer = document.createElement('div');
  const blocks = blocksOnPage(page);
  const parts = cells(w, h);
  const duration = exit ? 980 : 1280;
  const W = Math.min(innerWidth, 1120), H = Math.min(innerHeight, 960);
  const tracks = [];
  layer.className = 'pieces';
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  layer.style.setProperty('--sheet-width', w + 'px');
  layer.style.setProperty('--sheet-height', h + 'px');
  const halo = document.createElement('div');
  halo.className = 'letterHalo';
  layer.append(halo);
  tracks.push([halo, [
   {transform: 'scale(.46)', opacity: 0},
   {transform: 'scale(.96)', opacity: .84, offset: .43},
   {transform: 'scale(1.62)', opacity: 0}
  ]]);

  const sparks = [];
  const stars = prepareStars();
  for (const tile of parts) {
   const {x, y} = tile;
   const piece = makePiece(tile, blocks);
   layer.append(piece);
   const rad = Math.hypot(x - w / 2, y - h / 2) / Math.hypot(w / 2, h / 2);
   const angle = Math.atan2(y - h / 2, x - w / 2) + .4 * (Math.random() - .5);
   const start = (exit ? .12 + rad * .17 : .03 + (1 - rad) * .23) + Math.random() * .055;
   const span = .64;
   const speed = .75 + .5 * Math.random();
   const dx = Math.cos(angle) * W * .5 * speed;
   const dy = (Math.sin(angle) * .4 - (exit ? .38 : 0)) * H * speed;
   const turn = 155 * (Math.random() - .5);
   const flip = 135 * (Math.random() - .5);
   const [vx, vy] = curl2D(x, y, angle);
   // Sample a curved flight path just once. All tracks share a timeline,
   // so Escape can reverse a partially assembled letter without a jump.
   const frames = [0, .11, .28, .48, .69, .87, 1].map(fraction => {
    const t = exit ? fraction : 1 - fraction;
    const f = t * t * (2 - t), b = Math.sin(t * t * (3 - 2 * t) * Math.PI);
    const tx = dx * f + b * (52 * Math.sin(angle) + 22 * vx);
    const ty = dy * f + b * (-42 * Math.cos(angle) + 22 * vy);
    return {
     offset: start + span * fraction,
     opacity: Math.min(1, (1 - t) * 3.4),
     transform: `translate3d(${tx}px,${ty}px,${-165 * f}px) rotateZ(${turn * f}deg) rotateY(${flip * b}deg) rotateX(${turn * .45 * b}deg) scale(${1 - .79 * f})`
    };
   });
   // Hold each endpoint during the stagger without a separate delay timer.
   const final = frames[frames.length - 1];
   frames.unshift({...frames[0], offset: 0});
   if (!exit) frames.push({...final, offset: .96});
   frames.push({...final, offset: 1, opacity: 0});
   tracks.push([piece, frames]);
   const dust = stars[sparks.length % stars.length].cloneNode();
   dust.style.left = x - 64 + 'px';
   dust.style.top = y - 64 + 'px';
   dust.style.rotate = Math.round(Math.random() * 4) * 90 + 'deg';
   sparks.push(dust);
   const near = 'translate(0,0) scale(.52)';
   const far = `translate(${dx * .88}px,${dy * .88}px) scale(1.32)`;
   tracks.push([dust, [
    {offset: 0, opacity: 0, transform: exit ? near : far},
    {offset: start * .7, opacity: 0, transform: exit ? near : far},
    {offset: start + .31, opacity: 1, transform: `translate(${dx * .36 + vx * 34}px,${dy * .36 + vy * 34}px) scale(1.1)`},
    {offset: 1, opacity: 0, transform: exit ? far : near}
   ]]);
  }
  const seams = goldSeams(parts, w, h);
  layer.append(seams, ...sparks);
  tracks.push([seams, [
   {opacity: 0}, {offset: exit ? .025 : .71, opacity: 0},
   {offset: exit ? .12 : .86, opacity: .94}, {offset: exit ? .25 : .99, opacity: 0},
   {opacity: 0}
  ]]);
  tracks.push([page, exit
   ? [{opacity: 1}, {opacity: 0, offset: .13}, {opacity: 0}]
   : [{opacity: 0}, {opacity: 0, offset: .87}, {opacity: 1, offset: .95}, {opacity: 1}]
  ]);

  const animations = tracks.map(([el, frames]) =>
   new Animation(new KeyframeEffect(el, frames, {duration, fill: 'both'}), document.timeline)
  );
  return {exit, layer, animations, duration, w, h};
 }

 // Use idle time on the bouquet to measure the letter and prepare inert,
 // detached fragments. Nothing plays or takes focus until the actual tap.
 function discard() {
  if (pending !== null) {
   if (window.cancelIdleCallback) window.cancelIdleCallback(pending);
   else clearTimeout(pending);
   pending = null;
  }
  ready = null;
 }

 function prepare() {
  if (!animated || note.open || ready || pending !== null) return;
  function warm() {
   pending = null;
   if (note.open) return;
   note.classList.add('measuring');
   try {
    page.scrollTop = 0;
    ready = build(false, page.getBoundingClientRect());
   } finally {
    note.classList.remove('measuring');
   }
  }
  pending = window.requestIdleCallback ? window.requestIdleCallback(warm, {timeout: 900}) : setTimeout(warm, 320);
 }

 function launch(exit) {
  if (sweep) {
   gsap.killTweensOf(sweep);
   sweep.style.opacity = 0;
  }
  if (!animated) {
   flight = {exit, animations: []};
   finish();
   return;
  }
  const rect = page.getBoundingClientRect();
  flight = !exit && ready?.w === rect.width && ready.h === rect.height ? ready : build(exit, rect);
  discard();
  const {layer, animations, duration} = flight;
  note.dataset.flight = exit ? 'out' : 'in';
  if (exit) note.classList.add('depart');
  note.append(layer);
  for (const animation of animations) animation.play();
  animations[0].onfinish = finish;
  window.addEventListener('resize', finish);
  rustle(exit ? .62 : .83, 970, .14);
  chime(exit ? [81, 78, 74, 69] : [69, 74, 78, 81]);
  flight.bell = setTimeout(() => chime(exit ? [76, 83] : [86, 90]), duration * (exit ? .13 : .8));
 }

 function leave() {
  if (!note.open || flight?.exit) return;
  if (!flight) { launch(true); return; }
  flight.exit = true;
  if (!flight.animations[0].currentTime) { finish(); return; }
  clearTimeout(flight.bell);
  note.dataset.flight = 'out';
  note.classList.add('depart');
  for (const a of flight.animations) a.reverse();
  chime([78, 74, 69]);
 }

 close.onclick = leave;
 note.oncancel = e => { e.preventDefault(); leave(); };
 note.onclick = e => { if (e.target === note) leave(); };

 function open() {
  if (note.open) return;
  note.showModal();
  page.scrollTop = 0;
  quiet(true);
  launch(false);
 }
 return {open, prepare, discard};
}
