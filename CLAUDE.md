# LEGACY: читать первым

Браузерная 3D-игра на русском: один род проходит 7 эпох, в финале семья создаёт ИИ, и он превращает её историю в эту игру. Vite 5, React 18, TypeScript, three 0.169, @react-three/fiber 8, zustand. С пользователем говорить по-русски, коротко.

## Как не тратить токены

1. Не читать `src/game/engine.ts` (176 КБ), `events.ts`, `Hud.tsx` и `Modals.tsx` целиком. Сначала спросить карту кода, потом прочитать нужные строки.
2. Построить карту один раз за сессию (нужен Python 3.10+, модель не вызывается): `npm run -s graph`
3. Спрашивать:
   - `npm run -s graph -- outline src/game/engine.ts` — что есть в файле и на каких строках;
   - `npm run -s graph -- def crossFord` — где определено;
   - `npm run -s graph -- callers crossFord` — кто вызывает;
   - `npm run -s graph -- affected crossFord` — что заденет правка.
4. Карта знает функции, но часто не видит константы и данные (`ERA_LIGHT`, события): их искать через `grep -n`.
5. Строки в коде длинные: `grep` и `sed` вести через `cut -c1-200`.
6. `docs/` не читать подряд. Договорённости и ловушки: `docs/CONTEXT.md`. Задачи: `docs/WORK-PLAN.md`, только нужный раздел.

## Где что лежит

| Нужно | Файл |
| --- | --- |
| Правила, ход, баланс | `src/game/engine.ts`, типы в `types.ts` |
| Эпохи, черты, подписи запасов | `src/game/data/core.ts` |
| События и их голос | `src/game/data/events.ts`, `casus.ts`, `voice*.ts` |
| Беды; законы, знамения, клятвы | `omens.ts`; `fate.ts` |
| Великие дела; истории; бот для замеров | `data/works.ts`; `data/tales-a..d.ts`, `tale-kit.ts`; `bot.ts`, `scripts/audit.ts` |
| Походы | `places*.ts`, сцена `src/scene/places.tsx` |
| Река, равнина, лес | `homes.ts` |
| Короткие подсказки | `TIPS` в `engine.ts` |
| Энциклопедия и режим подсказок | `src/game/data/guide.ts`, `src/ui/Help.tsx` |
| Шляпы, очки, оружие, краски одежды | `src/scene/gear.ts` |
| Сохранение и настройки | `src/game/save.ts`, перенос старых партий `migrate` в `engine.ts` |
| Экран, свет, туман | `src/scene/World.tsx` (`ERA_LIGHT`, `MIST`) |
| Шейдеры земли, воды, тумана | `src/scene/look.ts`; отражения `Mirror.tsx`; огонь `Flame.tsx` |
| Комнаты и мебель | `rooms.tsx`, занятость `room-boxes.ts`, полка `Heirlooms.tsx` |
| Дом снаружи; клавиши | `src/scene/Outside.tsx`; `src/ui/Keys.tsx` |
| Местность, лес, дома вокруг | `Terrain.tsx`, `kit.tsx`, повторы `instanced.tsx` |
| Люди и анимации | `Character.tsx`, `models.ts`; сцены стройки и учёбы `DeedScene.tsx` |
| Панель, окна, меню | `src/ui/Hud.tsx`, `Modals.tsx`, `Screens.tsx`, стили `styles.css` |
| Звук | `src/audio/audio.ts` |

## Нельзя

- Рисовать предметы кодом. Только настоящие модели CC0 или CC BY; простые формы разрешены для стен, полов и земли.
- Эмодзи, вспышки, мигание, чёрные экраны. Вращать камеру.
- Менять сохранения без `migrate`. Добавлять пакеты npm без согласия.

## Перед сдачей

`npx tsc --noEmit`, `npx vitest run` (до 4 минут, запускать в фоне), снимки `node tests/eras.mjs z 0123456 5000` (нужен `npx vite --port 5173`), посмотреть их глазами. Затем commit и push в `main`. Новую договорённость записать в `docs/CONTEXT.md` одной строкой.
