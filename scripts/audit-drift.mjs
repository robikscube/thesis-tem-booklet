import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');

const CODE_EXTS = new Set(['.astro', '.tsx', '.ts', '.css', '.mdx']);
const DATA_EXTS = new Set(['.json']);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(SRC);
const violations = [];

const FORBIDDEN_PATTERNS = [
  { name: 'iframe tag', regex: /<iframe\b/i },
  { name: 'box-shadow', regex: /\bbox-shadow\b/i },
  { name: 'drop-shadow', regex: /\bdrop-shadow\b/i },
  { name: 'backdrop-filter', regex: /\bbackdrop-filter\b/i },
  { name: 'linear-gradient', regex: /\blinear-gradient\b/i },
  { name: 'radial-gradient', regex: /\bradial-gradient\b/i },
  {
    name: 'unapproved font family',
    regex: /font(?:-family)?\s*:[^;\n]*\b(Inter|Libre Baskerville|Consolas|system-ui|Segoe UI|Roboto|Helvetica|Arial)\b/i,
  },
];

for (const file of files) {
  const ext = path.extname(file);
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');

  if (CODE_EXTS.has(ext) || DATA_EXTS.has(ext)) {
    if (/<iframe\b/i.test(content)) {
      violations.push(`${rel}: contains forbidden <iframe`);
    }
  }

  if (!CODE_EXTS.has(ext)) continue;

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(content)) {
      violations.push(`${rel}: matched forbidden pattern [${rule.name}]`);
    }
  }

  const brRegex = /border-radius\s*:\s*([^;}\n]+)/gi;
  let brMatch;
  while ((brMatch = brRegex.exec(content)) !== null) {
    const val = brMatch[1].trim();
    if (!/^0(?:px|rem|em|%)?$/.test(val)) {
      violations.push(`${rel}: non-zero border-radius (${val})`);
    }
  }

  if (rel !== 'src/styles/tokens.css') {
    const hexRegex = /(?:^|[\s:,(["'`])#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/gm;
    let m;
    while ((m = hexRegex.exec(content)) !== null) {
      violations.push(`${rel}: hardcoded hex color (${m[0].trim()}) outside src/styles/tokens.css`);
    }
  }

  if (rel.startsWith('src/content/plates/') && ext === '.mdx') {
    const capMatch = content.match(/^caption:\s*"([^"]+)"/m);
    if (!capMatch) {
      violations.push(`${rel}: missing frontmatter caption`);
    } else {
      const words = capMatch[1].trim().split(/\s+/).filter(Boolean).length;
      if (words > 80) {
        violations.push(`${rel}: caption exceeds 80 words (${words} words)`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error('ANTI-DRIFT AUDIT FAILED:');
  for (const v of violations) console.error('  -', v);
  process.exit(1);
}

console.log(`ANTI-DRIFT AUDIT PASSED (${files.length} files scanned under src/, 0 violations).`);
