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
  assert.equal(await p.title(), 'Foldot SDK · Release plan');
  assert.equal(
    await p.locator('.host-bar strong svg').evaluate((svg) => svg.getBoundingClientRect().width > 0),
    true,
  );
  assert.equal(await p.locator('.task-card').count(), 5);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'workspace.png') });
  await p
    .locator('.task-list')
    .getByRole('button', { name: /Flow prototype/ })
    .click();
  const direct = p.getByRole('button', { name: 'Complete Flow prototype', exact: true });
  await direct.waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'widget-control.png') });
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
  assert.equal(await p.locator('.pr-screen [data-pinraft-control]').count(), 0);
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
