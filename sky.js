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

 // Draw the same little spark above the book, the photos and the bouquet.
 // Trail samples are evaluated along the curve so they stay smooth on slower phones.
 function trail(path, progress, strength, span=.24) {
  if (progress<0 || progress>1+span || strength<.001) return;
  const unit=Math.min(w,h)/620;
  for (let i=0; i<92; i++) {
   const fraction=i/92, t=progress-fraction*span;
   if(t<0 || t>1)continue;
   const [x,y]=path(t), [ax,ay]=path(Math.max(0,t-span/92));
   const alpha=Math.sin(Math.PI*t)**.46*(1-fraction)*strength;
   c.globalAlpha=alpha*.7;
   c.lineCap='round'; c.lineWidth=(.42+1.22*(1-fraction))*unit;
   c.strokeStyle='#ffdf93';
   c.beginPath(); c.moveTo(x*w,y*h);c.lineTo(ax*w,ay*h);c.stroke();
   const [,dy,z,angle]=dust[i];
   const dx=Math.cos(angle)*fraction*unit*48;
   const r=(4+16*z)*unit;
   c.globalAlpha=alpha*z;
   c.drawImage(glows[0],x*w+dx-r*.5,y*h+(dy-.38)*fraction*unit*80-r*.5,r,r);
   if(i%11===0)glint(x*w+dx,y*h+(dy-.38)*fraction*unit*80,2.2*unit,alpha);
  }
  if(progress<=1){
   const [x,y]=path(progress), glow=unit*81;
   c.globalAlpha=strength;
   c.drawImage(glows[0],x*w-glow/2,y*h-glow/2,glow,glow);
   glint(x*w,y*h,7*unit,strength);
  }
 }

 return ({time: t, phase, travel, panX, panY, film, age, step, reduced}) => {
  if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
   w = canvas.clientWidth; h = canvas.clientHeight;
   const ratio = Math.min(devicePixelRatio, 1.6);
   canvas.width = w * ratio; canvas.height = h * ratio; c.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  c.clearRect(0, 0, w, h);
  const u = Math.min(w, h), phone = w / h < 1.02;
  const constellation = phase === 'intro' ? smooth(age/1.5)*(1-smooth((age-4)/1.6)) : 0;
  const burst = smooth((film - 7.3) / 2) * (1 - smooth((film - 9.5) / 2.5));
  c.globalCompositeOperation = 'lighter';
  dust.forEach(([x, y, z, a], i) => {
   let X = x * w + Math.sin(t * .35 + a) * 19 - panX * z * 34, Y = ((y - t * .011 * z + 100) % 1) * h - panY * z * 24;
   let size = (4 + z * z * 26) * (.72 + .25 * Math.sin(t * 1.21 + a));
   let alpha = (.32 + .58 * z) * (.7 + .28 * Math.sin(t * .84 + a));
   if (i < 64 && constellation > 0) {
    const b = i * Math.PI / 32, star = .048 + .046 * Math.pow(Math.abs(Math.cos(2*b)),5);
    const scale = u * star * (1 + .035 * Math.sin(t * 2.7));
    X += constellation * (w * .5 + scale * Math.sin(b) - X);
    Y += constellation * (h * (phone ? .24 : .18) - scale * Math.cos(b) - Y);
    size += constellation * 8; alpha += constellation * .28;
   } else if (burst && i < 92) {
    const r = (1.25 - burst * .75 + z * .67) * u * .54;
    X += burst * (w * (phone ? .5 : .717) + r * Math.sin(a) - X);
    Y += burst * (h * .5 + r * Math.cos(a) - Y); size *= 1 + burst;
   }
   if (['book','close','speech'].includes(phase) && Math.abs(X-w/2)<u*.67 && Math.abs(Y-h/2)<h*.39) alpha*=.084;
   c.globalAlpha = Math.min(1, alpha);
   c.drawImage(glows[i % 4 === 0 && i > 78 ? 1 : 0], X - size / 2, Y - size / 2, size, size);
   if (i % 14 === 0 && z > 0.68) glint(X, Y, 2.2 + 2.5 * Math.max(0, Math.sin(t * 1.8 + a)), alpha * 0.65);
  });
  if(!reduced) {
   if(phase==='start'){
    const progress=((age+.2)%12)/4.1;
    trail(s=>[.04+s*.95, (phone?.227:.32)-Math.sin(s*Math.PI)*.177+.06*s],progress,.84,.36);
   }
   if(step===1)trail(s=>[1.06-1.14*s,.05+.17*s*s],age/2.55,1);
   if(phase==='cards') trail(s=>[.94-s*.96, .12-.08*Math.sin(s*Math.PI)],(age%10)/2.8,.56,.18);
   if(phase==='reach')trail(s=>[.5+Math.sin(s*9.425)*.185*(1-s), .29+s*.34],(age-.42)/3.48,.88);
   if(phase==='give'){
    const scale=phone?.33:.21;
    for(const side of [-1,1])trail(s=>[.5+side*Math.cos(10*s)*scale*(1-s), .78-.24*s-.19*Math.sin(7*s)*(1-s)],(age-2.4)/6.25,.9,.19);
   }
   if(phase==='end' || phase==='bloom'){
    const scale=phone?.355:.184;
    trail(s=>[(phone?.5:.717)+Math.sin(s*6.283)*scale, .49+(.29*Math.cos(s*6.283))],(film-8.43)/4.5,.82);
   }
  }
  c.globalCompositeOperation = 'source-over';
  // Close petals catch the moonlight as they drift past the foreground.
  for (let i = 0; i < (['speech','book','close'].includes(phase) ? 0 : 12); i++) {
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
