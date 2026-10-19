'use strict';
/* EXIF timestamp parser tests — run the ACTUAL parser from public/app.js
 * (loaded in a vm sandbox with DOM stubs) against real JPEG files.
 *
 * Fixtures in test/fixtures/:
 *  - exif-datetimeoriginal.jpg : EXIF DateTimeOriginal (14:30) + IFD0 DateTime (14:31)
 *  - ifd0-datetime-only.jpg    : IFD0 DateTime only (14:31), no ExifIFD
 *  - real-photo.jpg            : real phone photo, EXIF DateTimeOriginal 2026:06:27 11:50:04
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const L = require('../public/lib.js');

function loadApp() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  const sandbox = {
    window: {},
    document: { addEventListener: function () {}, getElementById: function () { return null; } },
    localStorage: { getItem: function () { return null; }, setItem: function () {} },
    console: console
  };
  sandbox.window.DPLib = L;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'app.js' });
  assert(sandbox.window.DPTest, 'DPTest hook must be exposed by app.js');
  return sandbox.window.DPTest;
}

// Minimal File-like: app.js calls file.arrayBuffer() and reads file.lastModified.
function fileOf(buf, lastModified) {
  return {
    arrayBuffer: async function () { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); },
    lastModified: lastModified
  };
}

(async function () {
  const T = loadApp();
  const fx = (n) => fs.readFileSync(path.join(__dirname, 'fixtures', n));
  let n = 0;
  const ok = (name, cond) => { n++; assert(cond, 'FAIL: ' + name); console.log('ok -', name); };

  // 1. DateTimeOriginal preferred over IFD0 DateTime
  const iso1 = await T.exifDateTime(fileOf(fx('exif-datetimeoriginal.jpg')));
  ok('EXIF DateTimeOriginal preferred (got ' + iso1 + ')', iso1 === '2026-10-15T14:30:00');

  // 2. IFD0 DateTime fallback when no ExifIFD
  const iso2 = await T.exifDateTime(fileOf(fx('ifd0-datetime-only.jpg')));
  ok('IFD0 DateTime fallback (got ' + iso2 + ')', iso2 === '2026-10-15T14:31:00');

  // 3. Real phone photo
  const iso3 = await T.exifDateTime(fileOf(fx('real-photo.jpg')));
  ok('real phone photo EXIF (got ' + iso3 + ')', iso3 === '2026-06-27T11:50:04');

  // 4. PNG has no EXIF -> null, and fileTimestamp falls back to the file date, labeled honestly
  const png = fs.readFileSync(path.join(__dirname, '..', 'public', 'icons', 'icon-192.png'));
  const iso4 = await T.exifDateTime(fileOf(png, 1700000000000));
  ok('PNG returns null (no EXIF)', iso4 === null);
  const ts = T.fileTimestamp(fileOf(png, 1700000000000), iso4);
  ok('fallback source labeled "file date"', ts.source === 'file date');
  ok('fallback timestamp matches file mtime', ts.iso === new Date(1700000000000).toISOString());

  // 5. Garbage input never throws
  const iso5 = await T.exifDateTime(fileOf(Buffer.from('not a jpeg at all')));
  ok('garbage input returns null', iso5 === null);
  const iso6 = await T.exifDateTime(fileOf(Buffer.alloc(0)));
  ok('empty input returns null', iso6 === null);

  console.log('\nAll ' + n + ' EXIF tests passed.');
})().catch(function (e) { console.error('FAIL:', e && e.message || e); process.exit(1); });
