// Collects the finished site in dist/: node tools/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
fs.cpSync(path.join(root, 'src'), path.join(out, 'src'), { recursive: true }); fs.copyFileSync(path.join(root, 'style.css'), path.join(out, 'style.css')); fs.copyFileSync(path.join(root, '../vendor/three.module.js'), path.join(out, 'vendor/three.module.js'));
fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('"../vendor/', '"./vendor/')); console.log('Built', out);
