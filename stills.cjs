const {chromium} = require('playwright'), fs = require('fs');
(async () => {
 const b = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
 try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log(e));
  p.on('console', e => console.log(e.text().slice(0, 300)));
  const js = require('esbuild').buildSync({
   stdin: {
    contents: `
     import {createScene} from './flowers.js';
     window.initScene = async (assets) => {
      const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
      const [lakeImg, paintingImg] = await Promise.all([loadImg(assets.lake), loadImg(assets.painting)]);
      window.draw = await createScene(document.querySelector('canvas'), {...assets, lakeImg, paintingImg});
     };
    `,
    resolveDir: process.cwd()
   },
   bundle: true, write: false, minify: true
  }).outputFiles[0].text;

  const uri = file => 'data:image/webp;base64,' + fs.readFileSync('memories/' + file).toString('base64');
  const assets = {
   lake: uri('twilight.webp'),
   painting: uri('story.webp'),
   pjGlb: fs.readFileSync('assets/pj.glb').toString('base64'),
   handGlb: fs.readFileSync('assets/hand.glb').toString('base64')
  };

  await p.setContent('<body style="margin:0;background:#132e52"><canvas style="width:100vw;height:100vh;display:block"></canvas><script>' + js + '</script></body>');
  await p.evaluate(a => window.initScene(a), assets);

  fs.mkdirSync('.work',{recursive:true});
  const output = {}, bouquet = {};
  const capture = async (phase, age, film = -1) => {
    const data = await p.evaluate(([phase, age, film]) => {
     window.draw({phase, time: age, age, film, travel: 0, panX: 0, panY: 0, turn: 0, tilt: 0});
     return document.querySelector('canvas').toDataURL('image/webp', .89);
    }, [phase, age, film]);
    if (data.length < 1600) throw Error('Empty frame');
    return data;
  };
  for (const [mode, width, height] of [['wide', 980, 604], ['portrait', 442, 900]]) {
   await p.setViewportSize({width, height});
   output[mode] = [];
   bouquet[mode] = [];
   for (const [phase, age, film] of [['start',2,-1], ['bloom',3,2.2], ['bloom',6,4.4], ['bloom',8,6], ['end',2,11]]) {
    const data = await capture(phase, age, film);
    fs.writeFileSync('.work/' + mode + phase + age + '.webp', Buffer.from(data.split(',')[1], 'base64'));
    bouquet[mode].push(data);
    console.log(mode, phase, age);
   }
   for (const [phase, age, film = -1] of [['ask', 2], ['land', 3.4], ['give', 5.8], ['give', 10.5], ['reach', 4.25], ['give', 13.2]]) {
    const data = await capture(phase, age, film);
    fs.writeFileSync('.work/frame-' + mode + phase + Math.floor(age) + '.webp', Buffer.from(data.split(',')[1], 'base64'));
    output[mode].push(data);
    console.log(mode, phase, age);
   }
  }
  fs.writeFileSync('portraits.json', JSON.stringify(output));
  fs.writeFileSync('stills.json', JSON.stringify(bouquet));
 } finally {
  await b.close();
 }
})();
