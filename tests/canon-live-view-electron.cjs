// Run with: electron tests/canon-live-view-electron.cjs (no camera required).
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setPath('userData', path.resolve('.cache', 'canon-live-view-qa'));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
  const source = fs.readFileSync('src/App.tsx', 'utf8');
  const start = source.indexOf('const decodeImage =');
  const end = source.indexOf('\nfunction formatPhoneNumber', start);
  assert.ok(start >= 0 && end > start);
  const code = ts.transpileModule(source.slice(start, end), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 }
  }).outputText;
  await win.loadURL('data:text/html,<html><body></body></html>');
  const result = await win.webContents.executeJavaScript(`(async () => {
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    ${code}
    const canvas = document.createElement('canvas');
    canvas.width = 160; canvas.height = 120;
    const ctx = canvas.getContext('2d');
    const jpeg = color => { ctx.fillStyle = color; ctx.fillRect(0, 0, 160, 120); return canvas.toDataURL('image/jpeg'); };
    const red = jpeg('red'), green = jpeg('lime');
    let calls = 0, active = 0, maxActive = 0;
    window.photoBooth = {
      canonConnect: async () => ({ ok: true }),
      canonLiveFrame: async () => {
        calls++; active++; maxActive = Math.max(maxActive, active);
        await delay(15); active--;
        // Also exercise the camera-not-ready path without ending the preview.
        return calls === 2 ? '' : calls < 4 ? red : green;
      }
    };
    const controller = new AbortController();
    const stream = await openCanonLiveViewStream(controller.signal);
    const video = document.createElement('video');
    video.muted = true; video.srcObject = stream; await video.play();
    const sample = () => { ctx.drawImage(video, 0, 0); return [...ctx.getImageData(80, 60, 1, 1).data]; };
    let changed = false;
    for (let i = 0; i < 80; i++) {
      const pixel = sample();
      if (pixel[1] > 220 && pixel[0] < 30) { changed = true; break; }
      await delay(25);
    }
    controller.abort();
    await delay(100);
    const stopped = stream.getTracks().every(track => track.readyState === 'ended');
    const finalCalls = calls;
    await delay(100);
    video.pause(); video.srcObject = null;
    return { changed, stopped, maxActive, callsStopped: calls === finalCalls };
  })()`);
  assert.ok(result.changed, 'new USB frames reach the video after an empty frame');
  assert.equal(result.maxActive, 1, 'USB frame requests never build a queue');
  assert.ok(result.stopped && result.callsStopped, 'aborting releases the preview and stops USB requests');
  console.log('PASS: Canon USB frames update the real video, empty frames recover, requests stay sequential, and cancellation stops capture.');
  win.close(); app.quit();
}).catch(error => { console.error(error); app.exit(1); });
