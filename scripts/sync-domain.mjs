// src/domain을 Edge Function 번들 위치로 복사한다.
// 원본은 확장자 없는 상대 import를 쓰고(Vite용), Deno는 확장자를 요구하므로 복사본에서만 .ts를 붙인다.
// 복사본은 생성물이므로 직접 고치지 않는다. 원본을 고친 뒤 이 스크립트를 다시 돌린다.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src', 'domain');
const dest = join(root, 'supabase', 'functions', 'game', '_shared', 'domain');

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

const HEADER = '// 생성물: scripts/sync-domain.mjs가 src/domain에서 복사했다. 직접 수정하지 말 것.\n';
let count = 0;
for (const name of readdirSync(src)) {
  if (!name.endsWith('.ts') || name.endsWith('.test.ts')) continue;
  const text = readFileSync(join(src, name), 'utf8');
  // './x' 또는 "./x"를 './x.ts'로. 이미 확장자가 있으면 건드리지 않는다.
  const rewritten = text.replace(/(from\s+['"])(\.\/[^'"]+?)(['"])/g, (m, a, p, b) =>
    /\.ts$/.test(p) ? m : `${a}${p}.ts${b}`);
  writeFileSync(join(dest, name), HEADER + rewritten);
  count += 1;
}
console.log(`synced ${count} domain modules -> ${dest}`);
