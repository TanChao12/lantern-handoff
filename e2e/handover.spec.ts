import { test, expect, type Page, type Browser } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.join('test-results', 'qr');
fs.mkdirSync(OUT, { recursive: true });

async function prime(browser: Browser) {
  const ctx = await browser.newContext(); // isolated storage per context
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Netlify injects a badge script (/.netlify/scripts/hud, rendered in an about:srcdoc iframe) into hosted pages.
  // It is not part of the app; our CSP blocks its inline code and it cannot load offline. Ignore only that source.
  const hostInjected = (url: string) => url.includes('/.netlify/scripts/hud') || url === 'about:srcdoc';
  page.on('console', (m) => m.type() === 'error' && !hostInjected(m.location().url) && errors.push(`${m.text()} @ ${m.location().url}`));
  await page.goto('/');
  // SW installs on first load; page becomes controlled via clientsClaim.
  await expect(page.getByTestId('offline-ready')).toHaveText('Ready offline', { timeout: 30_000 });
  return { ctx, page, errors };
}

async function saveQr(page: Page, name: string) {
  const img = page.getByTestId('handover-qr');
  await expect(img).toBeVisible();
  const src = (await img.getAttribute('src'))!;
  const file = path.join(OUT, `${name}.png`);
  fs.writeFileSync(file, Buffer.from(src.split(',')[1], 'base64'));
  return file;
}

async function importQr(page: Page, file: string) {
  await page.getByRole('button', { name: 'Lantern Handoff home' }).click();
  await page.getByRole('button', { name: 'Receive QR' }).click();
  await page.getByTestId('qr-file').setInputFiles(file);
}

const revCount = (page: Page) => page.evaluate(() => new Promise<number>((resolve, reject) => {
  const req = indexedDB.open('lantern-handoff');
  req.onsuccess = () => {
    const tx = req.result.transaction('revisions', 'readonly');
    const c = tx.objectStore('revisions').count();
    c.onsuccess = () => { resolve(c.result); req.result.close(); };
    c.onerror = () => reject(c.error);
  };
  req.onerror = () => reject(req.error);
}));

test('offline optical handover: create, transfer, dedup, conflict, resolve, persist', async ({ browser }) => {
  const A = await prime(browser);
  const B = await prime(browser);

  // Go offline (browser emulation, not physical airplane mode) and reload from the service worker cache.
  for (const d of [A, B]) {
    await d.ctx.setOffline(true);
    await d.page.reload();
    await expect(d.page.getByRole('heading', { name: /network doesn’t/ })).toBeVisible();
    await expect(d.page.getByText('Network: offline')).toBeVisible();
    // Kiroween night theme follows the connectivity flag (decorative, text banner carries the meaning).
    await expect(d.page.locator('html')).toHaveAttribute('data-net', 'offline');
    await expect(d.page.getByTestId('net-note')).toContainText('The network went dark');
  }

  // A creates a task.
  await A.page.getByRole('button', { name: 'Create handover' }).click();
  await A.page.getByLabel('Task title (required)').fill('Restore Stage B lighting rig');
  await A.page.getByLabel('Handover notes').fill('Generator 2 tripped. Spare cable in container 4.');
  await A.page.getByLabel('Status').selectOption('blocked');
  await A.page.getByLabel('Your operator alias (required)').fill('Crew-Amber');
  await A.page.getByRole('button', { name: 'Save task' }).click();
  const qr1 = await saveQr(A.page, 'a-rev1');

  // B imports from real PNG pixels.
  await importQr(B.page, qr1);
  await expect(B.page.getByTestId('import-preview')).toContainText('Restore Stage B lighting rig');
  await B.page.getByRole('button', { name: 'Confirm import' }).click();
  await expect(B.page.getByText('Handover stored')).toBeVisible();
  expect(await revCount(B.page)).toBe(1);

  // Repeat import: reassuring duplicate, still one record.
  await B.page.getByTestId('qr-file').setInputFiles(qr1);
  await expect(B.page.getByText('Already received')).toBeVisible();
  expect(await revCount(B.page)).toBe(1);

  // Offline reload keeps data.
  await B.page.reload();
  await expect(B.page.getByTestId('task-list')).toContainText('Restore Stage B lighting rig');

  // Divergent edits on both devices.
  const edit = async (p: Page, status: string, priority: string, alias: string, name: string) => {
    await p.getByRole('button', { name: 'Lantern Handoff home' }).click();
    await p.getByTestId('task-list').getByRole('button').first().click();
    await p.getByRole('button', { name: 'Update task' }).click();
    await p.getByLabel('Status').selectOption(status);
    await p.getByLabel('Priority').selectOption(priority);
    await p.getByLabel('Your operator alias (required)').fill(alias);
    await p.getByRole('button', { name: 'Save update' }).click();
    return saveQr(p, name);
  };
  const qrA2 = await edit(A.page, 'in-progress', 'high', 'Crew-Amber', 'a-rev2');
  const qrB2 = await edit(B.page, 'done', 'critical', 'Crew-Slate', 'b-rev2');

  await importQr(A.page, qrB2);
  await A.page.getByRole('button', { name: 'Confirm import' }).click();
  await expect(A.page.getByText('Conflict needs review')).toBeVisible();
  await importQr(B.page, qrA2);
  await B.page.getByRole('button', { name: 'Confirm import' }).click();
  await expect(B.page.getByText('Conflict needs review')).toBeVisible();
  expect(await revCount(B.page)).toBe(3);

  // Resolve on B: keep A's status, B's priority.
  await B.page.getByRole('button', { name: 'Lantern Handoff home' }).click();
  await B.page.getByRole('button', { name: /Review conflicts \(1\)/ }).click();
  await B.page.getByRole('button', { name: 'Review conflict' }).first().click();
  const statusRow = B.page.getByRole('row', { name: /Status/ });
  await statusRow.getByRole('radio').nth((await statusRow.getByRole('radio').nth(0).locator('..').innerText()).includes('In progress') ? 0 : 1).check();
  const priRow = B.page.getByRole('row', { name: /Priority/ });
  await priRow.getByRole('radio').nth((await priRow.getByRole('radio').nth(0).locator('..').innerText()).includes('Critical') ? 0 : 1).check();
  await B.page.getByLabel('Resolved by (operator alias)').fill('Crew-Slate');
  await B.page.getByRole('button', { name: 'Save resolution' }).click();
  await expect(B.page.getByText(/Conflict:/)).toHaveCount(0);
  await expect(B.page.getByText('Revision history (4)')).toBeVisible();
  await expect(B.page.locator('.chips').first()).toContainText('In progress');
  await expect(B.page.locator('.chips').first()).toContainText('Critical');

  // Send the merge to A; A converges.
  await B.page.getByRole('button', { name: 'Share as QR' }).click();
  const qrM = await saveQr(B.page, 'b-merge');
  await importQr(A.page, qrM);
  await A.page.getByRole('button', { name: 'Confirm import' }).click();
  await expect(A.page.getByText('Handover stored')).toBeVisible();
  await expect(A.page.getByText('Conflict needs review')).toHaveCount(0);
  expect(await revCount(A.page)).toBe(4);

  // Persistence across offline reload on both.
  for (const d of [A, B]) {
    await d.page.reload();
    await expect(d.page.getByTestId('task-list')).toContainText('Restore Stage B lighting rig');
    await expect(d.page.getByTestId('task-list')).toContainText('4 rev');
    expect(await revCount(d.page)).toBe(4);
    expect(d.errors, d.errors.join('\n')).toEqual([]);
  }
  await A.ctx.close();
  await B.ctx.close();
});

