const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText, filename);
const { galleryPhotoLabel, searchGalleryPhotos, duplicatePhotoNumbers } = require('../src/galleryPhotos.ts');
const { recoverGalleryNumbers } = require('../electron/galleryNumbers.ts');

const photo = (name, photoNumber, extra = {}) => ({ name, path: name, type: 'final', createdAt: '2026-12-08T20:00:00Z', photoNumber, ...extra });

test('online numbers override filenames; exact number search retains every duplicate', () => {
  const photos = [photo('001.png', 12), photo('002.png', 112), photo('003.png', 12), photo('012.png', 88)];
  assert.equal(galleryPhotoLabel(photos[0]), 'Photo #12');
  for (const query of ['12', '#12', 'Photo #12', '0012']) {
    assert.deepEqual(searchGalleryPhotos(photos, query).map(p => p.name), ['001.png', '003.png']);
  }
  assert.deepEqual([...duplicatePhotoNumbers(photos)], [12]);
  assert.deepEqual(searchGalleryPhotos(photos, '999'), []);
  assert.deepEqual(searchGalleryPhotos(photos, ''), photos);
  assert.deepEqual(searchGalleryPhotos(photos, '003.png'), [photos[2]]);
  const offline = photo('005.png');
  assert.equal(galleryPhotoLabel(offline), 'Local #005');
  assert.deepEqual(searchGalleryPhotos([offline], '5'), [offline]);
});

test('older photos use their own gallery links, preserve duplicate numbers, and cache shared links', async () => {
  const photos = [
    photo('a.png', undefined, { galleryUrl: 'https://example.test/gallery/a' }),
    photo('b.png', undefined, { galleryUrl: 'https://example.test/gallery/a' }),
    photo('c.png', undefined, { galleryUrl: 'https://example.test/gallery/b' }),
    photo('d.png', 90, { galleryUrl: 'https://example.test/gallery/already-known' })
  ];
  const reads = [], saved = [];
  const result = await recoverGalleryNumbers(photos, async url => {
    reads.push(url);
    return { ticket: { queueNumber: 12 }, event: { id: url.endsWith('/a') ? 'event-a' : 'event-b' } };
  }, async (file, identity) => saved.push({ file, ...identity }));
  assert.deepEqual(result, { updated: 3, unresolved: 0 });
  assert.equal(reads.length, 2);
  assert.equal(saved.length, 3);
  assert.equal(saved[0].photoNumber, saved[2].photoNumber);
  assert.notEqual(saved[0].eventId, saved[2].eventId);
});

test('missing links, offline galleries, invalid responses, and mismatched events are never guessed', async () => {
  const photos = [photo('12.png'),
    photo('13.png', undefined, { galleryUrl: 'https://example.test/gallery/offline' }),
    photo('14.png', undefined, { galleryUrl: 'https://example.test/gallery/invalid' }),
    photo('15.png', undefined, { galleryUrl: 'https://example.test/gallery/wrong-event', eventId: 'expected' })];
  const result = await recoverGalleryNumbers(photos, async url => {
    if (url.endsWith('/offline')) throw Error('offline');
    if (url.endsWith('/invalid')) return { ticket: { queueNumber: '12' } };
    return { ticket: { queueNumber: 12 }, event: { id: 'other-event' } };
  }, async () => assert.fail('Unknown photo must not be relabeled'));
  assert.deepEqual(result, { updated: 0, unresolved: 4 });
});

function loadFunction(name, context) {
  const source = ts.createSourceFile('main.ts', fs.readFileSync('electron/main.ts', 'utf8'), ts.ScriptTarget.Latest, true);
  const node = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === name);
  assert.ok(node, name);
  vm.runInContext(ts.transpileModule(`${node.getText(source)}\nglobalThis.loaded = ${name};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 }
  }).outputText, context);
  return context.loaded;
}

test('photo identity survives save, concurrent phone/upload updates, and gallery reload', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-number-test-'));
  try {
    fs.mkdirSync(path.join(folder, 'finals', 'thumbs'), { recursive: true });
    fs.mkdirSync(path.join(folder, 'originals'), { recursive: true });
    const file = path.join(folder, 'finals', '001.png');
    fs.writeFileSync(file, 'test image');
    const context = vm.createContext({ fs: fs.promises, path, os,
      photoMetadataUpdates: new Map(), normalizePrinterName: v => v,
      readSettings: async () => ({ eventFolder: folder }), ensureEventFolders: async () => {},
      fileExists: async file => fs.existsSync(file)
    });
    const write = loadFunction('writePhotoMetadata', context);
    const update = loadFunction('updatePhotoMetadata', context);
    loadFunction('readFinalMetadata', context);
    const list = loadFunction('listGallery', context);
    await write(file, { kind: 'final', photoNumber: 77, eventId: 'event', ticketId: 'ticket', paperSize: '4x6' });
    await Promise.all([
      update(file, { phoneNumber: '6045550123' }),
      update(file, { galleryUrl: 'https://example.test/gallery/session' }),
      update(file, { photoNumber: 12 })
    ]);
    const gallery = await list();
    assert.equal(gallery.finals[0].photoNumber, 12);
    assert.equal(gallery.finals[0].name, '001.png');
    assert.equal(gallery.finals[0].eventId, 'event');
    assert.equal(gallery.finals[0].ticketId, 'ticket');
    assert.equal(gallery.finals[0].phoneNumber, '6045550123');
    assert.equal(gallery.finals[0].galleryUrl, 'https://example.test/gallery/session');
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});
