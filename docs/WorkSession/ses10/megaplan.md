# Мегаплан MELTDOWN — развитие игры до полноценной vertical slice

Полный фазовый план развития: инструментация и CI, reconnect + round flow, bomb kicking + body blocking, контент-ассеты, анимация существ, инфраструктура — с принятыми дизайн-решениями, файловой конкретикой и критериями приёмки на каждую фазу.

## Принятые решения (зафиксированы с пользователем)

| Вопрос | Решение |
|---|---|
| Дизайн-вопросы | Решены фиатом сейчас, плейтесты проверяют |
| Bomb kicking | Классический паверап (4-й тип powerup) |
| Body blocking | **Включить** — игроки упираются друг в друга |
| Reconnect | Слот + прогресс раунда (фраги/смерти сохраняются, лоадаут базовый) |
| Домен/TLS | **Исключено полностью** — игра остаётся на IP |
| Анимация существ | Включена как поздняя фаза (M5) |
| Wrist schematic | **Отклонён** — концепт прямо требует диегетической читаемости без миникарты |
| Solo timeout fairness | Оставить текущую модель pressure-spawns (классика) |

---

## M0 — Актуализация документации (первая задача)

**Цель**: development-plan.md v0.8 → v1.0, отражающий свершившееся и этот мегаплан.

**Изменения**:
- `docs/technical/development-plan.md` — переписать статусы фаз: мультикомнатность/очередь/чат/харденинг свершились вне плана; закрыть «open design decisions» принятыми решениями (таблица выше); вписать фазы M1–M7;
- `docs/game-design/02-multiplayer-deathmatch.md` — обновить базлайн: body blocking включён, bomb-kick паверап, reconnect-правила (разделы переписываются в M2/M3 по мере реализации, здесь — только отметка о принятых решениях).

**Приёмка**: план не содержит утверждений, противоречащих коду («one active room per server» и т.п.).

---

## M1 — Инструментация и CI

### M1.1 — Клиентская телеметрия производительности

**Файлы**:
- `apps/game/src/app/debug-handle.ts` — расширить handle: `{ input, state, perf }`;
- новый `apps/game/src/app/perf-monitor.ts` — скользящее окно frame times: FPS avg/1% low, draw calls (через `renderer.info`), triangles, JS heap (`performance.memory` где доступно);
- `apps/game/src/app/deathmatch-mode.ts`, `solo-mode.ts` — интеграция в rAF-цикл (точка: строки 226–261 deathmatch-mode.ts);
- `apps/game/src/ui/hud.ts` — overlay при `?debug=1`: FPS/frame-ms/drawcalls/tris, тогл клавишей F3.

**Отправка на сервер**: в конце DM-раунда клиент шлёт `perf-report`. Валидация протокола строгая (whitelist hello/input/ping — проверено в validation.ts:326–362), но добавление опционального клиентского типа обратно-совместимо: старые клиенты его не шлют, новый сервер принимает; структура v4 не меняется, версию не бампаем — v5 придёт в M2 по другим причинам.

**Приёмка**: в браузере с `?debug=1` видна живая панель; сервер журналирует `perf-report`; headless smoke без регрессий.

### M1.2 — Раунд-статистика в journald

**Файлы**:
- `apps/server/src/deathmatch-room.ts` — аккумулятор событий раунда (событийный поток богатый, проверено: frag-awarded, player-killed, monster-killed, powerup-collected, bomb-placed — все есть в deathmatch-simulation);
- при `round-finished` — одна строка: `[round] CODE duration=Ns players=N frags=a,b,c,d deathsBlast=N deathsMonster=N deathsSelf=N powerups=N bombs=N peakPlayers=N`.

**Приёмка**: `journalctl -u bmbdm` после раунда содержит строку; юнит-тест аккумулятора.

### M1.3 — GitHub Actions CI

**Файлы**:
- `.github/workflows/ci.yml` — один job: ubuntu-latest, Node 24, pnpm install --frozen-lockfile, `pnpm build && pnpm lint && pnpm typecheck && pnpm test`;
- README.md/README.ru.md — badge статуса.

**Приёмка**: зелёный прогон на пуше в main; badge в README.

---

## M2 — Reconnect + round flow — протокол v5

