import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const ROOT_ALLOWED_KEYS = new Set(['$schema', 'version', 'items']);
const ITEM_ALLOWED_KEYS = new Set(['id', 'name', 'enabled', 'order']);
const ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validate raw card-news type configuration and return normalized, sorted data.
 */
export function validateAndNormalize(rawData) {
  const errors = [];

  if (!isPlainObject(rawData)) {
    throw new Error('루트 데이터는 JSON 객체여야 합니다.');
  }

  for (const key of Object.keys(rawData)) {
    if (!ROOT_ALLOWED_KEYS.has(key)) {
      errors.push(`허용되지 않은 루트 필드입니다: "${key}"`);
    }
  }

  if (rawData.$schema !== undefined && typeof rawData.$schema !== 'string') {
    errors.push('"$schema" 필드는 문자열이어야 합니다.');
  }

  if (!Number.isInteger(rawData.version) || rawData.version < 1) {
    errors.push('"version" 필드는 1 이상의 정수여야 합니다.');
  }

  if (!Array.isArray(rawData.items)) {
    errors.push('"items" 필드는 배열이어야 합니다.');
  }

  if (errors.length > 0 && !Array.isArray(rawData.items)) {
    throw new Error(`유효성 검증 실패:\n- ${errors.join('\n- ')}`);
  }

  const seenIds = new Set();
  const seenNames = new Set();
  const stagedItems = [];

  for (let i = 0; i < rawData.items.length; i += 1) {
    const item = rawData.items[i];
    const prefix = `items[${i}]`;

    if (!isPlainObject(item)) {
      errors.push(`${prefix}: 각 항목은 JSON 객체여야 합니다.`);
      continue;
    }

    for (const key of Object.keys(item)) {
      if (!ITEM_ALLOWED_KEYS.has(key)) {
        errors.push(`${prefix}: 허용되지 않은 필드입니다: "${key}"`);
      }
    }

    let validId = false;
    if (typeof item.id !== 'string' || item.id.trim() !== item.id || !ID_PATTERN.test(item.id)) {
      errors.push(`${prefix}.id: 영문 소문자/숫자로 시작하는 [a-z0-9_-] 형식이어야 하며 앞뒤 공백이 없어야 합니다.`);
    } else if (seenIds.has(item.id)) {
      errors.push(`${prefix}.id: 중복된 id입니다 ("${item.id}").`);
    } else {
      seenIds.add(item.id);
      validId = true;
    }

    let validName = false;
    if (typeof item.name !== 'string' || item.name.trim().length === 0 || item.name.trim() !== item.name) {
      errors.push(`${prefix}.name: 비어 있지 않은 문자열이어야 하며 앞뒤 공백이 없어야 합니다.`);
    } else if (seenNames.has(item.name)) {
      errors.push(`${prefix}.name: 중복된 명칭입니다 ("${item.name}").`);
    } else {
      seenNames.add(item.name);
      validName = true;
    }

    if (typeof item.enabled !== 'boolean') {
      errors.push(`${prefix}.enabled: boolean(true 또는 false)이어야 합니다.`);
    }

    let normalizedOrder = i + 1;
    if (item.order !== undefined) {
      if (typeof item.order !== 'number' || !Number.isFinite(item.order)) {
        errors.push(`${prefix}.order: 유한한 숫자여야 합니다.`);
      } else {
        normalizedOrder = item.order;
      }
    }

    if (validId && validName && typeof item.enabled === 'boolean' && (item.order === undefined || (typeof item.order === 'number' && Number.isFinite(item.order)))) {
      stagedItems.push({
        id: item.id,
        name: item.name,
        enabled: item.enabled,
        order: normalizedOrder,
        _index: i,
      });
    }
  }

  if (errors.length > 0) {
    throw new Error(`유효성 검증 실패:\n- ${errors.join('\n- ')}`);
  }

  stagedItems.sort((a, b) => (a.order - b.order) || (a._index - b._index));

  const items = stagedItems.map(({ _index, ...rest }) => rest);
  return {
    version: rawData.version,
    items,
  };
}

