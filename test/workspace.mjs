import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 880 }, offline: true });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(pathToFileURL(resolve(process.env.DEMO || 'demo/index.html')).href);
  const click = (name) => p.getByRole('button', { name, exact: true }).click();
  await p.getByText('1 of 5 tasks complete').waitFor();
  await p.locator('.pr-tools svg.kubai-line').first().waitFor();
  assert.equal(await p.locator('.pr-tools svg:not(.kubai-line)').count(), 0);
  assert.equal(await p.locator('.pr-tools svg.kubai-line:not([aria-hidden="true"])').count(), 0);
  // Move onto the padding, outside the SVG. Motion belongs to the entire button.
  const panIcon = p.locator('.pr-tools svg.kubai-icon-hand').first();
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await panIcon.locator('xpath=ancestor::button[1]').hover({ position: { x: 5, y: 5 } });
  await p.waitForFunction(() => document.querySelector('.pr-tools .kubai-icon-hand g[transform]'));
  await p.mouse.move(0, 0);
  assert.equal(await p.title(), 'Foldot SDK · Release plan');
  const logo = p.locator('.host-bar strong img');
  assert.equal(await logo.getAttribute('src'), await p.locator('link[rel="icon"]').getAttribute('href'));
  assert.ok(await logo.evaluate((img) => img.naturalWidth > 0 && img.getBoundingClientRect().width === 24));
  assert.equal(await p.locator('.task-card').count(), 5);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'workspace.png') });
  await p
    .locator('.task-list')
    .getByRole('button', { name: /Flow prototype/ })
    .click();
  const direct = p.getByRole('button', { name: 'Complete Flow prototype', exact: true });
  await direct.waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'widget-control.png') });
  const taskCard = (name) => p.locator('.pr-stage .pr-embed').filter({ hasText: name });
  const links = p.locator('.pr-wires path[marker-end]');
  assert.equal(await links.count(), 5);
  await p.locator('.pr-root').focus();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Alt+b');
  const searchShapes = p.getByRole('searchbox', { name: 'Search shapes' });
  await searchShapes.fill('bezier');
  await p.getByRole('button', { name: 'Draw curve connector' }).waitFor();
  await searchShapes.press('Escape');
  await searchShapes.press('Escape');
  assert.equal(await searchShapes.count(), 0);
  await p.keyboard.press('l');
  await taskCard('Beta rollout').click();
  await taskCard('User interviews').click();
  await p.getByText('This dependency would create a cycle.', { exact: true }).waitFor();
  assert.equal(await links.count(), 5);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'cycle.png') });
  await p.keyboard.press('l');
  await taskCard('User interviews').click();
  await taskCard('Beta rollout').click();
  await links.nth(5).waitFor({ state: 'attached' });
  const currentPath = () => links.nth(5).getAttribute('d');
  const before = await currentPath();
  const anchor = await p.locator('[data-anchor="end"]').boundingBox();
  const heading = await p
    .locator('.pr-stage .pr-text')
    .filter({ hasText: 'From research to release' })
    .boundingBox();
  await p.mouse.move(anchor.x + anchor.width / 2, anchor.y + anchor.height / 2);
  await p.mouse.down();
  await p.mouse.move(heading.x + heading.width / 2, heading.y + heading.height / 2, { steps: 8 });
  await p.mouse.up();
  await p.getByText('Connect two task cards.', { exact: true }).waitFor();
  assert.equal(await currentPath(), before);
  await click('Reverse connector');
  await p.getByText('This dependency would create a cycle.', { exact: true }).waitFor();
  assert.equal(await links.count(), 6);
  assert.equal(await currentPath(), before);
  await click('Undo');
  assert.equal(await links.count(), 5);
  await p.keyboard.press('Escape');
  await p
    .locator('.task-list')
    .getByRole('button', { name: /Flow prototype/ })
    .click();
  await direct.waitFor();
  await click('Lock');
  await direct.waitFor({ state: 'detached' });
  await click('Unlock');
  await direct.waitFor();
  await direct.click();
  await p.getByText('2 of 5 tasks complete').waitFor();
  await click('Undo');
  await p.getByText('1 of 5 tasks complete').waitFor();
  await direct.press('Enter');
  await p.getByText('2 of 5 tasks complete').waitFor();
  await click('Undo');
  await p.getByText('1 of 5 tasks complete').waitFor();
  await click('Mark complete');
  await p.getByText('2 of 5 tasks complete').waitFor();
  await click('Undo');
  await p.getByText('1 of 5 tasks complete').waitFor();
  await click('Data');
  await p
    .locator('pre')
    .getByText(/"percent": 60/)
    .waitFor();
  await click('Properties');
  await click('Advance 10%');
  await p
    .locator('pre')
    .getByText(/"percent": 70/)
    .waitFor();
  await click('Close properties');
  await click('Fit board');
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'workspace-selected.png') });
  for (const format of ['SVG', 'PNG']) {
    const download = p.waitForEvent('download');
    if (!(await p.getByRole('button', { name: 'Export ' + format, exact: true }).isVisible()))
      await click('Export');
    await click('Export ' + format);
    const file = await download,
      item = readFileSync(await file.path());
    if (format === 'SVG') {
      assert.match(item.toString(), /70%/);
      assert.match(item.toString(), /Flow prototype/);
    } else assert.equal(item.toString('ascii', 1, 4), 'PNG');
    if (process.env.SHOTS) await file.saveAs(join(process.env.SHOTS, 'export.' + format.toLowerCase()));
  }
  await p.keyboard.press('Escape');
  await p.locator('.pr-embed').filter({ hasText: 'Flow prototype' }).click({ button: 'right' });
  await p.getByRole('menuitem', { name: /Create frame/ }).click();
  await click('Present');
  await p.locator('.pr-screen').getByText('Flow prototype', { exact: true }).waitFor();
  assert.equal(await p.locator('.pr-screen [data-foldot-control]').count(), 0);
  await click('Exit presentation');
  await click('New task');
  await p.getByText('1 of 6 tasks complete').waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p
    .locator('.task-list')
    .getByRole('button', { name: /Release|Beta rollout/ })
    .first()
    .click();
  await click('Mark complete');
  await p.getByText('2 of 6 tasks complete').waitFor();
  assert.deepEqual(errors, []);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'workspace-mobile.png') });
  console.log('Workspace SDK example passed on desktop and mobile');
} finally {
  await b.close();
}
