import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
execFileSync(
  'node_modules/.bin/tsc',
  [
    '--strict',
    '--noEmit',
    '--target',
    'ES2023',
    '--jsx',
    'react-jsx',
    '--module',
    'esnext',
    '--moduleResolution',
    'bundler',
    '--skipLibCheck',
    'examples/workspace.tsx',
  ],
  { stdio: 'inherit' },
);
const bundle = await build({
  entryPoints: ['examples/workspace.tsx'],
  alias: { '@foldot/react': resolve('dist') },
  bundle: true,
  write: false,
  outdir: 'demo',
  format: 'iife',
  jsx: 'automatic',
  minify: true,
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const file = (suffix) => bundle.outputFiles.find((f) => f.path.endsWith(suffix)).text;
const notices = [
  'LICENSE',
  'NOTICE',
  'node_modules/kubai-icons-react/THIRD-PARTY-NOTICES.txt',
  ...['react', 'react-dom', 'scheduler', 'kubai-icons-react', 'kubai-icons', 'loro-crdt', 'svgpath'].map(
    (p) => 'node_modules/' + p + '/LICENSE',
  ),
]
  .map((path) => path + '\n' + readFileSync(path, 'utf8'))
  .join('\n');
mkdirSync('demo', { recursive: true });
writeFileSync(
  'demo/index.html',
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:image/svg+xml;base64,' +
    readFileSync('examples/foldot.svg').toString('base64') +
    '"><title>Foldot SDK · Release plan</title><style>' +
    file('.css') +
    '</style></head><body><main></main><script type="text/plain">' +
    notices +
    '</script><script>' +
    file('.js').replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>',
);
