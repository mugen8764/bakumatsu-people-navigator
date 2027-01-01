const { expect, test } = require('../support/test.cjs');

const cross = { tag: '@cross-browser' };
const preview = '/preview.html#';
const current = preview + 'scene=1864-kinmon&view=map&incident=kinmon-conflict&speed=2';

async function freeze(page) {
  await page.clock.install({ time: new Date('2026-12-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T00:01:00Z'));
}

for (const width of [390, 1280]) {
  test(`native history interrupts an active timer in both directions at ${width}px`, cross, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await freeze(page);
    await page.goto(current);
    const kyoto = page.locator('#geography button[data-place=kyoto]');
    const play = page.locator('#play');
    const scene = page.locator('#scene');
    await kyoto.press('Enter');
    const zoomed = page.url();
    await play.press('Enter');
    await page.clock.fastForward(1700);
    await page.goBack();
    await expect(kyoto).toHaveAttribute('aria-pressed', 'false');
    await expect(play).toHaveText('再生');
    await page.clock.fastForward(9000);
    await page.goForward();
    await expect(page).toHaveURL(zoomed);
    await expect(play).toHaveText('再開');
    await play.press('Enter');
    await page.clock.fastForward(2299);
    await expect(scene).toHaveValue('1864-kinmon');
    await page.clock.fastForward(1);
    await expect(scene).toHaveValue('1865-choshu');
    await play.press('Enter');

    // The forward entry holds the person. Interrupt a second playback
    // while revisiting an earlier map entry, then come back again.
    await page.goto(current);
    await play.press('Enter');
    await page.clock.fastForward(1000);
    await play.press('Enter');
    await kyoto.press('Enter');
    await page.locator('.cast [data-id=kido]').press('Enter');
    await page.locator('#compareTab').press('Enter');
    await page.goBack();
    await page.goBack();
    await expect(page).toHaveURL(zoomed);
    await play.press('Enter');
    await page.clock.fastForward(1700);
    await page.goForward();
    await expect(page.locator('#detail h2')).toHaveText('桂小五郎');
    await page.clock.fastForward(9000);
    await page.goBack();
    await expect(page).toHaveURL(zoomed);
    await expect(play).toHaveText('再開');
    await play.press('Enter');
    await page.clock.fastForward(1299);
    await expect(scene).toHaveValue('1864-kinmon');
    await page.clock.fastForward(1);
    await expect(scene).toHaveValue('1865-choshu');
  });
}

for (const width of [320, 390]) {
  test.describe(`zoom and focus at ${width}px`, () => {
    test.use({ viewport: { width, height: width === 320 ? 640 : 844 }, hasTouch: true });
    test('Kyoto remains tappable and the selected incident is in keyboard view', cross, async ({ page }) => {
      await page.goto(preview + 'scene=1862-bunkyu&view=map');
      await page.locator('#geography button[data-place=kagoshima]').tap();
      const kyoto = page.locator('#geography button[data-place=kyoto]');
      await expect(kyoto).toBeInViewport();
      await kyoto.tap();
      await expect(kyoto).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#resetMap')).toBeVisible();
      await page.locator('[data-map-event=teradaya-1862]').press('Enter');
      const title = page.locator('#mapTitle');
      await expect(title).toBeFocused();
      await expect(title).toBeInViewport({ ratio: 1 });
      await expect(title).toContainText('寺田屋事件');
      await page.locator('#scene').selectOption('1868-tohoku');
      await page.locator('[data-step="1"]').press('Enter');
      await expect(page.locator('#scene')).toBeFocused();
      await expect(page.locator('#scene')).toHaveValue('1869-hakodate');
    });
  });
}

test('historical periods do not change the current detail or move March episodes to January', cross, async ({ page }) => {
  await page.goto(preview + 'scene=1865-choshu&faction=satsuma');
  const detail = page.locator('#detail');
  await expect(detail.locator('[data-edge]').filter({ hasText: '長州藩' })).toContainText('接近');
  await page.locator('#mode').selectOption('history');
  await expect(page.locator('#network')).toContainText('接近・提携');
  await expect(detail.locator('[data-edge]').filter({ hasText: '長州藩' })).not.toContainText('提携');
  await page.goto(preview + 'scene=1868-toba&person=yamaoka&view=list');
  await expect(detail).not.toContainText(/駿府会談|江戸開城の事前交渉/, { useInnerText: true });
  await expect(page.locator('#list .entry').filter({ hasText: '駿府会談' })).toContainText(/1868年.*3月〜5月/s);
  await page.locator('#scene').selectOption('1868-edo');
  await expect(detail).toContainText('駿府会談');
  await page.goto(preview + 'scene=1868-toba&person=kondo');
  await expect(detail).not.toContainText('甲陽鎮撫隊から流山へ', { useInnerText: true });
});

