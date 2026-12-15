import * as T from 'three';

const smooth = n => { n = Math.max(0, Math.min(1, n)); return n * n * (3 - 2 * n); };

function createLeatherTextures(maxAniso = 4) {
 // 1. Deep nocturnal navy pebbled leather cover + gold-foil embossing + filigree
 const col = document.createElement('canvas');
 col.width = 768; col.height = 1024;
 const g = col.getContext('2d');

 const metal = document.createElement('canvas');
 metal.width = 768; metal.height = 1024;
 const mg = metal.getContext('2d');

 const grad = g.createLinearGradient(0, 0, 768, 1024);
 grad.addColorStop(0, '#0a1c3a');
 grad.addColorStop(0.5, '#132d56');
 grad.addColorStop(1, '#091933');
 g.fillStyle = grad;
 g.fillRect(0, 0, 768, 1024);

 mg.fillStyle = '#080808';
 mg.fillRect(0, 0, 768, 1024);

 // Fine leather pebble grain
 let seed = 1337;
 const rnd = () => ((seed = Math.imul(16807, seed) >>> 0) / 4294967296);
 for (let i = 0; i < 6500; i++) {
  const x = rnd() * 768, y = rnd() * 1024, r = 0.8 + rnd() * 1.9;
  g.fillStyle = rnd() > 0.5 ? 'rgba(130, 175, 240, 0.032)' : 'rgba(2, 8, 22, 0.16)';
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
 }

 // Spine crease shadow along left edge
 const spine = g.createLinearGradient(0, 0, 72, 0);
 spine.addColorStop(0, 'rgba(2, 6, 16, 0.72)');
 spine.addColorStop(0.4, 'rgba(65, 108, 168, 0.22)');
 spine.addColorStop(1, 'rgba(10, 26, 52, 0)');
 g.fillStyle = spine;
 g.fillRect(0, 0, 72, 1024);

 // Gilded outer & inner double border + corner filigree on both color & metalness maps
 const drawFoil = (ctx, isMetal) => {
  const gold = isMetal ? '#f2f2f2' : '#efd292';
  const goldSoft = isMetal ? '#b8b8b8' : '#c99f54';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, 768 - 92, 1024 - 92);
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(62, 62, 768 - 124, 1024 - 124);

  // Corner botanical flourishes
  for (const [cx, cy, sx, sy] of [[62, 62, 1, 1], [706, 62, -1, 1], [62, 962, 1, -1], [706, 962, -1, -1]]) {
   ctx.save();
   ctx.translate(cx, cy);
   ctx.scale(sx, sy);
   ctx.strokeStyle = gold;
   ctx.lineWidth = 2.4;
   ctx.beginPath();
   ctx.moveTo(0, 44); ctx.quadraticCurveTo(22, 22, 44, 0);
   ctx.moveTo(0, 72); ctx.quadraticCurveTo(26, 26, 72, 0);
   ctx.stroke();
   ctx.fillStyle = gold;
   ctx.beginPath(); ctx.arc(16, 16, 4, 0, Math.PI * 2); ctx.fill();
   ctx.restore();
  }

  // Embossed title typography
  ctx.textAlign = 'center';
  ctx.fillStyle = goldSoft;
  ctx.font = 'italic 36px Book, Georgia, serif';
  ctx.fillText('For', 384, 345);

  ctx.fillStyle = gold;
  ctx.font = '146px Hand, cursive';
  if (!isMetal) {
   ctx.shadowColor = 'rgba(255, 212, 130, 0.35)';
   ctx.shadowBlur = 16;
  }
  ctx.fillText('Tine', 384, 495);
  ctx.shadowBlur = 0;

  // Lily star emblem below title
  ctx.font = '40px serif';
  ctx.fillText('✦', 384, 620);

  ctx.fillStyle = goldSoft;
  ctx.font = '500 18px Sans, sans-serif';
  ctx.fillText('FROM PJ', 384, 882);
 };

 drawFoil(g, false);
 drawFoil(mg, true);

 const map = new T.CanvasTexture(col);
 map.colorSpace = T.SRGBColorSpace;
 map.anisotropy = Math.min(8, maxAniso);
 const metalnessMap = new T.CanvasTexture(metal);
 metalnessMap.anisotropy = Math.min(8, maxAniso);
 return {map, metalnessMap};
}

