import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, copyFileSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const cwd = mkdtempSync(join(tmpdir(), 'pinraft-host-'));
try {
  const tar = execFileSync('npm', ['pack', './dist', '--silent', '--pack-destination', cwd], {
    encoding: 'utf8',
  }).trim();
  const run = (program, ...args) => execFileSync(program, args, { cwd, stdio: 'inherit' });
  const deps = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies;
  if (process.env.REACT_MAJOR === '18')
    Object.assign(deps, {
      react: '18.3.1',
      'react-dom': '18.3.1',
      '@types/react': '18.3.28',
      '@types/react-dom': '18.3.7',
    });
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  run(
    'npm',
    'install',
    '--ignore-scripts',
    '--no-fund',
    '--no-audit',
    ...['react', 'react-dom', '@types/react', '@types/react-dom'].map((name) => name + '@' + deps[name]),
    join(cwd, tar),
  );
  copyFileSync('examples/extension.tsx', join(cwd, 'extension.tsx'));
  writeFileSync(
    join(cwd, 'main.tsx'),
    "import {createRoot} from 'react-dom/client';import App from './extension';createRoot(document.querySelector('main')!).render(<App/>)",
  );
  run(
    resolve('node_modules/.bin/tsc'),
    '--strict',
    '--skipLibCheck',
    '--target',
    'es2023',
    '--module',
    'esnext',
    '--moduleResolution',
    'bundler',
    '--jsx',
    'react-jsx',
    '--noEmit',
    'main.tsx',
  );
  run(resolve('node_modules/.bin/esbuild'), 'main.tsx', '--bundle', '--jsx=automatic', '--outfile=app.js');
  writeFileSync(
    join(cwd, 'index.html'),
    '<!doctype html><link rel="stylesheet" href="app.css"><main></main><script src="app.js"></script>',
  );
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ offline: true });
    p.setDefaultTimeout(3500);
    await p.goto(pathToFileURL(join(cwd, 'index.html')).href);
    const click = (name) => p.getByRole('button', { name, exact: true }).click();
    await click('More tools');
    await click('Insert metric');
    await p.getByText('Orders · 42').waitFor();
    await click('Properties');
    await click('Increment');
    await p.getByText('Orders · 43').waitFor();
    await click('More tools');
    await click('Highlight selection');
    assert.equal(
      await p.locator('.pr-embed').evaluate((el) => el.style.backgroundColor),
      'rgb(172, 243, 220)',
    );
    await click('Undo');
    assert.notEqual(
      await p.locator('.pr-embed').evaluate((el) => el.style.backgroundColor),
      'rgb(172, 243, 220)',
    );
    // Drawing tool smoke check
    await p.keyboard.press('Control+k');
    const input = p.getByLabel('Find tools and actions');
    await input.fill('draw metric');
    await input.press('Enter');
    await p.mouse.move(120, 150);
    await p.mouse.down();
    await p.mouse.move(390, 280, { steps: 6 });
    assert.equal(await p.locator('.pr-embed').count(), 2);
    await p.keyboard.press('Escape');
    await p.mouse.up();
    assert.equal(await p.locator('.pr-embed').count(), 1);
    await click('More tools');
    await click('Draw metric');
    await p.mouse.move(390, 280);
    await p.mouse.down();
    await p.mouse.move(120, 150, { steps: 6 });
    await p.mouse.up();
    assert.equal(await p.locator('.pr-embed').count(), 2);
    assert.equal(await p.locator('.pr-embed.pr-picked').evaluate((el) => el.style.width), '270px');
    await click('Undo');
    assert.equal(await p.locator('.pr-embed').count(), 1);
    await click('Redo');
    assert.equal(await p.locator('.pr-embed').count(), 2);
    await click('Inspect at 200%');
    const zoomed = async (value) => p.getByLabel('Host zoom').filter({ hasText: value }).waitFor();
    await zoomed('200%');
    await click('Insert at point');
    const note = p.locator('.pr-note');
    assert.deepEqual(await note.evaluate((el) => [el.style.left, el.style.top]), ['30px', '40px']);
    await click('Highlight');
    assert.equal(await note.evaluate((el) => el.style.backgroundColor), 'rgb(172, 243, 220)');
    await click('Fit selected');
    await zoomed('125%');
    await click('Place metric');
    await p.mouse.click(450, 300);
    assert.equal(await p.locator('.pr-embed').count(), 3);
    console.log('independent SDK extension passed');
  } finally {
    await b.close();
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
