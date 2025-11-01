#!/usr/bin/env node
import fs from 'fs/promises';
import path from 'path';

const ROOT = process.cwd();

async function walk(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Skip common output/vendor dirs just in case
      if (/(^\.|node_modules|dist|build|.next|coverage)$/i.test(entry.name)) continue;
      out.push(...(await walk(full)));
    } else if (entry.isFile()) {
      if (/\.(tsx|jsx)$/i.test(entry.name)) out.push(full);
    }
  }
  return out;
}

async function run() {
  const targetDir = path.join(ROOT, 'src');
  const files = await walk(targetDir);
  let changed = 0;
  for (const file of files) {
    let text = await fs.readFile(file, 'utf8');
    const before = text;
    // Remove lines that are just an empty JSX expression: {}
    text = text.replace(/^[ \t]*\{\s*\}[ \t]*\r?\n/gm, '');
    if (text !== before) {
      await fs.writeFile(file, text, 'utf8');
      changed++;
      console.log(`Fixed empty JSX in: ${path.relative(ROOT, file)}`);
    }
  }
  console.log(`Done. Files changed: ${changed}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
