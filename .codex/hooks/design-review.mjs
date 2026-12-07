import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const local = join(root, '.local', 'design-review');
const phase = process.argv[2];

function fingerprint() {
  const hash = createHash('sha256');
  function add(path) {
    if (!existsSync(path)) return;
    if (statSync(path).isDirectory()) {
      for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (entry.isDirectory() || entry.isFile()) add(join(path, entry.name));
      }
      return;
    }
    hash.update(relative(root, path));
    hash.update('\0');
    hash.update(readFileSync(path));
    hash.update('\0');
  }
  for (const path of ['index.html', 'src', 'assets', 'docs/design-brief.md', 'docs/imagery.md', 'scripts/review-ui.mjs', '.codex/agents/design-reviewer.toml']) add(join(root, path));
  return hash.digest('hex');
}

function nextAction(event) {
  if (typeof event.session_id !== 'string' || !event.session_id || (phase !== 'start' && phase !== 'stop')) return {};
  const scope = relative(root, realpathSync(event.cwd || process.cwd()));
  if (scope === '..' || scope.startsWith('../') || scope.startsWith('..\\') || isAbsolute(scope)) return {};
  if (phase === 'stop' && event.stop_hook_active) return {};

  const session = createHash('sha256').update(event.session_id).digest('hex');
  const state = join(local, `${session}.sha256`);
  const current = fingerprint();
  const previous = existsSync(state) ? readFileSync(state, 'utf8') : undefined;

  mkdirSync(local, { recursive: true });
  const pending = `${state}.${process.pid}`;
  writeFileSync(pending, current);
  renameSync(pending, state);

  if (phase === 'start' || !previous || previous === current) return {};
  return {
    decision: 'block',
    reason: 'В этом ходе изменился интерфейс «Из корзины» или его критерии проверки. Запусти node scripts/review-ui.mjs, затем поручи независимое ревью агенту design_reviewer из .codex/agents/design-reviewer.toml. Передай изменённые сценарии, бриф и путь к скриншотам, включая папку components/. Если клиент предлагает только встроенные профили, передай инструкции этого TOML отдельному Codex-агенту. Разбери находки и перепроверь исправления перед итогом.',
  };
}

try {
  console.log(JSON.stringify(nextAction(JSON.parse(readFileSync(0, 'utf8') || '{}'))));
} catch (error) {
  console.log(JSON.stringify({ systemMessage: `Хук дизайн-ревью: ${error.message}` }));
}
