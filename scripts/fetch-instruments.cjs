// Cache the exact VSCO 2 CE (CC0) samples used by scripts/score.py.
const fs = require('node:fs');
const path = require('node:path');
const {execFile, execFileSync} = require('node:child_process');
const {promisify} = require('node:util');
const {createHash} = require('node:crypto');
const run = promisify(execFile);
const curl = process.platform === 'win32' ? 'curl.exe' : 'curl';
const cache = path.resolve('.work/music');
const repo = 'sgossner/VSCO-2-CE';
const treeId = '440300901dfe9275fd84e0b7763af1f8443ae62e';
const selection = {
 harp: ['Strings/Harp', 'A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6'],
 cello: ['Strings/Cello Section/susvib', 'D2 A2 C3 E3 G3 G1 B1'],
 viola: ['Strings/Viola Section/susvib', 'D3 F3 A3 C4 E4'],
 vln: ['Strings/Violin Section/susVib', 'D3 F#3 A3 C4 E4 G4 B4 D5'],
 pizz: ['Strings/Violin Section/Pizz', 'A2 F#3 A3 E4 G4'],
 horn: ['Brass/F Horn/sus', 'A#1 D2 F2 A2 C3'],
 flute: ['Woodwinds/Flute/susvib', 'C3 E3 A3 C4 E4 A4 C5'],
 bell: ['Percussion/Glock', 'G4 C5 G5 C6'],
 clar: ['Woodwinds/Clarinet/susLong', 'D3 F3 A#3 D4'],
 bass: ['Strings/Cello Section/pizzT', 'D2 A2 G1 C3']
};

fs.mkdirSync(cache, {recursive: true});
const manifest = path.join(cache, 'tree.json');
let tree = fs.existsSync(manifest) && JSON.parse(fs.readFileSync(manifest));
if (tree.sha !== treeId) {
 const url = 'https://api.github.com/repos/' + repo + '/git/trees/' + treeId + '?recursive=1';
 tree = JSON.parse(execFileSync(curl, ['-fsSL', '--retry', '2', url], {maxBuffer: 5e6}));
 fs.writeFileSync(manifest, JSON.stringify(tree));
}
const queue = [];
for (const [name, [directory, notes]] of Object.entries(selection)) {
 for (const pitch of notes.split(' ')) {
  const sample = tree.tree.find(({path}) =>
   path.startsWith(directory + '/') && path.includes('_' + pitch) &&
   /\.wav$/i.test(path) && !/_v[23]/.test(path));
  if (!sample) throw Error('Missing sample for ' + name + ' ' + pitch);
  queue.push({dest: path.join(cache, name + '-' + pitch + '.wav'), sample});
 }
}

function verified(dest, sample) {
 if (!fs.existsSync(dest) || fs.statSync(dest).size !== sample.size) return false;
 return createHash('sha1').update('blob ' + sample.size + '\0')
  .update(fs.readFileSync(dest)).digest('hex') === sample.sha;
}
async function download() {
 while (queue.length) {
  const {dest, sample} = queue.shift();
  if (verified(dest, sample)) continue;
  const url = 'https://raw.githubusercontent.com/' + repo + '/master/' +
   sample.path.split('/').map(encodeURIComponent).join('/');
  await run(curl, ['--retry', '2', '--max-time', '55', '-fsSL', url, '-o', dest]);
  if (!verified(dest, sample)) throw Error('Sample mismatch for ' + sample.path);
  console.log(path.basename(dest));
 }
}
Promise.all(Array.from({length: 5}, download)).then(() => console.log('All instrument samples verified.'))
 .catch(error => { console.error(error.message); process.exitCode = 1; });
