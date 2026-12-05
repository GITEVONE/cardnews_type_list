import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFromFile, buildOutputs, validateAndNormalize } from './build.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function runTest(name, fn) {
  fn();
  console.log(`PASS: ${name}`);
}

runTest('actual data/cardnews-types.json builds all 5 files with expected 6 Korean names', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cardnews-types-test-'));
  try {
    const result = buildFromFile({
      inputPath: path.join(ROOT_DIR, 'data', 'cardnews-types.json'),
      outDir: tempDir,
      generatedAt: '2026-12-05T00:00:00.000Z',
    });

    assert.equal(result.enabledCount, 6);
    const expectedFiles = [
      'cardnews-types.json',
      'cardnews-types.all.json',
      'cardnews-type-names.json',
      '.nojekyll',
      'index.html',
    ];
    for (const file of expectedFiles) {
      assert.ok(fs.existsSync(path.join(tempDir, file)), `${file} should exist`);
    }

    const expectedNames = [
      '일러스트형',
      '사진·에디토리얼형',
      '손그림형',
      '타이포그래피형',
      '프리미엄·브랜드형',
      '인포그래픽형',
    ];

    const published = JSON.parse(fs.readFileSync(path.join(tempDir, 'cardnews-types.json'), 'utf8'));
    assert.equal(published.version, 1);
    assert.equal(published.count, 6);
    assert.deepEqual(published.names, expectedNames);
    assert.deepEqual(published.items.map((item) => item.name), expectedNames);

    const namesOnly = JSON.parse(fs.readFileSync(path.join(tempDir, 'cardnews-type-names.json'), 'utf8'));
    assert.deepEqual(namesOnly, expectedNames);

    const all = JSON.parse(fs.readFileSync(path.join(tempDir, 'cardnews-types.all.json'), 'utf8'));
    assert.equal(all.totalCount, 6);
    assert.equal(all.enabledCount, 6);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

runTest('enabled: false excludes item from published JSONs while keeping it in .all.json', () => {
  const normalized = validateAndNormalize({
    version: 1,
    items: [
      { id: 'illustration', name: '일러스트형', enabled: true, order: 1 },
      { id: 'hand_drawing', name: '손그림형', enabled: false, order: 2 },
      { id: 'infographic', name: '인포그래픽형', enabled: true, order: 3 },
    ],
  });

  const outputs = buildOutputs(normalized, '2026-12-05T00:00:00.000Z');
  const published = JSON.parse(outputs['cardnews-types.json']);
  const namesOnly = JSON.parse(outputs['cardnews-type-names.json']);
  const all = JSON.parse(outputs['cardnews-types.all.json']);

  assert.equal(published.count, 2);
  assert.deepEqual(published.names, ['일러스트형', '인포그래픽형']);
  assert.deepEqual(published.items.map((i) => i.id), ['illustration', 'infographic']);
  assert.deepEqual(namesOnly, ['일러스트형', '인포그래픽형']);

  assert.equal(all.totalCount, 3);
  assert.equal(all.enabledCount, 2);
  assert.equal(all.items[1].enabled, false);
});

runTest('order sorting and omitted order default with stable tie-breaking', () => {
  const normalized = validateAndNormalize({
    version: 1,
    items: [
      { id: 'c_item', name: '셋째', enabled: true, order: 10 },
      { id: 'a_item', name: '첫째', enabled: true }, // defaults to 2
      { id: 'b_item', name: '둘째', enabled: true, order: 2 },
      { id: 'zero_item', name: '영번', enabled: true, order: 0 },
    ],
  });

  assert.deepEqual(
    normalized.items.map((i) => ({ id: i.id, order: i.order })),
    [
      { id: 'zero_item', order: 0 },
      { id: 'a_item', order: 2 },
      { id: 'b_item', order: 2 },
      { id: 'c_item', order: 10 },
    ],
  );
});

runTest('validation rejects invalid structures, duplicates, bad types, and unknown fields', () => {
  const invalidCases = [
    {
      label: 'duplicate id',
      data: {
        version: 1,
        items: [
          { id: 'dup', name: '하나', enabled: true },
          { id: 'dup', name: '둘', enabled: true },
        ],
      },
    },
    {
      label: 'duplicate name',
      data: {
        version: 1,
        items: [
          { id: 'one', name: '중복이름', enabled: true },
          { id: 'two', name: '중복이름', enabled: false },
        ],
      },
    },
    {
      label: 'empty name',
      data: {
        version: 1,
        items: [{ id: 'one', name: '   ', enabled: true }],
      },
    },
    {
      label: 'invalid id with spaces/Korean/uppercase',
      data: {
        version: 1,
        items: [{ id: 'Invalid 한글', name: '테스트', enabled: true }],
      },
    },
    {
      label: 'non-boolean enabled',
      data: {
        version: 1,
        items: [{ id: 'one', name: '테스트', enabled: 'true' }],
      },
    },
    {
      label: 'non-numeric order',
      data: {
        version: 1,
        items: [{ id: 'one', name: '테스트', enabled: true, order: '1' }],
      },
    },
    {
      label: 'unknown item field',
      data: {
        version: 1,
        items: [{ id: 'one', name: '테스트', enabled: true, extra: 123 }],
      },
    },
    {
      label: 'unknown root field',
      data: {
        version: 1,
        items: [],
        extraRoot: true,
      },
    },
  ];

  for (const testCase of invalidCases) {
    assert.throws(
      () => validateAndNormalize(testCase.data),
      /유효성 검증 실패/,
      `Expected validation error for: ${testCase.label}`,
    );
  }
});

runTest('HTML special characters in name are escaped in index.html', () => {
  const normalized = validateAndNormalize({
    version: 1,
    items: [
      { id: 'xss_test', name: '<script>alert("x")</script> & \'quote\'', enabled: true, order: 1 },
    ],
  });

  const outputs = buildOutputs(normalized, '2026-12-05T00:00:00.000Z');
  const html = outputs['index.html'];

  assert.ok(!html.includes('<script>alert("x")</script>'), 'raw <script> tag must not appear');
  assert.ok(
    html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;quote&#39;'),
    'escaped HTML entities must appear in index.html',
  );
});

console.log('All tests passed.');

