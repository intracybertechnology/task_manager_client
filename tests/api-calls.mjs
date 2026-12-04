// Finds API calls in the client that name a function which does not exist.
//
// A rename once left taskApi.M() in the manager's worklog page. It does not
// exist, the Promise.all around it rejected, and the whole page loaded nothing.
// The build stayed green, because a missing property is not a syntax error.
//
// How: api.js is bundled by Vite (which resolves the app's imports the way the
// real build does) and loaded, so the list of functions comes from the module
// itself rather than from reading its text. Every <x>Api.<name>( in src is
// then compared with that list.
//
//   node tests/api-calls.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = process.cwd();
// Inside the project, and removed at the end: Node can only find packages
// from a folder inside the project.
const outDir = path.join(root, '.api-calls-tmp');
fs.rmSync(outDir, { recursive: true, force: true });

// Bundle api.js on its own, with everything it imports included, so the result
// is one file that needs nothing else.
await build({
  configFile: false,
  logLevel: 'silent',
  root,
  resolve: { alias: { '@': path.join(root, 'src') } },
  define: { 'import.meta.env.VITE_API_URL': '"/api/v1"' },
  build: {
    outDir,
    emptyOutDir: true,
    minify: true,
    ssr: path.join(root, 'src', 'lib', 'api.js'),
    codeSplitting: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'api.mjs' } },
  },
});

let mod;
try {
  mod = await import(pathToFileURL(path.join(outDir, 'api.mjs')).href);
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}

const KNOWN = Object.keys(mod).filter((k) => /Api$/.test(k));
if (KNOWN.length === 0) {
  console.log('NOT RUN: no API objects were found in api.js, so the bundle did not load as expected.');
  process.exit(2);
}

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const isApiFile = (f) => f.split(path.sep).join('/').endsWith('src/lib/api.js');

let total = 0;
const missing = [];
for (const file of walk('src')) {
  if (!/\.jsx?$/.test(file) || isApiFile(file)) continue;
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/\b([A-Za-z]+Api)\.([A-Za-z_]+)\s*\(/g)) {
    if (!KNOWN.includes(m[1])) {
      missing.push(`${file}: uses ${m[1]}, which api.js does not export`);
      continue;
    }
    total += 1;
    if (typeof mod[m[1]][m[2]] !== 'function') missing.push(`${file}: ${m[1]}.${m[2]}() does not exist`);
  }
}

const rel = (f) => path.relative(root, f);
console.log(`api.js exports ${KNOWN.length} API objects: ${KNOWN.join(', ')}`);
if (missing.length) {
  console.log(`\nBROKEN CALLS (${missing.length}):`);
  for (const m of missing) console.log(`  ${rel(m.split(':')[0])}:${m.slice(m.indexOf(':') + 1)}`);
} else {
  console.log(`\nall ${total} API calls in the client name a function that exists`);
}
process.exit(missing.length ? 1 : 0);