### M2.1 — Reconnect: слот + прогресс

**Дизайн**:
- При join выдаётся `reconnectToken` (в `welcome`, crypto-random, per-slot, хранится только в памяти сервера);
- Клиент сохраняет в `sessionStorage` (токен живёт одну сессию вкладки);
- При обрыве сервер держит слот `RECONNECT_GRACE_TICKS` (~60 сек = 1800 тиков): слот не освобождается, игрок помечается disconnected, симуляция продолжается — стоит на месте, может умереть (честно);
- `hello` принимает опциональный `reconnectToken`; совпадение с удерживаемым слотом → возврат с сохранёнными frags/deaths, но базовым лоадаутом (осознанное решение — как после смерти);
- Истёкший grace → слот освобождается как обычный leave;
- Протокол v5: `welcome.reconnectToken`, `hello.reconnectToken`, snapshot `players[].connected`, индикация в ростере.

**Файлы**:
- `packages/net-protocol/src/types.ts` — v5 контракты; `validation.ts` — валидация;
- `apps/server/src/index.ts` — маршрутизация reconnect в hello-обработчике (строки 229–252);
- `apps/server/src/room-manager.ts` — reconnect-admission, удержание слота;
- `apps/server/src/deathmatch-room.ts` — флаг disconnected, тиканье grace;
- `apps/game/src/net/deathmatch-socket.ts` — автоматический reconnect с экспоненциальной задержкой, отправка токена;
- `apps/game/src/app/deathmatch-mode.ts` — UI «reconnecting…», хранение токена.

**Приёмка**: e2e — join → обрыв → reconnect <60с → тот же слот, frags сохранены; истёкший grace → новый слот; юнит-тесты RoomManager; браузерный smoke с реальным kill вкладки.

### M2.2 — Round-ready flow

**Дизайн** (минимальный, не лобби):
- После `round-finished` вместо автоматического reset (сейчас ROUND_RESET_TICKS=300): статус `waiting-ready`; игроки жмут READY;
- Рестарт когда все подключённые ready ИЛИ принудительно через 30 сек;
- Одиночная комната — рестарт сразу по своему ready;
- Протокол: клиентское `ready`, статус `waiting-ready` + `readySlots` в snapshot; flow на уровне room/server — `packages/game-core` не трогаем.

**Приёмка**: e2e — 2 клиента, рестарт только после ready обоих (или таймаута); HUD показывает кто готов.

---

## M3 — Геймплейная глубина

### M3.1 — Bomb kicking (классический паверап)

**Дизайн**:
- `PowerUpType` += `"bomb-kick"` (`packages/game-core/src/grid/types.ts:14`);
- Механика: игрок с паверапом при движении контактирует с бомбой → бомба скользит по тайлам в направлении движения до препятствия (hard/soft/бомба/край) или взрыва; fuse тикает во время скольжения; бомба остаётся solid; взрыв с тайла остановки;
- Паверап сгорает при смерти как остальные; входит в пул hidden powerups обеих карт;
- Протокол v5 (та же версия, что M2): `BombSnapshot` += `sliding {dx,dy} | null`; саб-тайловая интерполяция скольжения на клиенте.

**Файлы**:
- `packages/game-core/src/sim/deathmatch-simulation.ts` — kick-detection в movement pass (строки ~386–394), sliding-фаза в step бомб (~411–441); аналогично `simulation.ts` для соло;
- `packages/game-core/src/grid/types.ts` — тип; `ruleset.ts` — константа скорости скольжения;
- `packages/maps` — пул powerups обеих карт;
- `apps/game/src/render/reactor-renderer.ts` — саб-тайловый сдвиг в syncBombs (строка ~759);
- `apps/game/src/audio/audio-director.ts` — звук skid.

**Приёмка**: юнит-тесты (kick стартует/тормозит/взрыв на месте/fuse не сбрасывается/без паверапа нет kick); визуальный smoke.

### M3.2 — Body blocking (решено: включить)

**Дизайн**:
- Игроки — круги playerRadius; после grid-movement — circle-circle separation pass по всем парам живых, в порядке slot для детерминизма; positional correction пополам;
- После separation — повторный clamp через существующий tile-collision predicate; максимум 2 итерации, потом overlap допустим (защита от вибрации в углах);
- Ruleset-флаг `playerBodyBlocking` (дефолт on) — путь отката без переписывания, если плейтест M7 покажет плохое ощущение под латентностью.

