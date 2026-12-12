// Run with: electron tests/session-recording-electron.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setPath('userData', path.resolve('.cache', 'session-recording-qa'));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
  const code = ts.transpileModule(fs.readFileSync('src/sessionRecording.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  await win.loadURL('data:text/html,<html><body></body></html>');
  await win.webContents.executeJavaScript(`var exports = {}; ${code}; void 0;`);
  const result = await win.webContents.executeJavaScript(`(async () => {
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const source = color => {
      const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 360;
      const context = canvas.getContext('2d');
      const paint = () => { context.fillStyle = color; context.fillRect(0, 0, 240, 360); };
      paint();
      const timer = setInterval(paint, 40);
      return { canvas, stream: canvas.captureStream(24), timer };
    };
    const display = source('blue'), camera = source('red'), replacement = source('lime');
    let currentCamera = camera.stream, countdown = false, reaction = false, resultImage = '', cameraReads = 0;
    const output = await exports.createSessionRecordingStream({
      displayStream: display.stream, width: 240, height: 360,
      isFinalCountdown: () => countdown,
      getCameraStream: () => { cameraReads++; return currentCamera; }, isReaction: () => reaction,
      resultSize: { width: 1800, height: 1200 },
      getResultImage: () => resultImage,
      drawCameraFrame: video => {
        const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 360;
        canvas.getContext('2d').drawImage(video, 0, 0, 240, 360); return canvas;
      }
    });
    const video = document.createElement('video'); video.muted = true; video.srcObject = output.stream; await video.play();
    const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 360;
    const context = canvas.getContext('2d');
    const sample = (x, y) => { context.drawImage(video, 0, 0); return Array.from(context.getImageData(x, y, 1, 1).data).slice(0, 3); };
    const waitForColor = async (x, y, expected) => {
      for (let attempt = 0; attempt < 80; attempt++) {
        const actual = sample(x, y);
        if (actual.every((value, index) => Math.abs(value - expected[index]) <= 3)) return actual;
        await wait(50);
      }
      throw new Error('Video frame did not reach the expected color: ' + sample(x, y));
    };
    const screenBefore = await waitForColor(100, 100, [0, 0, 255]);
    const cameraReadsBeforeReaction = cameraReads;
    const recordingFrameRate = output.stream.getVideoTracks()[0].getSettings().frameRate;
    countdown = true;
    await wait(500);
    const countdownScreen = sample(100, 100);
    // Simulate the camera briefly dropping out at the shutter.
    currentCamera = null;
    reaction = true;
    const guests = await waitForColor(100, 100, [255, 0, 0]), loadingInset = sample(220, 330);
    const displayReleasedAtReaction = display.stream.getTracks().every(track => track.readyState === 'ended');
    currentCamera = camera.stream;
    const aboveLandscape = sample(210, 215);
    const wideLoading = sample(70, 250);
    const landscape = document.createElement('canvas');
    landscape.width = 300; landscape.height = 200;
    const landscapeContext = landscape.getContext('2d');
    landscapeContext.fillStyle = 'yellow'; landscapeContext.fillRect(0, 0, 300, 200);
    resultImage = landscape.toDataURL();
    const wideResult = await waitForColor(70, 250, [255, 255, 0]);
    const aboveResult = sample(210, 215);
    const photo = document.createElement('canvas'); photo.width = 200; photo.height = 600;
    const photoContext = photo.getContext('2d');
    photoContext.fillStyle = 'yellow'; photoContext.fillRect(0, 0, 200, 600);
    photoContext.fillStyle = 'cyan'; photoContext.fillRect(0, 500, 200, 100);
    resultImage = photo.toDataURL();
    const resultTop = await waitForColor(200, 210, [255, 255, 0]), resultBottom = sample(200, 340);
    const enlargedInset = sample(200, 200);
    currentCamera = replacement.stream;
    const reconnectedGuests = await waitForColor(100, 100, [0, 255, 0]);
    output.cleanup();
    const displayEnded = display.stream.getTracks().every(track => track.readyState === 'ended');
    const outputEnded = output.stream.getTracks().every(track => track.readyState === 'ended');
    const cameraStillLive = replacement.stream.getTracks().every(track => track.readyState === 'live');
    for (const item of [display, camera, replacement]) { clearInterval(item.timer); item.stream.getTracks().forEach(track => track.stop()); }
    video.pause(); video.srcObject = null;
    return { countdownScreen, wideLoading, wideResult, aboveResult, aboveLandscape, screenBefore, guests, loadingInset, resultTop, resultBottom, enlargedInset, reconnectedGuests, displayEnded, outputEnded, cameraStillLive, cameraReadsBeforeReaction, recordingFrameRate, displayReleasedAtReaction };
  })()`);
  const matches = (actual, expected) => assert.ok(actual.every((value, index) => Math.abs(value - expected[index]) <= 3), `${actual} should match ${expected} within video color conversion tolerance`);
  matches(result.countdownScreen, [0, 0, 255]);
  matches(result.screenBefore, [0, 0, 255]);
  assert.equal(result.cameraReadsBeforeReaction, 0, 'screen recording does not start a second camera playback');
  assert.equal(result.recordingFrameRate, 15, 'recording frame rate is bounded for low-end laptops');
  assert.ok(result.displayReleasedAtReaction, 'unused screen capture stops at reaction');
  matches(result.wideLoading, [230, 0, 0]);
  matches(result.wideResult, [255, 255, 0]);
  matches(result.aboveResult, [255, 0, 0]);
  matches(result.aboveLandscape, [255, 0, 0]);
  matches(result.guests, [255, 0, 0]);
  matches(result.loadingInset, [230, 0, 0]);
  matches(result.resultTop, [255, 255, 0]);
  matches(result.resultBottom, [0, 255, 255]);
  matches(result.enlargedInset, [255, 255, 0]);
  matches(result.reconnectedGuests, [0, 255, 0]);
  assert.ok(result.displayEnded && result.outputEnded && result.cameraStillLive);
  console.log('PASS: guest camera replaces screen, loading inset hides the screen, larger result preserves the full image, camera reconnects, and owned tracks are cleaned up.');
  win.close(); app.quit();
}).catch(error => { console.error(error); app.exit(1); });
