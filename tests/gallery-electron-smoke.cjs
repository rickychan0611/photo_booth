// Run after npm run build: electron tests/gallery-electron-smoke.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const artifacts = path.resolve('.cache/gallery-qa');
app.setPath('userData', path.join(artifacts, 'user-data'));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 950, show: false, webPreferences: { backgroundThrottling: false, offscreen: true } });
  await win.loadFile(path.resolve('dist/index.html'), { query: { window: 'admin' } });
  const poll = async code => {
    for (let i = 0; i < 100; i++) {
      if (await win.webContents.executeJavaScript(code)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error(`UI did not reach: ${code}`);
  };
  const click = async label => win.webContents.executeJavaScript(`(() => {
    const button = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)});
    if (!button) throw Error('Missing button'); button.click();
  })()`);
  await poll('!!window.photoBooth && !!document.querySelector(".admin-sidebar")');
  await win.webContents.executeJavaScript(`(async () => {
    const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 600;
    const ctx = canvas.getContext('2d');
    for (const [index, photoNumber, color] of [[1, 12, '#325b82'], [2, 12, '#82493f'], [3, 112, '#577044'], [4, undefined, '#665573']]) {
      ctx.fillStyle = color; ctx.fillRect(0, 0, 400, 600);
      ctx.fillStyle = 'white'; ctx.font = '30px sans-serif'; ctx.fillText('Photo ' + (photoNumber ?? 'offline'), 90, 270);
      await window.photoBooth.saveImage({ kind: 'final', dataUrl: canvas.toDataURL(), paperSize: '4x6', photoNumber, eventId: 'test-event', ticketId: 'ticket-' + index });
    }
    const gallery = await window.photoBooth.listGallery();
    gallery.finals[0].createdAt = '2026-12-08T23:05:00Z';
    gallery.finals[2].createdAt = '2026-12-08T22:00:00Z';
    window.photoBooth.syncGalleryNumbers = async () => {
      gallery.finals[0].photoNumber = 90;
      return { updated: 1, unresolved: 0 };
    };
  })()`);
  await click('Gallery');
  await poll('document.querySelectorAll(".gallery-card").length === 4');
  const setSearch = async value => win.webContents.executeJavaScript(`(() => {
    const input = document.querySelector('input[type="search"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await setSearch('12');
  await poll('document.querySelectorAll(".gallery-card").length === 2');
  const cards = await win.webContents.executeJavaScript(`[...document.querySelectorAll('.gallery-card')].map(card => ({ label: card.querySelector('strong').textContent, file: [...card.querySelectorAll('span')].find(span => span.textContent.startsWith('File:')).textContent, duplicate: !!card.querySelector('.gallery-duplicate') }))`);
  assert.ok(cards.every(card => card.label === 'Photo #12' && card.duplicate));
  assert.notEqual(cards[0].file, cards[1].file);
  await fs.mkdir(artifacts, { recursive: true });
  await win.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  await new Promise(resolve => setTimeout(resolve, 150));
  await fs.writeFile(path.join(artifacts, 'duplicate-number-search.png'), (await win.webContents.capturePage()).toPNG());
  await setSearch('999');
  await poll('document.body.textContent.includes("No matching photo number.")');
  await click('Clear search');
  await poll('document.querySelectorAll(".gallery-card").length === 4');
  await click('Sync older photo numbers');
  await poll('document.body.textContent.includes("Updated 1 photos.")');
  await setSearch('90');
  await poll('document.querySelectorAll(".gallery-card").length === 1 && document.querySelector(".gallery-card strong").textContent === "Photo #90"');
  win.close(); app.quit();
  console.log('PASS: gallery shows online numbers, exact search preserves duplicates with distinct files, empty search has feedback, and synced numbers become searchable.');
}).catch(error => { console.error(error); app.exit(1); });
