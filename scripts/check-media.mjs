#!/usr/bin/env node
/**
 * Media reference + layout check (STYLE_GUIDE.md §7).
 *
 * Layout contract:
 *
 *   public/media/{plate-id}/<file>    single-use media, owned by that plate
 *                                    (a sub-plate `01.06a` shares `01-06/`)
 *   public/media/library/<file>       shared media, referenced by several plates
 *   public/media/cover/<file>         documented exception: Band 00 projection
 *   public/media/SOURCES.json         the archival provenance ledger
 *
 * Errors (exit 1):
 *   - a reference points at a file that does not exist;
 *   - a plate references another plate's folder (cross-reference outside library/);
 *   - two folders hold the same filename (a silent copy of shared media);
 *   - a folder does not match a real plate ID, or a file sits loose at the root;
 *   - a ledger entry names a missing file or an unknown folder.
 *
 * Warnings: unreferenced files, a library entry with a single consumer.
 *
 * Runs standalone (`npm run check:media`) and, through the `media-guard`
 * integration in astro.config.mjs, on every `astro build` — including the
 * GitHub Pages workflow — so the check cannot be bypassed by calling Astro
 * directly.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SRC = path.join(ROOT, 'src');
const MEDIA = path.join(ROOT, 'public', 'media');
const LEDGER = path.join(MEDIA, 'SOURCES.json');

/** Folders that are not plate folders but are allowed by design. */
const EXTRA_FOLDERS = new Set(['cover', 'library']);
const FOLDER_RE = /^(0[0-4])-\d{2}$/;
const CODE_EXTS = new Set(['.astro', '.tsx', '.ts', '.mdx', '.css', '.html']);
// `[\/]media/<folder>/<file>` — the lookbehind keeps absolute URLs such as
// https://example.com/media/report.pdf out of the scan.
const MEDIA_REF =
  /(?<![\w.-])\/?media\/([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+\.(?:png|jpe?g|webp|gif|svg|avif|mp4|webm))/g;
// The `id:` of the plate entry a reference belongs to (01.NN, 02.NN, 03.NN, plus
// lowercase sub-plate suffixes), whatever era prefix the period uses.
const PLATE_ID = /(?:^|\s)id: "(\d{2}\.\d{2}[a-z]?)"/gm;

// A sub-plate shares the folder of the plate it refines: 01.06a -> 01-06.
const plateFolder = (id) => id.replace('.', '-').replace(/[a-z]$/, '');

const walk = (dir) => {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
};

const rel = (file) => path.relative(ROOT, file).replace(/\\/g, '/');

/**
 * @returns {{errors: string[], warnings: string[], stats: {refs: number, files: number, folders: number, ledgerEntries: number}}}
 */
export function checkMedia() {
  const errors = [];
  const warnings = [];

  // ---- references from source -------------------------------------------
  const refs = [];
  for (const file of walk(SRC)) {
    if (!CODE_EXTS.has(path.extname(file))) continue;
    const text = fs.readFileSync(file, 'utf8');

    // Plate entries declared in this file, so a reference can be attributed.
    const ids = [...text.matchAll(PLATE_ID)].map((m) => ({ id: m[1], index: m.index ?? 0 }));

    MEDIA_REF.lastIndex = 0;
    let m;
    while ((m = MEDIA_REF.exec(text)) !== null) {
      const index = m.index;
      const owner = ids.filter((entry) => entry.index <= index).at(-1);
      refs.push({ source: rel(file), folder: m[1], name: m[2], ownerId: owner?.id ?? null });
    }
  }

  // The cover manifest addresses files by bare filename through coverImageSrc(),
  // so a literal `media/cover/x` never appears in source. Read it explicitly.
  const coverModule = path.join(SRC, 'data', 'coverScreen.ts');
  const coverText = fs.readFileSync(coverModule, 'utf8');
  if (!coverText.includes('media/cover/')) {
    errors.push(
      'src/data/coverScreen.ts no longer builds `media/cover/` paths — update the check or the layout doc',
    );
  }
  const coverFiles = [...coverText.matchAll(/filename:\s*'([^']+)'/g)].map((m) => m[1]);
  if (coverFiles.length === 0) errors.push('src/data/coverScreen.ts declares no cover filenames');
  for (const name of coverFiles) {
    refs.push({ source: rel(coverModule), folder: 'cover', name, ownerId: null });
  }

  // ---- existence + ownership --------------------------------------------
  const usage = new Map(); // normalised path -> reference count
  const referenced = new Set();
  for (const ref of refs) {
    const target = path.normalize(path.join(MEDIA, ref.folder, ref.name));
    referenced.add(target);
    usage.set(target, (usage.get(target) ?? 0) + 1);

    if (!fs.existsSync(target)) {
      errors.push(`${ref.source}: references media/${ref.folder}/${ref.name} — file is missing`);
      continue;
    }
    // A plate may only use its own folder or the shared library. This is what
    // makes `library/` authoritative: no plate may reach into another plate.
    if (ref.ownerId && ref.folder !== 'library' && ref.folder !== plateFolder(ref.ownerId)) {
      errors.push(
        `${ref.source}: plate ${ref.ownerId} references media/${ref.folder}/${ref.name} — ` +
          `use media/${plateFolder(ref.ownerId)}/ or media/library/`,
      );
    }
  }

  // ---- layout: folders, loose files, duplicate filenames ----------------
  const entries = fs.readdirSync(MEDIA, { withFileTypes: true });
  const folders = entries.filter((e) => e.isDirectory()).map((e) => e.name);
  const plateFolders = new Set(refs.filter((r) => r.ownerId).map((r) => plateFolder(r.ownerId)));
  for (const name of folders) {
    if (EXTRA_FOLDERS.has(name)) continue;
    if (!FOLDER_RE.test(name)) {
      errors.push(`public/media/${name}/: not a {plate-id} folder (expected e.g. 01-26, 03-02)`);
    } else if (!plateFolders.has(name)) {
      errors.push(`public/media/${name}/: no plate entry claims this folder`);
    }
  }
  for (const entry of entries) {
    if (entry.isFile() && entry.name !== 'SOURCES.json') {
      errors.push(
        `public/media/${entry.name}: loose file at the media root (move it under a {plate-id} folder)`,
      );
    }
  }
  for (const name of EXTRA_FOLDERS) {
    if (!folders.includes(name)) {
      warnings.push(`public/media/${name}/ does not exist (documented exception folder is unused)`);
    }
  }

  // Same filename in two folders means shared media was copied, not moved.
  const byName = new Map();
  for (const file of walk(MEDIA)) {
    if (path.normalize(file) === path.normalize(LEDGER)) continue;
    const base = path.basename(file);
    if (!byName.has(base)) byName.set(base, []);
    byName.get(base).push(rel(file));
  }
  for (const [base, copies] of byName) {
    if (copies.length > 1) {
      errors.push(`duplicate copy of ${base}: ${copies.join(', ')} (keep one origin in media/library/)`);
    }
  }

  // ---- provenance ledger ------------------------------------------------
  let ledgerEntries = 0;
  if (!fs.existsSync(LEDGER)) {
    errors.push('public/media/SOURCES.json is missing');
  } else {
    // latin1: the ledger is cp1252-encoded and is not rewritten here.
    const entriesJson = JSON.parse(fs.readFileSync(LEDGER, 'latin1'));
    ledgerEntries = entriesJson.length;
    for (const entry of entriesJson) {
      const file = entry?.file;
      if (typeof file !== 'string' || !file.includes('/')) {
        errors.push(`SOURCES.json: entry ${JSON.stringify(file)} lacks a {plate-id}/ prefix`);
        continue;
      }
      const [folder, ...rest] = file.split('/');
      if (!folders.includes(folder)) {
        errors.push(`SOURCES.json: ${file} names unknown folder ${folder}/`);
      }
      if (rest.length === 0) errors.push(`SOURCES.json: ${file} has no filename`);
      const target = path.normalize(path.join(MEDIA, file));
      if (!fs.existsSync(target)) {
        errors.push(`SOURCES.json: ${file} — file is missing`);
      } else if (!referenced.has(target)) {
        warnings.push(`SOURCES.json: ${file} is credited but not referenced by any plate`);
      }
    }
  }

  // ---- orphans + library hygiene ----------------------------------------
  const onDisk = walk(MEDIA).filter((f) => path.normalize(f) !== path.normalize(LEDGER));
  for (const file of onDisk) {
    const key = path.normalize(file);
    if (!referenced.has(key)) {
      warnings.push(`${rel(file)} exists but nothing references it (duplicate or stale copy?)`);
      continue;
    }
    const folder = path.relative(MEDIA, path.dirname(file)).split(path.sep)[0];
    if (folder === 'library' && usage.get(key) < 2) {
      warnings.push(
        `${rel(file)} is in the shared library but is referenced only once (belongs in a plate folder?)`,
      );
    }
  }

  return {
    errors,
    warnings,
    stats: { refs: refs.length, files: onDisk.length, folders: folders.length, ledgerEntries },
  };
}

export function formatReport({ errors, warnings, stats }, { quiet = false } = {}) {
  for (const warning of warnings) console.warn(`  warn ${warning}`);
  if (errors.length > 0) {
    console.error('MEDIA REFERENCE CHECK FAILED:');
    for (const error of errors) console.error(`  - ${error}`);
    return false;
  }
  if (!quiet) {
    console.log(
      `MEDIA REFERENCE CHECK PASSED (${stats.refs} references, ${stats.files} files, ` +
        `${stats.folders} folders, ${stats.ledgerEntries} ledger entries, 0 broken` +
        `${warnings.length ? `, ${warnings.length} warnings` : ''}).`,
    );
  }
  return true;
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  process.exit(formatReport(checkMedia()) ? 0 : 1);
}