function createEndpaperTexture(maxAniso = 4) {
 const c = document.createElement('canvas');
 c.width = 512; c.height = 682;
 const g = c.getContext('2d');
 const bg = g.createLinearGradient(0, 0, 512, 682);
 bg.addColorStop(0, '#0f274c');
 bg.addColorStop(1, '#1a3b6e');
 g.fillStyle = bg;
 g.fillRect(0, 0, 512, 682);
 g.strokeStyle = 'rgba(237, 204, 145, 0.38)';
 g.lineWidth = 2;
 g.strokeRect(26, 26, 460, 630);
 g.strokeStyle = 'rgba(237, 204, 145, 0.14)';
 for (let y = 56; y < 640; y += 44) {
  for (let x = 56; x < 470; x += 44) {
   g.beginPath();
   g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath();
   g.stroke();
  }
 }
 const tex = new T.CanvasTexture(c);
 tex.colorSpace = T.SRGBColorSpace;
 tex.anisotropy = Math.min(8, maxAniso);
 return tex;
}

function paintParchmentBase(g, w, h, side = 'right') {
 const bg = g.createLinearGradient(side === 'left' ? w : 0, 0, side === 'left' ? 0 : w, 0);
 bg.addColorStop(0, '#b59e78');
 bg.addColorStop(0.06, '#d4c5a8');
 bg.addColorStop(0.16, '#e0d5be');
 bg.addColorStop(0.86, '#d9ccb2');
 bg.addColorStop(1, '#c2af8b');
 g.fillStyle = bg;
 g.fillRect(0, 0, w, h);

 // Warm golden margin frame
 g.strokeStyle = 'rgba(164, 121, 56, 0.42)';
 g.lineWidth = 2.2;
 g.strokeRect(36, 36, w - 72, h - 72);
 g.strokeStyle = 'rgba(164, 121, 56, 0.18)';
 g.lineWidth = 1;
 g.strokeRect(48, 48, w - 96, h - 96);
}

function createArtTexture(paintingImg, maxAniso = 4) {
 const w = 896, h = 1236;
 const c = document.createElement('canvas');
 c.width = w; c.height = h;
 const g = c.getContext('2d');
 paintParchmentBase(g, w, h, 'left');

 if (paintingImg) {
  const fx = 66, fy = 72, fw = w - 132, fh = h - 220;
  g.save();
  // Arched storybook frame matching memories/story.webp
  g.beginPath();
  g.moveTo(fx, fy + fh);
  g.lineTo(fx, fy + fw * 0.48);
  g.bezierCurveTo(fx, fy, fx + fw, fy, fx + fw, fy + fw * 0.48);
  g.lineTo(fx + fw, fy + fh);
  g.closePath();
  g.clip();
  // Cover-fit painting inside arch
  const iw = paintingImg.naturalWidth || paintingImg.width || 1024;
  const ih = paintingImg.naturalHeight || paintingImg.height || 1280;
  const sc = Math.max(fw / iw, fh / ih);
  const dw = iw * sc, dh = ih * sc;
  g.drawImage(paintingImg, fx + (fw - dw) * 0.5, fy + (fh - dh) * 0.5, dw, dh);
  g.restore();

  g.strokeStyle = '#97723e';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(fx, fy + fh);
  g.lineTo(fx, fy + fw * 0.48);
  g.bezierCurveTo(fx, fy, fx + fw, fy, fx + fw, fy + fw * 0.48);
  g.lineTo(fx + fw, fy + fh);
  g.closePath();
  g.stroke();
 }

 g.fillStyle = '#152a4c';
 g.textAlign = 'center';
 g.font = 'italic 38px Book, Georgia, serif';
 g.fillText('Under the same moon', w * 0.5, h - 84);

 const tex = new T.CanvasTexture(c);
 tex.colorSpace = T.SRGBColorSpace;
 tex.anisotropy = Math.min(8, maxAniso);
 return tex;
}