test('rejects corrupted and non-Lantern images without storing', async ({ browser }) => {
  const { ctx, page } = await prime(browser);
  await page.getByRole('button', { name: 'Receive QR' }).click();
  await page.getByTestId('qr-file').setInputFiles(path.join('public', 'favicon.svg'));
  await expect(page.getByText('Not imported')).toBeVisible();
  expect(await revCount(page)).toBe(0);
  await ctx.close();
});

test('mobile 390px has no horizontal overflow and camera denial falls back', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: [] });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Add fictional demo task' }).click();
  await expect(page.getByTestId('task-list')).toContainText('DEMO');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await page.screenshot({ path: 'docs/screenshots/mobile-390-dashboard.png', fullPage: true });
  await page.getByTestId('task-list').getByRole('button').first().click();
  await page.getByRole('button', { name: 'Share as QR' }).click();
  await expect(page.getByTestId('handover-qr')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({ path: 'docs/screenshots/mobile-390-share.png', fullPage: true });
  await page.getByRole('button', { name: 'Lantern Handoff home' }).click();
  await page.getByRole('button', { name: 'Receive QR' }).click();
  await page.getByRole('button', { name: 'Scan with camera' }).click();
  await expect(page.getByText(/Camera (unavailable|is not available)/)).toBeVisible();
  await ctx.close();
});

test('night theme animates on offline, day returns online, reduced motion stops animation', async ({ browser }) => {
  const { ctx, page } = await prime(browser);
  await expect(page.locator('html')).toHaveAttribute('data-net', 'online');
  await ctx.setOffline(true);
  await expect(page.locator('html')).toHaveAttribute('data-net', 'offline');
  await expect(page.getByTestId('net-note')).toContainText('The network went dark');
  const anim = () => page.locator('.sky-stars circle').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(await anim()).toBe('twinkle');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshots/desktop-night-offline.png' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await anim()).toBe('none');
  await ctx.setOffline(false);
  await expect(page.locator('html')).toHaveAttribute('data-net', 'online');
  await expect(page.getByTestId('net-note')).toContainText('Network is back');
  await ctx.close();
});

test('desktop 1440 screenshots', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.keyboard.press('Tab'); // keyboard: first Tab reaches skip link
  await expect(page.getByText('Skip to content')).toBeFocused();
  await page.getByRole('button', { name: 'Add fictional demo task' }).click();
  await expect(page.getByTestId('task-list')).toContainText('DEMO');
  await page.screenshot({ path: 'docs/screenshots/desktop-1440-dashboard.png', fullPage: true });
  await page.getByTestId('task-list').getByRole('button').first().click();
  await page.getByRole('button', { name: 'Share as QR' }).click();
  await expect(page.getByTestId('handover-qr')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/desktop-1440-share.png', fullPage: true });
  await ctx.close();
});