function renderIndexHtml({ version, generatedAt, allItems, enabledItems }) {
  const rowsHtml = allItems.length === 0
    ? '<tr><td colspan="4" class="empty">등록된 유형이 없습니다.</td></tr>'
    : allItems
        .map((item) => {
          const badgeClass = item.enabled ? 'badge-public' : 'badge-private';
          const badgeLabel = item.enabled ? '공개' : '비공개';
          return [
            '        <tr>',
            `          <td>${escapeHtml(item.order)}</td>`,
            `          <td><strong>${escapeHtml(item.name)}</strong></td>`,
            `          <td><code>${escapeHtml(item.id)}</code></td>`,
            `          <td><span class="badge ${badgeClass}">${badgeLabel}</span></td>`,
            '        </tr>',
          ].join('\n');
        })
        .join('\n');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>카드뉴스 디자인 유형 목록 JSON</title>
  <style>
    :root { color-scheme: light; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif; }
    body { margin: 0; padding: 32px 16px; background: #f8fafc; color: #0f172a; }
    main { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06); }
    h1 { margin: 0 0 8px; font-size: 1.5rem; }
    p.meta { margin: 0 0 20px; color: #475569; font-size: 0.92rem; }
    h2 { margin: 24px 0 10px; font-size: 1.1rem; }
    ul.endpoints { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
    ul.endpoints li { padding: 10px 12px; background: #f1f5f9; border-radius: 8px; font-size: 0.94rem; }
    ul.endpoints a { color: #0369a1; font-weight: 600; text-decoration: none; }
    ul.endpoints a:hover { text-decoration: underline; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 0.94rem; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f8fafc; color: #334155; font-weight: 600; }
    td.empty { text-align: center; color: #64748b; padding: 24px; }
    code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.88em; }
    .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 0.82rem; font-weight: 600; }
    .badge-public { background: #dcfce7; color: #166534; }
    .badge-private { background: #e2e8f0; color: #475569; }
  </style>
</head>
<body>
  <main>
    <h1>카드뉴스 디자인 유형 목록</h1>
    <p class="meta">버전: ${escapeHtml(version)} · 전체 ${escapeHtml(allItems.length)}개 중 공개 ${escapeHtml(enabledItems.length)}개 · 생성 시각(UTC): ${escapeHtml(generatedAt)}</p>

    <h2>제공 JSON 엔드포인트</h2>
    <ul class="endpoints">
      <li><a href="./cardnews-types.json">./cardnews-types.json</a> — 공개(<code>enabled: true</code>) 항목 상세 목록 및 명칭 배열</li>
      <li><a href="./cardnews-type-names.json">./cardnews-type-names.json</a> — 공개(<code>enabled: true</code>) 명칭 문자열 배열</li>
      <li><a href="./cardnews-types.all.json">./cardnews-types.all.json</a> — 공개/비공개 전체 항목 목록</li>
    </ul>

    <h2>전체 항목 현황</h2>
    <table>
      <thead>
        <tr>
          <th>순서</th>
          <th>명칭</th>
          <th>ID</th>
          <th>공개 여부</th>
        </tr>
      </thead>
      <tbody>
${rowsHtml}
      </tbody>
    </table>
  </main>
</body>
</html>
`;
}

/**
 * Build static JSON payloads and status HTML from normalized data.
 */
export function buildOutputs(normalizedData, generatedAt = new Date().toISOString()) {
  const { version, items } = normalizedData;
  const enabledItems = items.filter((item) => item.enabled);
  const enabledNames = enabledItems.map((item) => item.name);

  const publishedPayload = {
    version,
    generatedAt,
    count: enabledItems.length,
    items: enabledItems,
    names: enabledNames,
  };

  const allPayload = {
    version,
    generatedAt,
    totalCount: items.length,
    enabledCount: enabledItems.length,
    items,
  };

  const html = renderIndexHtml({
    version,
    generatedAt,
    allItems: items,
    enabledItems,
  });

  return {
    'cardnews-types.json': `${JSON.stringify(publishedPayload, null, 2)}\n`,
    'cardnews-types.all.json': `${JSON.stringify(allPayload, null, 2)}\n`,
    'cardnews-type-names.json': `${JSON.stringify(enabledNames, null, 2)}\n`,
    '.nojekyll': '',
    'index.html': html,
  };
}

/**
 * Read, validate, and optionally write build outputs for a JSON source file.
 */
export function buildFromFile({
  inputPath = path.join(ROOT_DIR, 'data', 'cardnews-types.json'),
  outDir = path.join(ROOT_DIR, 'dist'),
  validateOnly = false,
  generatedAt = new Date().toISOString(),
} = {}) {
  const rawText = fs.readFileSync(inputPath, 'utf8');
  let rawData;
  try {
    rawData = JSON.parse(rawText);
  } catch (err) {
    throw new Error(`JSON 파싱 오류 (${inputPath}): ${err.message}`);
  }

  const normalized = validateAndNormalize(rawData);
  const enabledCount = normalized.items.filter((item) => item.enabled).length;

  if (enabledCount === 0) {
    console.warn('[경고] 공개(enabled: true) 상태인 항목이 0개입니다.');
  }

  if (validateOnly) {
    return { normalized, enabledCount, files: [] };
  }

  const outputs = buildOutputs(normalized, generatedAt);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const writtenFiles = [];
  for (const [filename, content] of Object.entries(outputs)) {
    const targetPath = path.join(outDir, filename);
    fs.writeFileSync(targetPath, content, 'utf8');
    writtenFiles.push(targetPath);
  }

  return { normalized, enabledCount, files: writtenFiles };
}

function parseCliArgs(argv) {
  const options = {
    inputPath: path.join(ROOT_DIR, 'data', 'cardnews-types.json'),
    outDir: path.join(ROOT_DIR, 'dist'),
    validateOnly: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--validate-only') {
      options.validateOnly = true;
    } else if (arg === '--input') {
      if (i + 1 >= argv.length) throw new Error('--input 옵션에 경로가 필요합니다.');
      options.inputPath = path.resolve(argv[++i]);
    } else if (arg === '--out') {
      if (i + 1 >= argv.length) throw new Error('--out 옵션에 경로가 필요합니다.');
      options.outDir = path.resolve(argv[++i]);
    } else {
      throw new Error(`알 수 없는 옵션입니다: ${arg}`);
    }
  }

  return options;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const options = parseCliArgs(process.argv.slice(2));
    const result = buildFromFile(options);
    if (options.validateOnly) {
      console.log(`유효성 검증 완료: 전체 ${result.normalized.items.length}개 중 공개 ${result.enabledCount}개`);
    } else {
      console.log(`빌드 완료 (${options.outDir}): 전체 ${result.normalized.items.length}개 중 공개 ${result.enabledCount}개, 파일 ${result.files.length}개 생성`);
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

