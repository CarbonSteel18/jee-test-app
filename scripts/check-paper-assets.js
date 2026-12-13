const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const testsDir = path.join(root, 'tests');
const errors = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith('.json')) checkPaper(full);
  }
}

function checkPaper(file) {
  let paper;
  try { paper = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { errors.push(file + ': invalid JSON (' + error.message + ')'); return; }
  for (const [id, asset] of Object.entries(paper.assets || {})) {
    if (!asset || typeof asset.src !== 'string') continue;
    let localPath = asset.src;
    if (localPath.startsWith('./')) localPath = localPath.slice(2);
    if (localPath.startsWith('/')) localPath = localPath.slice(1);
    if (!localPath.startsWith('assets/')) continue;
    const target = path.resolve(root, localPath);
    if (!target.startsWith(path.join(root, 'assets') + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
      errors.push(path.relative(root, file) + ': asset ' + id + ' points to missing file ' + asset.src);
    }
  }
}

walk(testsDir);
if (errors.length) {
  console.error('Paper asset checks failed:' + String.fromCharCode(10) + errors.join(String.fromCharCode(10)));
  process.exitCode = 1;
} else {
  console.log('Paper asset check passed.');
}
