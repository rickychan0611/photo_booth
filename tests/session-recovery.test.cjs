const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText, filename);
const { recoverSessionStep } = require('../electron/sessionRecovery.ts');
const { PrintFailures } = require('../electron/printFailures.ts');

// Exercise the actual app orchestration with hardware/time replaced by test doubles.
function loadFunction(file, name, context) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let found;
  function visit(node) {
    if (!found && ts.isVariableDeclaration(node) && node.name.getText(source) === name) found = node.initializer;
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) found = node;
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(found, `${name} exists`);
  const declaration = ts.isFunctionDeclaration(found) ? found.getText(source) : `const ${name} = ${found.getText(source)};`;
  const code = ts.transpileModule(`${declaration}\nglobalThis.loaded = ${name};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }
  }).outputText;
  vm.runInContext(code, context);
  return context.loaded;
}

function sessionHarness({ recording = true, fun = false, cancelReaction = false } = {}) {
  const events = [];
  const context = { console: { warn() {}, error(...args) { events.push(['error', ...args]); } }, Error, AbortController };
  const source = fs.readFileSync('src/App.tsx', 'utf8');
  for (const name of new Set(source.match(/\bset[A-Z]\w*(?=\()/g))) context[name] = () => {};
  const ref = current => ({ current });
  const layout = { id: 'strip', photoWindows: [{}, {}], photosToTake: 2 };
  let captureCalls = 0;
  let poseIndex = 0;
  Object.assign(context, {
    settings: { canonEnabled: true }, isBusy: false,
    templateLayouts: [layout], sessionRunRef: ref(0), poseAbortRef: ref(null), pendingDesignRef: ref(null),
    pendingVideoSaveRef: ref(null), confirmPrintLockRef: ref(false), modeTransitionRef: ref(false), mediaRecorderRef: ref(null), recordingReactionRef: ref(false), finalCountdownRef: ref(false),
    selectableTemplates: [layout],
    poseGuideRef: ref({
      play: async pose => { events.push(['pose', pose.id]); return 'completed'; },
      dismiss: async () => {}, stop() {}, hide() {}
    }),
    PoseRotation: class {
      current() { return { id: `pose-${poseIndex}` }; }
      finish() { poseIndex++; }
    },
    loadGuestPoseCatalog: async () => ({ poses: [] }),
    workflowForTemplate: () => ({ introMs: 10, shots: [
      { message: 'first', cameraBeforeMessageMs: 10, messageMs: 10, cameraBeforeCountdownMs: 10 },
      { message: 'second', cameraBeforeMessageMs: 10, messageMs: 10, cameraBeforeCountdownMs: 10 }
    ] }),
    normalizePhotosToTake: value => value,
    getPrimarySlot: (_layout, index) => ({ index }),
    setStep: step => events.push(['step', step]),
    setCaptureMessage: message => { if (message) events.push(['message', message]); },
    setCountdown: value => { if (value) events.push(['countdown', value]); },
    setError: error => { if (error) events.push(['guest-error', error]); },
    setCaptures: captures => events.push(['captures', captures.map(c => c.path).join(',')]),
    startCamera: async () => { events.push(['connect']); },
    startSessionRecording: async () => { context.mediaRecorderRef.current = { state: 'recording' }; },
    stopSessionRecording: () => { context.mediaRecorderRef.current = null; events.push(['recording-stopped']); },
    stopCamera: () => events.push(['camera-stopped']),
    playAudioCue: async () => {}, playAudioCueObject: async () => {}, stopAudioChannel() {}, nextPaint: async () => {},
    captureFrame: async slot => {
      captureCalls++;
      events.push(['capture', slot.index]);
      if (captureCalls === 2) throw new Error('Take picture failed (0x00008d01).');
      return { path: `shot-${slot.index}`, dataUrl: 'photo' };
    },
    printCaptures: async captures => events.push(['print', captures.map(c => c.path).join(',')]),
    delay: async ms => {
      if (ms === 4000) {
        assert.equal(context.mediaRecorderRef.current?.state, 'recording');
        events.push(['reaction', ms]);
        if (cancelReaction) context.sessionRunRef.current++;
      }
    },
    recoverSessionStep: (operation, options) => recoverSessionStep(operation, { ...options, wait: async () => {} }),
    window: { setTimeout: () => 0, photoBooth: {
      canonConnect: async () => ({ ok: true }), canonPrepareCapture: async () => {}, canonReleaseFocus: async () => {}
    } }
  });
  vm.createContext(context);
  context.runCountdown = loadFunction('src/App.tsx', 'runCountdown', context);
  const run = loadFunction('src/App.tsx', 'startSession', context);
  const finishReaction = loadFunction('src/App.tsx', 'finishSessionReaction', context);
  return { events, context, finishReaction, run: () => run('strip', { videoRecordingEnabled: recording }, 'solo', fun ? 'fun' : 'normal') };
}

test('failed capture repeats the existing instruction/countdown without losing previous shots or showing an error', async () => {
  const { events, run } = sessionHarness();
  await run();
  assert.deepEqual(events.filter(e => e[0] === 'message').map(e => e[1]), ['first', 'second', 'second']);
  assert.deepEqual(events.filter(e => e[0] === 'countdown').map(e => e[1]), [3, 2, 1, 3, 2, 1, 3, 2, 1]);
  assert.deepEqual(events.filter(e => e[0] === 'captures').map(e => e[1]), ['', 'shot-0', 'shot-0,shot-1']);
  assert.deepEqual(events.filter(e => e[0] === 'print'), [['print', 'shot-0,shot-1']]);
  assert.equal(events.filter(e => e[0] === 'connect').length, 2);
  assert.equal(events.some(e => e[0] === 'guest-error' || e[0] === 'error'), false);
  assert.deepEqual(events.filter(e => e[0] === 'step').map(e => e[1]), ['intro', 'capture']);
});

test('pose mode retries the same pose and advances only after a successful shot', async () => {
  const { events, run } = sessionHarness({ fun: true });
  await run();
  assert.deepEqual(events.filter(e => e[0] === 'pose').map(e => e[1]), ['pose-0', 'pose-1', 'pose-1']);
});

test('recording continues through printing and stops four seconds after the final result is revealed', async () => {
  const { events, run, finishReaction, context } = sessionHarness();
  await run();
  assert.equal(context.mediaRecorderRef.current.state, 'recording');
  assert.equal(context.recordingReactionRef.current, true, 'camera view begins immediately after the last shot');
  assert.equal(events.some(e => e[0] === 'reaction' || e[0] === 'recording-stopped'), false);
  await finishReaction(new AbortController().signal);
  assert.equal(context.recordingReactionRef.current, true);
  const reaction = events.findIndex(e => e[0] === 'reaction');
  assert.equal(events[reaction - 1][0], 'print');
  assert.deepEqual(events[reaction], ['reaction', 4000]);
  assert.equal(events[reaction + 1][0], 'recording-stopped');
  assert.equal(events[reaction + 2][0], 'camera-stopped');
});

test('sessions without recording do not wait four seconds; an old reaction timer cannot stop another session', async () => {
  const noVideo = sessionHarness({ recording: false });
  await noVideo.run();
  assert.equal(noVideo.events.some(e => e[0] === 'reaction'), false);
  const cancelled = sessionHarness({ cancelReaction: true });
  await cancelled.run();
  await cancelled.finishReaction(new AbortController().signal);
  assert.equal(cancelled.events.some(e => e[0] === 'recording-stopped'), false);
});

test('automatic recovery stops when the session is cancelled between attempts', async () => {
  let active = true;
  let calls = 0;
  await assert.rejects(recoverSessionStep(async () => { calls++; throw new Error('disconnected'); }, {
    isActive: () => active, onRetry() {}, wait: async () => { active = false; }
  }), { name: 'AbortError' });
  assert.equal(calls, 1);
});

test('video saving, outro and upload wait until the reaction recording is stopped', async () => {
  const events = [];
  let resolveVideo;
  const pending = new Promise(resolve => { resolveVideo = resolve; });
  const ref = current => ({ current });
  const context = vm.createContext({
    console: { log() {}, warn() {} }, Blob,
    settings: { template: { logoPath: 'logo.png' } },
    mediaRecorderRef: ref({ state: 'recording', mimeType: 'video/webm', stop() { this.onstop(); } }),
    pendingVideoResolveRef: ref(resolveVideo), pendingVideoSaveRef: ref(pending),
    pendingVideoPathRef: ref(null), pendingVideoTicketIdRef: ref(null), isUploadingSessionVideoRef: ref(false),
    recordedChunksRef: ref([new Blob(['recorded footage'])]), recordStreamRef: ref({ getTracks: () => [] }),
    recordingCleanupRef: ref(() => events.push('cleanup')), setIsSessionRecording() {},
    window: { photoBooth: {
      saveSessionVideo: async () => { events.push('save'); return { path: 'reaction.webm' }; },
      appendSessionVideoOutro: async request => { assert.equal(request.videoPath, 'reaction.webm'); events.push('outro'); return { path: 'complete.mp4' }; },
      uploadSessionVideo: async request => { assert.equal(request.videoPath, 'complete.mp4'); events.push('upload'); }
    } }
  });
  const schedule = loadFunction('src/App.tsx', 'scheduleSessionVideoOutro', context);
  const flush = loadFunction('src/App.tsx', 'flushSessionVideoUpload', context);
  const stop = loadFunction('src/App.tsx', 'stopSessionRecording', context);
  schedule('final.jpg');
  const uploaded = flush('ticket-1', context.pendingVideoSaveRef.current);
  await Promise.resolve();
  assert.deepEqual(events, []);
  stop();
  await uploaded;
  assert.deepEqual(events, ['cleanup', 'save', 'outro', 'upload']);
});

test('printer failures and thrown errors notify only admin, retain the photo, and clear after successful reprint', async () => {
  const failures = new PrintFailures();
  const notifications = [];
  let outcome = 'error';
  const context = vm.createContext({
    Error, printFailures: failures,
    printImageOnce: async () => {
      if (outcome === 'error') throw new Error('printer offline');
      return { ok: outcome === 'success', error: 'out of paper' };
    },
    adminWindow: { isDestroyed: () => false, webContents: { send: (...args) => notifications.push(args) } },
    guestWindow: { webContents: { send: () => assert.fail('Guest must never receive a print failure') } }
  });
  const print = loadFunction('electron/main.ts', 'printImage', context);
  assert.equal((await print('final.jpg', 'RX1', true)).ok, false);
  assert.equal(failures.list()[0].error, 'printer offline');
  outcome = 'failure';
  await print('other.jpg', 'RX1', true);
  assert.equal(failures.list().length, 2);
  outcome = 'success';
  await print('final.jpg', 'RX1', true);
  assert.deepEqual(failures.list().map(f => f.imagePath), ['other.jpg']);
  assert.equal(notifications.length, 3);
  context.adminWindow = null;
  outcome = 'failure';
  await print('while-admin-closed.jpg', 'RX1', true);
  assert.equal(failures.list().length, 2);
});

test('Canon USB disconnect invalidates the stale process so the next request starts a fresh connection', async () => {
  const pending = new Map();
  let killed = 0;
  let starts = 0;
  const context = vm.createContext({ Error, Map, setTimeout, clearTimeout, pending, nextId: 0, proc: null });
  context.rejectPending = error => { for (const item of pending.values()) { clearTimeout(item.timer); item.reject(error); } pending.clear(); };
  context.ensureStarted = async () => {
    if (context.proc) return;
    starts++;
    context.proc = {
      kill() { killed++; },
      stdin: { write(text) {
        const { id } = JSON.parse(text);
        queueMicrotask(() => {
          const item = pending.get(id);
          clearTimeout(item.timer); pending.delete(id);
          item.resolve(starts === 1 ? { ok: false, error: 'Download failed (0x000000c1).' } : { ok: true });
        });
      } }
    };
  };
  const request = loadFunction('electron/canon.ts', 'request', context);
  await assert.rejects(request({ cmd: 'live_frame' }, 1000), /0x000000c1/);
  assert.equal(context.proc, null);
  assert.equal(killed, 1);
  assert.equal((await request({ cmd: 'connect' }, 1000)).ok, true);
  assert.equal(starts, 2);
});
