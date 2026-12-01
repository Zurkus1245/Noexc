# Prototype gap: GymBro prototypes vs the app (2026-12-01)

Sources: `docs/design/gymbro-prototypes/src/client.js`, `trainer.js`. Status: ✅ built · 🟡 partly · ❌ missing.
"Data" says whether the API already has what the screen needs.

## Navigation
| Prototype | App today | Gap |
|---|---|---|
| Client tabs: Сегодня · Программа · Питание · Прогресс · Профиль | 7 tabs: links, plan, calendar, nutrition, progress, redeem, settings | 🟡 regroup: plan+calendar → Программа; links+redeem+settings → Профиль; new Сегодня |
| Coach tabs: Сегодня · Клиенты · Профиль | today, clients, invite, settings | 🟡 invite moves into Клиенты «+» and Профиль |

## Client
| Screen | Status | Data | Gap |
|---|---|---|---|
| c-auth, c-consent | ✅ | ✅ | — |
| c-mode (сам / с тренером) | ❌ | ❌ | needs the solo path (phase 5) |
| c-name | ✅ | ✅ | — |
| c-about (дата рождения, пол, 18+ gate), c-body (рост, вес) | ❌ | ❌ | new profile fields; age gate |
| c-code, c-wait, c-plan-coach | 🟡 | ✅ | redeem exists; "coach is preparing the plan" empty state and plan preview missing |
| c-goal, c-level, c-schedule, c-build, c-plan-lib | ❌ | ❌ | solo path + program library (phase 5) |
| c-today | ❌ | ✅ | next workout, week x/y, kcal eaten/target, last weight — all from existing endpoints |
| c-today «Перенести» | ❌ | ✅ | calendar PATCH exists |
| c-today серия (streak, can be turned off) | ❌ | 🟡 | derivable from logs; on/off needs a user preference |
| c-workout, c-summary | ✅ | ✅ | volume/minutes KPIs and PR badge missing |
| c-program (неделя + библиотека + конструктор) | 🟡 | 🟡 | coach plan ✅; library and own builder = phase 5 |
| c-food (остаток, белок, приёмы пищи) | 🟡 | 🟡 | remaining kcal + protein meters missing; meals (завтрак…) need a field on FoodEntry |
| c-food-add (граммы степпером) | ✅ | ✅ | grams via keyboard, stepper optional |
| c-progress (тренд веса, рекорды, история) | 🟡 | 🟡 | weight sparkline; personal records and history derivable from workout logs (no endpoint yet) |
| c-profile | 🟡 | 🟡 | name/coach/unlink/delete ✅; reminders & lock-screen toggles need push (out of scope) |

## Coach
| Screen | Status | Data | Gap |
|---|---|---|---|
| t-auth, t-role, t-consent, t-name | ✅ | ✅ | photo needs S3 (out of scope) |
| t-spec (направления 1–3, опыт) | ❌ | ❌ | new coach profile fields; shown to the client |
| t-invite | ✅ | ✅ | — |
| t-push | ❌ | ❌ | push infra (not chosen) |
| t-today | ✅ | ✅ | — |
| t-clients (поиск, фильтр, архив) | 🟡 | ✅ | search/filter on the list |
| t-client (вкладки План·Питание·Прогресс, флаг травмы, тренд веса) | 🟡 | 🟡 | sections exist as one scroll; tabs, eaten-today meter, weight trend; injury flag needs a field |
| t-editor (конструктор плана + шаблоны ±5%) | 🟡 | 🟡 | editor ✅; templates = new entity |
| t-profile (перевыпуск кода, выход, удаление) | 🟡 | ✅ | spec/experience editing once t-spec exists |

## Conflicts with current decisions
- Prototype computes the kcal norm automatically (Mifflin–St Jeor, goal ±%). `CLAUDE.md` §15: automatic kcal removed from MVP.
- Prototype client code is 6 chars; ADR 0009 made it 8 — the app follows the ADR.
- Charts need drawing: no SVG library in the app (`react-native-svg` would be a new dependency → ADR).
