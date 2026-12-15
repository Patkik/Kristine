const fs = require('node:fs'), esbuild = require('esbuild');
const read = f => fs.readFileSync(f, 'utf8');
const b64 = f => fs.readFileSync(f).toString('base64');
const font = (family, weight) => 'data:font/woff2;base64,' + fs.readFileSync('node_modules/@fontsource/' + family + '/files/' + family + '-latin-' + weight + '.woff2').toString('base64');
const code = esbuild.buildSync({entryPoints: ['story.js'], bundle: true, write: false, minify: true, legalComments: 'none', target: 'es2020'}).outputFiles[0].text;
const credits = ['@fontsource/allura', '@fontsource/manrope', '@fontsource/cormorant-garamond', 'three', 'postprocessing', 'gsap', 'simplex-noise', 'd3-delaunay']
 .map(pkg => ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].map(n => 'node_modules/' + pkg + '/' + n).find(p => fs.existsSync(p)))
 .filter(Boolean).map(read).join('\n');
const stills = fs.existsSync('stills.json') ? read('stills.json') : '[]';
const uri = file => 'data:' + ({'webp': 'image/webp', 'jpg': 'image/jpeg', 'mp3': 'audio/mpeg'}[file.split('.').pop()]) + ';base64,' + b64('memories/' + file);
const assets = JSON.stringify({
 lake: uri('twilight.webp'),
 painting: uri('story.webp'),
 voice: uri('PJ.mp3'),
 score: Object.fromEntries(['book', 'memories', 'bloom', 'letter'].map(key => [key, uri(key + '.mp3')])),
 images: ['3.jpg', '4.webp', '0.jpg', '1.jpg', '2.jpg'].map(uri),
 views: JSON.parse(read('portraits.json')),
 pjGlb: b64('assets/pj.glb'),
 handGlb: b64('assets/hand.glb')
});
const page = read('page.html')
 .replace('EXTRA_CSS', () => read('chapters.css') + '\n' + read('cinema.css'))
 .replace('FONT_HAND', font('allura', '400-normal'))
 .replace('FONT_BOOK', font('cormorant-garamond', '400-normal'))
 .replace('LAKE_DATA', () => uri('twilight.webp'))
 .replace('FONT_MED', font('manrope', '500-normal'))
 .replace('FONT_ITALIC', font('cormorant-garamond', '600-italic'))
 .replace('APP_CODE', () => code.replace('FALLBACKS', () => stills).replace('MEMORY_ASSETS', () => assets))
 .replace('</html>', () => '<!--' + credits + '-->\n</html>');
fs.writeFileSync('index.html', page);
// Production
fs.mkdirSync('dist', {recursive: true});
fs.writeFileSync('dist/index.html', page);
