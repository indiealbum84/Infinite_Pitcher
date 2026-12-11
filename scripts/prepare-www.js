const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'www');

const envArg = process.argv.find(a => a.startsWith('--env='));
const targetEnv = (envArg ? envArg.split('=')[1] : process.env.APP_ENV || 'dev').toLowerCase() === 'release'
  ? 'release'
  : 'dev';

const copyRecursive = (src, dest) => {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === '.DS_Store') continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
};

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const items = ['index.html', 'guide.html', 'pitcher-art.js', 'game-art.css', 'manifest.json', 'privacy.html', 'fonts', 'images', 'sounds'];
for (const item of items) {
  const src = path.join(root, item);
  if (fs.existsSync(src)) {
    copyRecursive(src, path.join(outDir, item));
  }
}

const configSrc = path.join(root, `app-config.${targetEnv}.js`);
const fallbackConfigSrc = path.join(root, 'app-config.js');
fs.copyFileSync(fs.existsSync(configSrc) ? configSrc : fallbackConfigSrc, path.join(outDir, 'app-config.js'));

console.log(`Prepared www/ with runtime assets (env: ${targetEnv}).`);