function createTextPageTexture(maxAniso = 4) {
 const w = 896, h = 1236;
 const c = document.createElement('canvas');
 c.width = w; c.height = h;
 const g = c.getContext('2d');
 const tex = new T.CanvasTexture(c);
 tex.colorSpace = T.SRGBColorSpace;
 tex.anisotropy = Math.min(8, maxAniso);

 // Pre-render static parchment background once to an offscreen canvas for ultra-fast redraws
 const bg = document.createElement('canvas');
 bg.width = w; bg.height = h;
 const bgCtx = bg.getContext('2d');
 paintParchmentBase(bgCtx, w, h, 'right');
 bgCtx.fillStyle = '#684015';
 // Botanical corners echo the gold-leaf embossing on the cover.
 for (const [cx,cy,sx,sy] of [[48,48,1,1],[w-48,48,-1,1],[48,h-48,1,-1],[w-48,h-48,-1,-1]]) {
  bgCtx.save();
  bgCtx.translate(cx,cy); bgCtx.scale(sx,sy);
  bgCtx.strokeStyle='#ab8044'; bgCtx.lineWidth=2.6;
  bgCtx.beginPath(); bgCtx.moveTo(0,93); bgCtx.quadraticCurveTo(8,8,93,0); bgCtx.stroke();
  for (const a of [.25,.785,1.32]) {
   bgCtx.save(); bgCtx.rotate(a); bgCtx.beginPath();
   bgCtx.ellipse(26,0,18,4,0,0,Math.PI*2); bgCtx.fillStyle='#a57737'; bgCtx.fill(); bgCtx.restore();
  }
  bgCtx.restore();
 }
 bgCtx.textAlign = 'center';
 bgCtx.font = '38px Book, Georgia, serif';
 bgCtx.fillText('✧   ❦   ✧', w * 0.5, 118);
 bgCtx.font = 'italic 34px Book, Georgia, serif';
 bgCtx.fillText('PJ   ·   Tine', w * 0.5, h - 84);

 let lastSig = '';
 function wrapLines(wordsList, font, maxW) {
  g.font = font;
  const rows = [];
  let row = [], width = 0;
  const spaceW = g.measureText(' ').width;
  for (const item of wordsList) {
   const ww = g.measureText(item[0]).width;
   if (row.length && width + spaceW + ww > maxW) {
    rows.push(row);
    row = [item];
    width = ww;
   } else {
    row.push(item);
    width += (row.length > 1 ? spaceW : 0) + ww;
   }
  }
  if (row.length) rows.push(row);
  return rows;
 }

 function drawTimedParagraphs(paragraphs, time, mode) {
  // Compute coarse quantized signature (~24fps ink changes) so static frames skip GPU texture upload!
  const qTime = Math.round(Math.min(time, mode === 'dedication' ? 21.3 : 8.6) * 24);
  const sig = mode + ':' + qTime;
  if (sig === lastSig) return null;
  lastSig = sig;

  g.drawImage(bg, 0, 0);
  g.textBaseline = 'middle';
  let activeTip = null;

  if (mode === 'dedication') {
   const font = '65px Hand, cursive';
   const maxW = w - 168;
   const blockRows = paragraphs.map(p => wrapLines(p, font, maxW));
   const totalRows = blockRows.reduce((s, r) => s + r.length, 0);
   const lineH = 86;
   const paraGap = 31;
   const totalH = totalRows * lineH + (blockRows.length - 1) * paraGap;
   let y = (h - totalH) * 0.5 + 16;

   g.font = font;
   const spaceW = g.measureText(' ').width;
   for (const rows of blockRows) {
    for (const row of rows) {
     const rowW = row.reduce((s, it, idx) => s + g.measureText(it[0]).width + (idx ? spaceW : 0), 0);
     let x = (w - rowW) * 0.5;
     g.textAlign = 'left';
     for (const [word, ws, we] of row) {
      const chars = [...word];
      for (let j = 0; j < chars.length; j++) {
       const ch = chars[j];
       const cw = g.measureText(ch).width;
       const t0 = ws + (we - ws) * j / chars.length;
       if (time >= t0) {
        const age = time - t0;
        const fadeIn = Math.min(1, age / 0.24);
        const lit = age < 0.45 ? 1 - age / 0.45 : 0;
        g.save();
        g.globalAlpha = 0.04 + 0.96 * fadeIn;
        if (lit > 0.02) {
         g.fillStyle = '#9e5808';
         g.shadowColor = '#e5a832';
         g.shadowBlur = 10 * lit;
         activeTip = {u: (x + cw * 0.5) / w, v: 1 - y / h};
        } else {
         g.fillStyle = '#0d1e3a';
        }
        g.lineWidth = 1.1;
        g.strokeStyle = g.fillStyle;
        g.strokeText(ch, x, y);
        g.fillText(ch, x, y);
        g.restore();
       }
       x += cw;
      }
      x += spaceW;
     }
     y += lineH;
    }
    y += paraGap;
   }
  } else {
   // Speech page
   const maxW = w - 168;
   const styles = ['79px Hand, cursive', '59px Book, Georgia, serif', '59px Book, Georgia, serif'];
   const lineHs = [92, 75, 75];
   const blockRows = paragraphs.map((p, i) => wrapLines(p, styles[i] || styles[2], maxW));
   const totalH = blockRows.reduce((s, r, i) => s + r.length * (lineHs[i] || 68), 0) + (blockRows.length - 1) * 34;
   let y = (h - totalH) * 0.5 + 16;

   blockRows.forEach((rows, pIdx) => {
    const font = styles[pIdx] || styles[2];
    const lineH = lineHs[pIdx] || 68;
    g.font = font;
    const spaceW = g.measureText(' ').width;
    for (const row of rows) {
     const rowW = row.reduce((s, it, idx) => s + g.measureText(it[0]).width + (idx ? spaceW : 0), 0);
     let x = (w - rowW) * 0.5;
     g.textAlign = 'left';
     for (const [word, ws, we] of row) {
      const chars = [...word];
      for (let j = 0; j < chars.length; j++) {
       const ch = chars[j];
       const cw = g.measureText(ch).width;
       const t0 = ws + (we - ws) * j / chars.length;
       if (time >= t0) {
        const age = time - t0;
        const lit = age < 0.48 ? 1 - age / 0.48 : 0;
        g.save();
        g.globalAlpha = Math.min(1, age / 0.16);
        if (lit > 0.02) {
         g.fillStyle = '#9e5808';
         g.shadowColor = '#e5a832';
         g.shadowBlur = 10 * lit;
         activeTip = {u: (x + cw * 0.5) / w, v: 1 - y / h};
        } else {
         g.fillStyle = pIdx === 0 ? '#0d1e3a' : '#132847';
        }
        if (pIdx === 0) {
         g.lineWidth = 1.1;
         g.strokeStyle = g.fillStyle;
         g.strokeText(ch, x, y);
        }
        g.fillText(ch, x, y);
        g.restore();
       }
       x += cw;
      }
      x += spaceW;
     }
     y += lineH;
    }
    y += 34;
   });
  }

  tex.needsUpdate = true;
  return activeTip;
 }

 return {tex, drawTimedParagraphs};
}