**Файлы**:
- `packages/game-core/src/sim/deathmatch-simulation.ts` — separation pass; `grid-motion.ts` — helper circle-circle при необходимости;
- соло не затрагивается.

**Приёмка**: юнит-тесты — непересечение точек, коридорное запирание, soak 1000 тиков в упор без вибрации; браузерный smoke.

---

## M4 — Контент-ассеты (после M1–M3)

Пайплайн готов (`tools/baku-authoring/`). По одному срезу на подзадачу:

1. **Exit hatch / airlock** — герметичная дверь с подсветкой состояния (заперто/открыто) вместо текущего маркера;
2. **Wall/rib + floor detail модули** — вариативность без потери читаемости blast lanes;
3. **Powerup props** — 4 типа включая bomb-kick: читаемые силуэты/цвета.

**Приёмка**: регенерация через `pnpm run assets:*` без ручных правок, QA-гейты зелёные, читаемость бомб не деградировала (скриншот-сравнение).

---

## M5 — Анимация существ (дорогая поздняя фаза)

**Scope**: shambler, crawler, broodmass — риггинг + базовые клипы через Baku-пайплайн:
- locomotion, death-реакция, idle;
- инфраструктура с нуля: `THREE.AnimationMixer` в `reactor-creatures-glb.ts` (сейчас анимации нет вообще — проверено), клипы в GLB, процедурный fallback остаётся;
- **обязательный baseline-замер M1.1 до начала** и контроль после: просадка FPS ≤ 10% на той же сцене.

**Приёмка**: монстры визуально не «скользят»; регенерация воспроизводима; FPS в бюджете.

---

## M6 — Инфраструктура (параллельно поздним фазам)

1. **Connection-level rate limiting**: лимит новых соединений/IP/мин + лимит hello-флуда, журналируемые отказы — поверх существующих per-connection лимитов;
2. **Bundle size**: code-splitting Three.js и режимов solo/deathmatch — цель: initial bundle заметно ниже 576kB minified, замер до/после;
3. Deploy pipeline не трогаем — бэкапы и health-пробы уже встроены.

---

## M7 — Плейтест-пакет и балансная итерация (после M2–M3)

1. **Чек-лист для пользователя**: организация 3–4 игроков через room codes; наблюдения по бывшим open questions — инпут под латентностью, читаемость чужих бомб, понятность смертей, ощущение body blocking (проверка фиата!), bomb-kick баланс;
2. **Разбор телеметрии**: round-stats journald + perf-report'ы;
3. **Балансная итерация** по данным: ruleset-константы, monster density, spawn pressure.

---

## Зависимости и порядок

```
M0 ─→ M1 ─→ M2 ─→ M3 ─→ M7 (плейтест пользователя)
           │     └→ M4 (контент) ─→ M5 (анимация; старт только после baseline M1.1)
           └→ M6 параллельно
```

**Жёсткие зависимости**: M2 и M3 делят протокол v5 — одна версия на обе фазы, M2 идёт первой; M5 не начинается без baseline-замера; M7 бессмысленен без M2 и желательно M3.

## Out of scope

- Домен/TLS — исключено пользователем;
- Wrist schematic/миникарта — отклонено по концепту;
- Аккаунты, персистентность, рейтинг, spectator mode — отложено, не отклонено;
- Web3 — исключено навсегда.

## Риски

- **Body blocking под латентностью** — главный риск: remote-игроки интерполируются, их позиции на клиенте ≠ серверным; митигация — ruleset-флаг + проверка в M7;
- **4 игрока × 89k tris скафандр** — закрывается замером M1.1 до контентных фаз;
- **Детерминизм** — sliding-бомбы и separation добавляют float-порядковые зависимости; митигация — фиксированный порядок итераций + soak-тесты.

## Верификация каждой фазы

- `pnpm build && pnpm lint && pnpm typecheck && pnpm test` зелёные — всегда;
- CI зелёный на ветке (после M1.3);
- Деплой + живой probe после серверных фаз (M2, M3, M6); бэкап перед каждым деплоем — уже в pipeline.
