# Codex на другом компьютере

Для демо достаточно Node.js 22+. Для общего установщика плагинов используйте Node.js 24+ и актуальный Codex CLI в `PATH`. Для браузерной проверки установите Chrome, Chromium или Edge. При нестандартном пути к браузеру передайте его через `CHROME_PATH`.

## Первый запуск

1. Склонируйте проект по командам из [README](../README.md#на-новом-компьютере). Войдите в Codex и откройте корень клона как доверенный проект. Codex загружает проектные настройки и роли из доверенной папки. [Инструкции Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md) · [Доверенные проекты](https://learn.chatgpt.com/docs/config-file/config-basic)
2. Установите общий набор с доступом к приватному репозиторию `karpov2/claude-skills`. Из корня проекта выполните команды. Если каталог с маркетплейсом уже есть, укажите его путь в последней команде.

   ```sh
   git clone https://github.com/karpov2/claude-skills.git ../claude-skills
   node ../claude-skills/scripts/sync-project.mjs --project "$PWD" --install
   ```

   Установщик читает список из [`.agents/project.json`](../.agents/project.json), берёт ручные настройки из [`.agents/codex.toml`](../.agents/codex.toml) и собирает локальный `.codex/config.toml` с поколениями плагинов этой машины. При смене набора правьте исходные файлы и повторяйте синхронизацию. [Устройство общего установщика](https://github.com/karpov2/claude-skills/blob/main/docs/shared-agents.md)
3. Начните новую сессию Codex из корня клона. В CLI откройте `/hooks` и подтвердите два проектных обработчика `design-review.mjs`. Для автоматизации общего журнала там же проверьте обработчики `task-ledger`. В `/skills` проверьте `design-taste-frontend` и `task-ledger`, в `/mcp` — `openaiDeveloperDocs`. При изменении хуков Codex запрашивает доверие к новому определению. [Правила и доверие хукам](https://learn.chatgpt.com/docs/hooks) · [Загрузка навыков](https://learn.chatgpt.com/docs/build-skills)
4. Для поиска по библиотекам подключите Context7 в своём профиле Codex. Для установки через `npx` можно передать ключ через окружение запуска Codex. Если Context7 уже работает, сохраните имеющееся подключение. [Настройка Context7 для Codex](https://github.com/upstash/context7/blob/master/docs/clients/codex.mdx)

   ```toml
   [mcp_servers.context7]
   command = "npx"
   args = ["-y", "@upstash/context7-mcp"]
   env_vars = ["CONTEXT7_API_KEY"]
   startup_timeout_sec = 20
   ```

5. Для работы через текущую вкладку Chrome подключите расширение Codex. Для нативных приложений предоставьте разрешения Computer Use на этой машине. Команда `node scripts/review-ui.mjs` запускает отдельный фоновый браузер.

## Что подхватывает клон

- [`AGENTS.md`](../AGENTS.md) содержит рабочие правила проекта, включая порядок работы с журналом и справкой.
- [Hallmark](../.agents/skills/hallmark/SKILL.md) и [Taste Skill](../.agents/skills/design-taste-frontend/SKILL.md) хранятся вместе со скриптами и эталонами. Линтер Hallmark запускает `scripts/review-ui.mjs`; из Taste Skill проверка берёт только управление браузером.
- [Проектный ревьюер](../.codex/agents/design-reviewer.toml) и [хуки ревью](../.codex/hooks.json) доступны вместе с кодом. [Сценарии и критерии ревью](ui-review.md)
- [Карта](roadmap.md) и записи в `docs/tasks/` восстанавливают состояние работы. Git переносит ID сессий из записей. История чатов и показания расхода хранятся в профиле Codex на исходном компьютере. [Учёт расхода](widget.md#учёт-расхода-в-codex)

Проверка из корня проекта.

```sh
node --test
node scripts/review-ui.mjs
```