function createPageEdgeMaterial(maxAniso = 4) {
 const c = document.createElement('canvas');
 c.width = 64; c.height = 128;
 const g = c.getContext('2d');
 g.fillStyle = '#ede0be';
 g.fillRect(0, 0, 64, 128);
 for (let y = 0; y < 128; y += 3) {
  g.fillStyle = y % 6 === 0 ? 'rgba(130, 96, 48, 0.28)' : 'rgba(255, 250, 232, 0.42)';
  g.fillRect(0, y, 64, 1.5);
 }
 const tex = new T.CanvasTexture(c);
 tex.colorSpace = T.SRGBColorSpace;
 tex.wrapS = tex.wrapT = T.RepeatWrapping;
 tex.anisotropy = Math.min(4, maxAniso);
 return new T.MeshStandardMaterial({map: tex, roughness: 0.85, metalness: 0.08});
}

export function createBook(scene, paintingImg, maxAniso = 4) {
 const PW = 1.46, PH = 2.02;
 const CW = 1.54, CH = 2.12, CT = 0.044;
 const BT = 0.11;

 const root = new T.Group();
 scene.add(root);

 const {map: coverMap, metalnessMap: coverMetal} = createLeatherTextures(maxAniso);
 const endMap = createEndpaperTexture(maxAniso);
 const artMap = createArtTexture(paintingImg, maxAniso);
 const dedPage = createTextPageTexture(maxAniso);
 const spPage = createTextPageTexture(maxAniso);
 const edgeMat = createPageEdgeMaterial(maxAniso);

 const leatherSideMat = new T.MeshStandardMaterial({color: 0x0f2549, roughness: 0.78, metalness: 0.05});
 const coverTopMat = new T.MeshStandardMaterial({
  map: coverMap,
  metalnessMap: coverMetal,
  metalness: 0.82,
  roughness: 0.44
 });
 const coverInnerMat = new T.MeshStandardMaterial({map: endMap, roughness: 0.72, metalness: 0.15});
 const creamReverseMat = new T.MeshStandardMaterial({color: 0xd9ccb2, roughness: 0.90, envMapIntensity: 0.28, side: T.BackSide, transparent: true, opacity: 1});

 // Book carriage lifts smoothly & tilts slightly on arrival for warm readability on pier
 const carriage = new T.Group();
 root.add(carriage);

 // Back cover (extends from x=0 to +CW, resting atop pier)
 const backCoverGeo = new T.BoxGeometry(CW, CT, CH);
 backCoverGeo.translate(CW * 0.5, CT * 0.5, 0);
 const backCoverMats = [leatherSideMat, leatherSideMat, coverInnerMat, leatherSideMat, leatherSideMat, leatherSideMat];
 const backCover = new T.Mesh(backCoverGeo, backCoverMats);
 carriage.add(backCover);

 // Right page stack (sits atop back cover)
 const rightBlockGeo = new T.BoxGeometry(PW, BT, PH);
 rightBlockGeo.translate(PW * 0.5, 0.5, 0); // bottom at y=0, top at y=1 when scaled!
 // Wait: BoxGeometry height=BT -> translate(PW*0.5, BT*0.5, 0) and scale Y relative to base
 const rightStackGeo = new T.BoxGeometry(PW, 1, PH);
 rightStackGeo.translate(PW * 0.5, 0.5, 0);
 const rightStack = new T.Mesh(rightStackGeo, [
  edgeMat, edgeMat,
  new T.MeshStandardMaterial({map: spPage.tex, roughness: 0.90, envMapIntensity: 0.28}),
  edgeMat, edgeMat, edgeMat
 ]);
 rightStack.position.set(0.015, CT, 0);
 carriage.add(rightStack);

 // Left cover pivot at spine (x=0, y=CT + BT + CT*0.5 -> glides cleanly open around +Z!)
 const coverPivot = new T.Group();
 carriage.add(coverPivot);

 const frontCoverGeo = new T.BoxGeometry(CW, CT, CH);
 frontCoverGeo.translate(CW * 0.5, 0, 0);
 // Box faces: +x, -x, +y (top exterior when closed), -y (inner endpaper when open), +z, -z
 // Note: when rotated +PI around Z, local -Y faces +Y world! Flip U horizontally on -Y so endpaper stays upright
 const fcUv = frontCoverGeo.attributes.uv;
 for (let i = 0; i < fcUv.count; i++) {
  if (frontCoverGeo.attributes.normal.getY(i) < -0.5) {
   fcUv.setXY(i, 1 - fcUv.getX(i), 1 - fcUv.getY(i));
  }
 }
 const frontCover = new T.Mesh(frontCoverGeo, [leatherSideMat, leatherSideMat, coverTopMat, coverInnerMat, leatherSideMat, leatherSideMat]);
 coverPivot.add(frontCover);

 // Left page block (hinges with cover, reveals Bunny Illustration page on local -Y -> world +Y when open!)
 const leftStackGeo = new T.BoxGeometry(PW, 1, PH);
 leftStackGeo.translate(PW * 0.5, -0.5, 0); // grows downward into cover when open
 // Flip U and V on -Y face so illustration reads upright left-to-right when opened +180 deg
 const lsNorm = leftStackGeo.attributes.normal;
 const lsUv = leftStackGeo.attributes.uv;
 for (let i = 0; i < lsUv.count; i++) {
  if (lsNorm.getY(i) < -0.5) lsUv.setXY(i, 1 - lsUv.getX(i), 1 - lsUv.getY(i));
 }
 const leftStack = new T.Mesh(leftStackGeo, [
  edgeMat, edgeMat, edgeMat,
  new T.MeshStandardMaterial({map: artMap, roughness: 0.90, envMapIntensity: 0.28}),
  edgeMat, edgeMat
 ]);
 const leftPivot = new T.Group();
 carriage.add(leftPivot);
 leftPivot.add(leftStack);

 // Articulated curved leather spine bridging back cover and front cover
 const spineGeo = new T.CylinderGeometry(CT * 1.15, CT * 1.15, CH, 14, 1, false, Math.PI * 0.5, Math.PI);
 spineGeo.rotateX(Math.PI * 0.5);
 const spine = new T.Mesh(spineGeo, leatherSideMat);
 carriage.add(spine);

 // Satin bookmark ribbon peeking from bottom of spine
 const ribbonGeo = new T.PlaneGeometry(0.085, 0.52, 2, 10);
 ribbonGeo.translate(0, -0.26, 0);
 ribbonGeo.rotateX(-Math.PI * 0.5);
 const ribbonMat = new T.MeshStandardMaterial({color: 0x20478e, roughness: 0.34, metalness: 0.22, side: T.DoubleSide});
 const ribbon = new T.Mesh(ribbonGeo, ribbonMat);
 ribbon.position.set(0.06, CT + 0.006, PH * 0.5 - 0.02);
 carriage.add(ribbon);

 // Developable Conical Turning Page Mesh (Hong et al. 2006 / arXiv:1702.02878v1)
 const segX = 28, segZ = 16;
 const leafGeo = new T.PlaneGeometry(PW, PH, segX, segZ);
 leafGeo.rotateX(-Math.PI * 0.5);
 leafGeo.translate(PW * 0.5, 0, 0);
 const leafPos = leafGeo.attributes.position;
 const leafBaseUv = leafGeo.attributes.uv;
 const leafUVs = [];
 for (let i = 0; i < leafPos.count; i++) {
  const u = (i % (segX + 1)) / segX;
  const v = 1 - Math.floor(i / (segX + 1)) / segZ; // v=1 at -Z (top), v=0 at +Z (bottom)
  leafUVs.push([u, v]);
  leafBaseUv.setXY(i, u, v);
 }

 const leafPivot = new T.Group();
 carriage.add(leafPivot);
 const dedFrontMat = new T.MeshStandardMaterial({map: dedPage.tex, roughness: 0.90, envMapIntensity: 0.28, side: T.FrontSide, transparent: true, opacity: 1});
 const leafFront = new T.Mesh(leafGeo, dedFrontMat);
 const leafBack = new T.Mesh(leafGeo, creamReverseMat);
 leafPivot.add(leafFront, leafBack);

 // Subtle golden ink sparkle sprite floating right over the live cursive nib tip
 const sparkCanvas = document.createElement('canvas');
 sparkCanvas.width = sparkCanvas.height = 64;
 const sg = sparkCanvas.getContext('2d');
 const sr = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
 sr.addColorStop(0, 'rgba(255, 222, 135, 0.9)');
 sr.addColorStop(0.35, 'rgba(240, 165, 55, 0.45)');
 sr.addColorStop(1, 'rgba(240, 165, 55, 0)');
 sg.fillStyle = sr; sg.fillRect(0, 0, 64, 64);
 const nibGlow = new T.Sprite(new T.SpriteMaterial({
  map: new T.CanvasTexture(sparkCanvas),
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  opacity: 0
 }));
 nibGlow.scale.setScalar(0.085);
 carriage.add(nibGlow);

 let lastTurn = -1;
 function deformLeaf(turn) {
  if (Math.abs(turn - lastTurn) < 1e-4) return;
  lastTurn = turn;
  const ds = PW / segX;
  const archBoost = Math.sin(Math.PI * turn);

  // Compute each Z-row with exact arc-length integration along X from spine (u=0 -> u=1)
  for (let row = 0; row <= segZ; row++) {
   const v = 1 - row / segZ; // 1 = top, 0 = bottom
   // Bottom corner lifts slightly ahead of top corner for authentic conical thumb-flip lead
   const rowTurn = Math.max(0, Math.min(1, turn * 1.18 - v * 0.18 * archBoost));
   let px = 0, py = 0;
   for (let col = 0; col <= segX; col++) {
    const idx = row * (segX + 1) + col;
    const u = col / segX;
    const z = (0.5 - v) * PH;
    if (col === 0) {
     leafPos.setXYZ(idx, 0, 0, z);
    } else {
     // Smooth S/C-curve bending angle preserving exact segment arc length ds
     const curl = archBoost * (0.92 * Math.pow(u, 0.72) - 0.16 * Math.sin(u * Math.PI));
     const theta = Math.max(0, Math.min(Math.PI, rowTurn * Math.PI - curl * (rowTurn < 0.5 ? 1 : 0.75)));
     px += Math.cos(theta) * ds;
     py += Math.sin(theta) * ds;
     leafPos.setXYZ(idx, px, py + archBoost * 0.04 * Math.sin(u * Math.PI), z);
    }
   }
  }
  leafPos.needsUpdate = true;
  leafGeo.computeVertexNormals();
 }

 // Initialize page textures once so zero blank textures appear on frame 1
 dedPage.drawTimedParagraphs([], 0, 'dedication');
 spPage.drawTimedParagraphs([], 0, 'speech');
 deformLeaf(0);

 function update({time, phase, age, panX = 0, panY = 0, portrait = false, dedication, speech, speechLineTime = 0.89, camera}) {
  const active = ['book', 'speech', 'close'].includes(phase);
  root.visible = active;
  if (!active) return {open: 0, tip: null};

  const a = age;
  const unfolding = phase === 'book' ? smooth((a - 1.0) / 1.95) : 1;
  const closing = phase === 'close' ? smooth(a / 1.65) : 0;
  const open = unfolding * (1 - closing);
  const arrival = phase === 'book' ? smooth(a / 1.25) : 1;
  const depart = phase === 'close' ? smooth((a - 1.50) / 1.55) : 0;
  const turn = phase === 'book' ? smooth((a - 24.85) / 1.48) : phase === 'speech' ? 1 : (1 - smooth(a / 0.5));

  // Right and left page stack thickness shift smoothly across page turn
  const rightFrac = 0.94 - 0.36 * turn;
  const leftFrac = 0.52 + 0.38 * turn;
  rightStack.scale.y = Math.max(0.015, BT * rightFrac);
  leftStack.scale.y = Math.max(0.015, BT * leftFrac * Math.min(1, open * 2.2));
  leftStack.visible = open > 0.02;

  // Book rests flush atop pier planks (y = 0) with subtle arrival glide and horizontal pointer parallax
  carriage.position.set(
   (1 - open) * (-CW * 0.45),
   (1 - arrival) * 0.28 + depart * 0.45 + 0.002,
   (1 - arrival) * 0.85 + depart * 2.6
  );
  carriage.rotation.set(
   -depart * 0.35,
   (1 - arrival) * -0.32 + panX * 0.045 + depart * 0.18,
   0
  );
  carriage.scale.setScalar(0.84 + 0.16 * arrival);

  // Hinge cover & left page stack cleanly around spine (x = 0)
  const coverHingeY = CT + BT * (1 - 0.18 * open) + CT * 0.5;
  coverPivot.position.set(0, coverHingeY * (1 - open) + CT * 0.5 * open, 0);
  coverPivot.rotation.z = Math.PI * open;

  leftPivot.position.set(-0.012 * open, CT + 0.001 + (1 - open) * BT * leftFrac, 0);
  leftPivot.rotation.z = Math.PI * open;

  spine.position.set(-0.02 * open, CT * 0.5 + (1 - open) * (BT * 0.5 + CT * 0.5), 0);
  spine.rotation.z = Math.PI * 0.5 * open;

  // Satin ribbon gentle idle sway
  ribbon.rotation.z = Math.sin(time * 1.4) * 0.08;
  ribbon.rotation.x = Math.cos(time * 1.1) * 0.05;

  // Curved turning leaf sits atop the right page stack & softly merges at turn=1 keeping art page visible in speech
  const leafFade = 1 - smooth((turn - 0.86) / 0.14);
  const leafY = CT + BT * (turn < 0.5 ? rightFrac : leftFrac) + 0.003;
  leafPivot.position.set(0.015 * (1 - turn) - 0.015 * turn, leafY, 0);
  leafPivot.visible = leafFade > 0.01 && !(phase === 'close' && closing > 0.25);
  dedFrontMat.opacity = leafFade;
  creamReverseMat.opacity = leafFade;
  deformLeaf(turn);

  // Update golden ink textures (dirty-flagged so GPU only uploads when ink changes)
  const dedTime = phase === 'book' ? Math.max(0, a - 3.0) : 30;
  const dedTip = dedPage.drawTimedParagraphs(dedication || [], dedTime, 'dedication');
  const spTip = spPage.drawTimedParagraphs(speech || [], phase === 'speech' ? speechLineTime : 0, 'speech');
  const activeTip = phase === 'book' && turn < 0.05 ? dedTip : phase === 'speech' ? spTip : null;

  if (activeTip && (leafPivot.visible || phase === 'speech')) {
   nibGlow.visible = true;
   nibGlow.position.set(0.015 + activeTip.u * PW, CT + BT * rightFrac + 0.016, (0.5 - activeTip.v) * PH);
   nibGlow.material.opacity = 0.36 + 0.12 * Math.sin(time * 14);
   nibGlow.scale.setScalar(0.085 + 0.02 * Math.sin(time * 11));
  } else {
   nibGlow.visible = false;
  }

  // Responsive camera choreography for desktop (two-page spread) and mobile portrait (cover -> art -> text)
  if (camera) {
   const closedCenter = carriage.position.x + CW * 0.5;
   const pPan = portrait ? (phase === 'book' ? smooth((a - 5.35) / 1.9) : 1) : 0.5;
   const openTarget = portrait ? (-PW * 0.518 * (1 - pPan) + PW * 0.518 * pPan) : 0;
   const targetX = closedCenter * (1 - open) + openTarget * open;
   // Preserve page margins on short landscape and very narrow phones.
   const distance = portrait ? Math.max(3.88, 2.98 / camera.aspect) : Math.max(3.85, 5.78 / camera.aspect);
   const inclination = .66 - open * .25;
   const camY = distance * Math.cos(inclination) + .1;
   const camZ = distance * Math.sin(inclination);
   camera.position.set(targetX + panX * 0.09, camY - panY * 0.08, camZ);
   camera.lookAt(targetX, 0.08, 0.04);
  }

  return {open, tip: activeTip};
 }

 return {root, update};
}