test('the Sunpu meeting links to the March actors and restores the January selection', cross, async ({ page }) => {
  for (const mode of ['current', 'history']) {
    const january = preview + 'scene=1868-toba&view=list&mode=' + mode + '&person=';
    await page.goto(january + 'saigo');
    const entry = page.locator('#list .entry').filter({ hasText: '駿府会談' });
    const detail = page.locator('#detail .detail-body');
    const scene = page.locator('#scene');
    await expect(entry.locator('.node')).toContainText('山岡鉄舟');
    await entry.locator('.edge').click();
    await expect(scene).toHaveValue('1868-toba');
    await expect(detail).toContainText(/3月〜5月.*駿府会談.*山岡鉄舟.*西郷隆盛/s);
    await detail.locator('.primary').click();
    await expect(scene).toHaveValue('1868-edo');
    await expect(page.locator('#detail h2')).toHaveText('山岡鉄舟');
    await expect(detail).toContainText('旧幕府側使者');
    await page.goBack();
    await expect(detail.locator('h2')).toHaveText('駿府会談');
    await page.goBack();
    await expect(scene).toHaveValue('1868-toba');
    await expect(page.locator('#mode')).toHaveValue(mode);
    await expect(page.locator('#detail h2')).toHaveText('西郷隆盛');
    await page.goto(january + 'yamaoka');
    await expect(page.locator('#detail h2')).toHaveText('山岡鉄太郎');
    await entry.locator('.edge').click();
    await expect(detail).toContainText(/駿府会談.*山岡鉄舟.*西郷隆盛/s);
    await detail.locator('.primary').click();
    await expect(scene).toHaveValue('1868-edo');
    await expect(page.locator('#detail h2')).toHaveText('西郷隆盛');
  }
});

test('origin, status and disputed roles stay recognizable at each entry point', async ({ page }) => {
  await page.goto(preview + 'scene=1866-satcho&incident=satcho-agreement');
  await page.locator('#network [data-id=ryoma]').click();
  const detail = page.locator('#detail');
  await expect(detail).toContainText('出身藩　土佐藩');
  await expect(detail).not.toContainText('所属　土佐藩');
  await page.locator('#listTab').click();
  const entry = page.locator('#list .entry').filter({ hasText: '土佐藩' });
  await expect(entry.first()).toContainText('出身藩');
  await entry.first().locator('.node').click();
  await expect(page.locator('#list .entry').filter({ hasText: '坂本龍馬' })).toContainText('出身藩');
  await page.goto(preview + 'scene=1864-kinmon&person=nakaoka');
  await expect(detail).toContainText('出身藩　土佐藩');
  await page.locator('#scene').selectOption('1867-taisei');
  await expect(detail).toContainText('所属　土佐藩');
  for (const id of ['arimura','yoshida-toshimaro']) {
    await page.goto(preview + 'scene=1860-sakurada&person=' + id);
    await expect(detail).toContainText('関連する藩');
    await expect(detail).not.toContainText('所属　', { useInnerText: true });
  }
  for (const [scene, id, name, status] of [
    ['1864-kinmon', 'kawaji-toshiakira', '川路聖謨', '出典校正中'],
    ['1865-choshu', 'yamanami', '山南敬助', '諸説あり']
  ]) {
    await page.goto(preview + 'scene=' + scene + '&person=' + id + '&view=list');
    await expect(page.locator('#list .entry .caution').first()).toHaveText(status);
    await page.locator('#query').fill(name);
    await expect(page.locator('#results [data-id="' + id + '"]')).toContainText(status);
  }
});

test('adjacent place names remain individually selectable at the edge of a zoomed 320px map', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(preview + 'view=map&scene=1868-toba&person=itakagi&place=osaka');
  await page.locator('#geography button[data-place=katsunuma]').waitFor();
  await page.locator('#geography').scrollIntoViewIfNeeded();
  const obscured = await page.locator('#geography button').evaluateAll(buttons => buttons.filter((a, i) => {
    const box = a.getBoundingClientRect();
    if (document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) !== a) return true;
    return buttons.slice(i + 1).some(b => {
      const other = b.getBoundingClientRect();
      return box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top;
    });
  }).map(b => b.textContent));
  expect(obscured).toEqual([]);
});
