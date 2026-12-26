import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
const { scripts, devDependencies, files, ...pkg } = JSON.parse(readFileSync('package.json', 'utf8'));
await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  format: 'esm',
  outfile: 'dist/index.js',
  packages: 'external',
  jsx: 'automatic',
});
execFileSync(
  'node_modules/.bin/tsc',
  ['--declaration', '--emitDeclarationOnly', '--noEmit', 'false', '--outDir', 'dist'],
  { stdio: 'inherit' },
);
for (const file of [
  'LICENSE',
  'NOTICE',
  'README.md',
  'src/styles.css',
  'src/player.css',
  'src/canvas-base.css',
  'src/player-controls.css',
  'src/foldot-tokens.css',
  'src/ui-font.css',
])
  copyFileSync(file, 'dist/' + file.split('/').pop());
writeFileSync(
  'dist/package.json',
  JSON.stringify(
    {
      ...pkg,
      files: [
        'index.js',
        '*.d.ts',
        'styles.css',
        'player.css',
        'canvas-base.css',
        'player-controls.css',
        'foldot-tokens.css',
        'ui-font.css',
        'NOTICE',
      ],
      types: './index.d.ts',
      exports: {
        '.': { types: './index.d.ts', default: './index.js' },
        './styles.css': './styles.css',
        './player.css': './player.css',
      },
    },
    null,
    2,
  ),
);
