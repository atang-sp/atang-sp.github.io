#!/usr/bin/env node
/**
 * Sync & sanitize recent releases from the private source repository into
 * either stdout summary or a draft milestone Markdown file for human review.
 *
 * Usage:
 *   node scripts/sync-releases.mjs [--repo owner/name] [--limit 20] [--since web-v1.7.323] [--write-draft]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
function getFlag(name, fallback) {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return fallback;
  return args[idx + 1];
}

const repo = getFlag('--repo', 'atang-sp/novel-mvp');
const limit = Math.max(1, Math.min(100, Number(getFlag('--limit', '20')) || 20));
const sinceTag = getFlag('--since', '');
const writeDraft = args.includes('--write-draft');

// Releases whose titles indicate pure internal engineering/ops work
const SKIP_TITLE_RE = /(?:ci\/deploy|runner|dockerfile|eslint|husky|workflow|billing.?audit|rpc|postgrest|telemetry|monitoring|admin|后台统计|后台排查|密钥诊断|离线测试|构建加固)/i;

// Denylist patterns stripped/redacted from public-facing summaries
const REDACT_PATTERNS = [
  /https?:\/\/github\.com\/[^\s)]+/gi,
  /PR\s*#\d+/gi,
  /#\d{2,5}\b/g,
  /`?(?:src|supabase|scripts|tests|mobile)\/[^\s`)]+`?/gi,
  /`?public\.[a-z0-9_]+`?/gi,
  /\b(?:deepseek|grok|glm-[\d.]+|opencode|ai-gateway|token-pass|supabase|pgrst\d*|sbp_[a-z0-9]+|gho_[a-z0-9]+)\b/gi,
  /\/admin\/[^\s)]*/gi,
  /\b[0-9a-f]{7,40}\b/g,
];

function sanitizeText(input) {
  let out = String(input || '').replace(/\r\n/g, '\n').trim();
  for (const re of REDACT_PATTERNS) {
    out = out.replace(re, '');
  }
  return out
    .replace(/\(\s*\)/g, '')
    .replace(/（\s*）/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parseVersionTuple(tag) {
  const m = /^web-v(\d+)\.(\d+)\.(\d+)$/.exec(tag || '');
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function isNewerThan(tag, baseTag) {
  if (!baseTag) return true;
  const a = parseVersionTuple(tag);
  const b = parseVersionTuple(baseTag);
  if (!a || !b) return tag !== baseTag;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function extractFirstSummaryLine(body) {
  const lines = String(body || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('<!--') && !l.startsWith('|'));
  const candidate = (lines[0] || '').replace(/^[-*]\s*/, '').replace(/\*\*/g, '');
  return sanitizeText(candidate).slice(0, 140);
}

function main() {
  let raw;
  try {
    raw = execFileSync(
      'gh',
      ['api', `repos/${repo}/releases?per_page=${limit}`],
      { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 },
    );
  } catch (err) {
    console.error('Failed to query GitHub releases via gh CLI:', err.message);
    process.exit(1);
  }

  const releases = JSON.parse(raw);
  const filtered = releases
    .filter((r) => /^web-v\d+\.\d+\.\d+$/.test(r.tag_name || ''))
    .filter((r) => isNewerThan(r.tag_name, sinceTag))
    .filter((r) => !SKIP_TITLE_RE.test(r.name || ''));

  if (filtered.length === 0) {
    console.log('No new user-facing web releases matched the filter.');
    return;
  }

  const items = filtered.map((r) => {
    const version = r.tag_name.replace(/^web-/, '');
    const date = (r.published_at || new Date().toISOString()).slice(0, 10);
    const title = sanitizeText(String(r.name || '').replace(/^窈歌 AI Web\s*·\s*/, '').replace(/^web-v[\d.]+\s*·\s*/, ''));
    const summary = extractFirstSummaryLine(r.body);
    return { version, date, title, summary };
  });

  const newest = items[0];
  const oldest = items[items.length - 1];
  const versionRange = newest.version === oldest.version
    ? newest.version
    : `${oldest.version} – ${newest.version}`;

  const mdLines = [
    '---',
    `title: 阶段更新摘要（${versionRange}）`,
    `versionRange: ${versionRange}`,
    `date: ${newest.date}`,
    `summary: 自动汇总自 ${versionRange} 期间面向创作者的重点更新（发布前请人工润色与复核脱敏）。`,
    'tags:',
    '  - 阶段汇总',
    'featured: false',
    'draft: true',
    'highlights:',
    ...items.slice(0, 4).map((it) => `  - ${it.title}`),
    '---',
    '',
    '以下内容由 `scripts/sync-releases.mjs` 自动采集并初步脱敏，请人工润色后再将 `draft` 改为 `false`：',
    '（注：本站面向作者与读者，请将工程描述改写为直观的使用体验变化，不要保留底层实现细节）',
    '',
    ...items.map((it) => `## ${it.version} · ${it.title}\n\n${it.summary || '（请补充面向用户的说明）'}\n`),
  ];

  const markdown = mdLines.join('\n');

  if (writeDraft) {
    const outDir = path.resolve(process.cwd(), 'src/content/releases');
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, `${newest.date}-milestone-draft.md`);
    fs.writeFileSync(outFile, markdown, 'utf8');
    console.log(`Wrote draft milestone post: ${outFile} (${items.length} releases)`);
  } else {
    console.log(markdown);
  }
}

main();
