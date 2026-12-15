import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The white rabbit from the painted endpaper, waiting on two closed textbooks.
export function companion(scene) {
 const root = new T.Group();
 scene.add(root);
 const group = (parent,x,y,z) => {
  const g = new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
 };
 const mat = (color, roughness=.65, metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
 const fur = mat(0xe4d2c5,.87), cream=mat(0xffeddb), rose=mat(0xed9193);
 const ink=mat(0x351826,.25), iris=mat(0x24121a,.23), brass=mat(0xffbd59,.32,.58);
 const twinkle = new T.MeshBasicMaterial({color: new T.Color(3.4,2.94,1.98)});
 const cord = mat(0x2e73b7,.4), paper=mat(0xffdf9e);
 const round = new T.SphereGeometry(1,32,24);
 function add(parent, geo, material, x,y,z) {
  const m=new T.Mesh(geo,material); parent.add(m); m.position.set(x,y,z); return m;
 }
 function oval(parent,m,x,y,z,a,b,c) {
  const mesh=add(parent,round,m,x,y,z); mesh.scale.set(a,b,c); return mesh;
 }
 function stroke(parent,points,r,m) {
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return add(parent,new T.TubeGeometry(curve,14,r,6,false),m,0,0,0);
 }
 // Merge each rigid part by material while preserving separate joints.
 function bake(parent) {
  const bins = new Map();
  for(const o of [...parent.children]){
   if(!o.isMesh)continue;
   o.updateMatrix();
   const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
   g.applyMatrix4(o.matrix);
   if(!bins.has(o.material))bins.set(o.material,[]);
   bins.get(o.material).push(g);parent.remove(o);
  }
  for (const [m,gs] of bins) add(parent,mergeGeometries(gs),m,0,0,0);
 }
 const books=group(root,0,0,0);
 for(const [i,width,color,y] of [[0,2.56,0x702f4d,.13],[1,2.36,0x153868,.43]]){
  const book=group(books,0,y,0);
  book.rotation.y=i?.17:-.13;
  const wrap=mat(color,.56);
  const slab=(w,h,d,m,x,y,z,r=.024)=>add(book,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
  slab(width-.08,.23,1.32,paper,0,0,0);
  slab(width,.28,.17,wrap,0,0,.67,.08);
  for(const sign of [-1,1]){
   slab(width,.045,1.48,wrap,0,sign*.126,0);
   for(const inset of [.14,.215])slab(.024,.285,.155,brass,sign*(width*.5-inset),0,.687);
   slab(width-.62,.012,.025,brass,0,sign*.074,.752);
  }
  for(let j=0;j<3;j++)slab(.057,.057,.018,brass,(j-1)*.165,0,.757).rotation.z=Math.PI/4;
  bake(book);
 }
 oval(books,mat(0x0d1e44),0,.58,0,.75,.026,.52);
 const body=group(root,0,.58,0);
 body.rotation.y=-.53;
 oval(body,fur,0,.53,-.06,.51,.57,.45);
 oval(body,cream,0,.48,.17,.425,.48,.335);
 oval(body,cream,.51,.31,-.32,.235,.22,.23);
 const head=group(body,0,1.19,.065), ears=[], eyes=[];
 // Gently pear-shaped cheeks rather than a spherical mask.
 const cheeks=round.clone(), pos=cheeks.attributes.position;
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i);
  pos.setX(i,pos.getX(i)*(.98-.15*y));
  pos.setZ(i,pos.getZ(i)*(.98-.105*y));
 }
 cheeks.computeVertexNormals();
 add(head,cheeks,fur,0,0,0).scale.set(.67,.585,.59);
 for(const s of [-1,1]){
  oval(body,fur,s*.393,.28,0,.265,.292,.318);
  oval(body,cream,s*.33,.116,.307,.225,.137,.269).rotation.y=.36*s;
  oval(body,fur,s*.292,.515,.359,.147,.262,.14).rotation.z=-.58*s;
  const ear=group(head,s*.236,.388,-.065);
  ears.push(ear);
  oval(ear,fur,0,.422,0,.182,.527,.14);
  oval(ear,rose,0,.44,.046,.119,.42,.103);
  bake(ear);
  const eye=group(head,s*.285,-.019,.516);
  eyes.push(eye);
  eye.rotation.y=s*.42;
  oval(eye,iris,0,0,0,.101,.128,.052);
  oval(eye,twinkle,-.032,.053,.049,.029,.033,.013);
  oval(eye,cream,.04,-.034,.048,.013,.013,.01);
  bake(eye);
  oval(head,rose,s*.405,-.161,.43,.10,.047,.034).rotation.y=s*.61;
  oval(head,cream,s*.10,-.162,.535,.143,.11,.073);
  stroke(head,[[0,-.176,.611],[s*.05,-.211,.61],[s*.102,-.195,.613]],.009,ink);
  for(const j of [-1,1])stroke(head,[[s*.28,-.19,.5],[s*.53,-.2+j*.06,.435],[s*.78,-.23+j*.095,.37]],.004,cream);
 }
 const nose=oval(head,rose,0,-.116,.617,.069,.048,.045);
 oval(nose,cream,-.25,.45,.78,.25,.13,.14);
 const collar=add(body,new T.TorusGeometry(.402,.074,10,48),cord,0,.808,.035);
 collar.rotation.x=1.48;
 oval(body,brass,0,.735,.468,.094,.099,.04);
 oval(body,twinkle,0,.748,.508,.037,.034,.018);
 bake(body);
 const light=new T.PointLight(0xff9f41,1.5,3.6);
 root.add(light);
 // Gold four-point star suspended just above the curious rabbit's nose.
 const contour=new T.Shape();
 contour.moveTo(0,.22);
 contour.quadraticCurveTo(.023,.022,.158,0);
 contour.quadraticCurveTo(.023,-.022,0,-.22);
 contour.quadraticCurveTo(-.023,-.022,-.158,0);
 contour.quadraticCurveTo(-.023,.022,0,.22);
 const star=add(root,new T.ShapeGeometry(contour),twinkle,-1.02,1.92,.55);
 const bitmap=document.createElement('canvas'); bitmap.width=bitmap.height=128;
 const g=bitmap.getContext('2d'), glow=g.createRadialGradient(64,64,0,64,64,64);
 glow.addColorStop(0,'#fffabf');glow.addColorStop(.16,'#ffbe5b91');glow.addColorStop(.48,'#ff872f38');glow.addColorStop(1,'#ff802000');
 g.fillStyle=glow;g.fillRect(0,0,128,128);
 const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(bitmap),blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
 root.add(halo);
 return function animate(phase, t, aspect, panX, panY, dist) {
  root.visible=phase==='start';
  if(!root.visible)return;
  const narrow=aspect<=1.02, view=dist*2*Math.tan(Math.PI/10);
  const height=narrow ? Math.min(.304,aspect*.65) : .394;
  root.scale.setScalar(view*height/3.12);
  root.position.set(view*aspect*(narrow?.056:.254)+panX*.115,view*-.49+panY*.058,0);
  root.rotation.set(.105,narrow?-.04:-.10,-.006);
  const breathe=Math.sin(t*2.35);
  head.position.y=1.182+.018*breathe;
  head.rotation.set(-.12+.055*Math.sin(t*1.28)+panY*.079,-.098+.099*Math.sin(t*.91)+panX*.12,-.07+.082*Math.cos(t*1.36));
  nose.scale.y=.049+.004*Math.cos(13*t);
  body.scale.y=1+.012*breathe;
  for(let i=0;i<2;i++){
   ears[i].rotation.z=(i?-.32:.17)+.046*Math.sin(2*t+i)+.16*Math.pow(Math.max(0,Math.sin(1.45*t+i)),26);
   ears[i].rotation.x=-.14-.1*i+.035*Math.sin(2*t+i);
   eyes[i].scale.y=1-.955*Math.pow(Math.max(0,Math.cos(t*1.49+1.2)),190);
  }
  star.position.set(-1.11+.135*Math.sin(1.3*t),2.12+.138*Math.cos(1.67*t),.64);
  star.rotation.z=.19*Math.cos(2.6*t);
  star.scale.setScalar(.88+.12*Math.sin(3.4*t));
  halo.position.copy(star.position); halo.scale.setScalar(.92+.12*breathe);
  light.position.copy(star.position);light.intensity=.75+.15*breathe;
 };
}

