import type { Exercise, Level, LocalDate, Workout } from '@noexcuse/contracts';
import { WEEK_LENGTH_DAYS, addDays, isoWeekday, startOfWeek } from './calendar';

export type ProgramKind = 'full' | 'split' | 'home';

export type ProgramTemplate = {
  id: string;
  name: string;
  kind: ProgramKind;
  level: Level;
  daysPerWeek: number;
  source: string;
  summary: string;
  workouts: readonly Workout[];
};

const MONDAY = 1;
const PPL_MIN_TRAINING_DAYS = 6;
const UL4_MIN_TRAINING_DAYS = 4;

const TIMED_EXERCISE_SUFFIX = ', сек';
// A rep of an untimed exercise is estimated at four seconds; the estimate only sizes the workout card.
const SECONDS_PER_REP = 4;
const SECONDS_PER_MINUTE = 60;
// Estimates are shown in steps of five minutes and never below the shortest realistic session.
const MINUTE_STEP = 5;
const MIN_WORKOUT_MINUTES = 10;

const exercise = (key: string, name: string, sets: number, reps: number, restSec: number): Exercise => ({
  key,
  name,
  sets,
  repsMin: reps,
  repsMax: reps,
  weightKg: null,
  restSec,
  note: null,
});

const day = (key: string, title: string, exercises: Exercise[]): Workout => ({ key, title, exercises });

const SL5: ProgramTemplate = {
  id: 'sl5',
  name: 'StrongLifts 5×5',
  kind: 'full',
  level: 'new',
  daysPerWeek: 3,
  source: 'stronglifts.com',
  summary: 'Три базовых упражнения, +2,5 кг каждую тренировку',
  workouts: [
    day('05da17be-9e3f-48c9-8419-1431fd435add', 'День A', [
      exercise('9d1f7fb8-b8a5-4fc5-98fe-dfa139905f56', 'Присед со штангой', 5, 5, 180),
      exercise('58cfd4dc-805a-4648-a570-f9c7ad5e751b', 'Жим штанги лёжа', 5, 5, 180),
      exercise('6c5c1614-6f9b-49ff-8378-a304d27d897a', 'Тяга штанги в наклоне', 5, 5, 180),
    ]),
    day('b9725a94-fd73-41a7-9bd3-0fa6598c30ba', 'День B', [
      exercise('c7a889bd-daf3-40bb-92cb-4fa540731200', 'Присед со штангой', 5, 5, 180),
      exercise('ebc0e299-33d8-4323-85d7-b3d8cc5cafd7', 'Жим штанги стоя', 5, 5, 180),
      exercise('e46cbc87-f126-4313-8c4f-e2242e722680', 'Становая тяга', 1, 5, 300),
    ]),
  ],
};

const RFB: ProgramTemplate = {
  id: 'rfb',
  name: 'Базовая r/Fitness',
  kind: 'full',
  level: 'new',
  daysPerWeek: 3,
  source: 'thefitness.wiki',
  summary: '3×5, последний подход — на максимум повторов',
  workouts: [
    day('1d972ed6-1545-45ed-aca2-e6cfe33fd447', 'День A', [
      exercise('2b9f537f-c308-463a-bc7d-ddc8c280a3bb', 'Тяга штанги в наклоне', 3, 5, 150),
      exercise('d88f928b-c1f9-44b6-9e91-4de58546b197', 'Жим штанги лёжа', 3, 5, 150),
      exercise('6c15c5eb-2600-4093-9dd3-d4c1bf90ef7f', 'Присед со штангой', 3, 5, 150),
    ]),
    day('ba415a0d-52d1-4b3f-be19-22e31a56f64a', 'День B', [
      exercise('deed032c-ad86-4d61-bff7-00d301804960', 'Подтягивания', 3, 5, 150),
      exercise('06b482be-e21b-4870-9447-84fcfabfbe29', 'Жим штанги стоя', 3, 5, 150),
      exercise('e9595db9-f056-4729-908e-5e65765d9f5f', 'Становая тяга', 3, 5, 180),
    ]),
  ],
};

const HOME: ProgramTemplate = {
  id: 'home',
  name: 'Дома без оборудования',
  kind: 'home',
  level: 'new',
  daysPerWeek: 3,
  source: 'myprotein.com',
  summary: 'Только вес тела, 30–40 минут',
  workouts: [
    day('f25a1e53-0296-4c47-9d15-00ecdc0a9864', 'Всё тело', [
      exercise('a060d991-36a4-4eaf-9150-6ad5791810b1', 'Приседания без веса', 4, 10, 60),
      exercise('b835c591-9253-4f7a-a3c7-b5d257ddf61c', 'Отжимания', 4, 8, 60),
      exercise('6f6b69b8-186f-46c7-bc5b-1f60d52ed637', 'Выпады', 4, 8, 60),
      exercise('d927cbcc-4d37-43fe-a84f-98c60e86e493', 'Супермены', 4, 10, 45),
      exercise('fafcbd85-4ca6-4c3c-a976-18133ee7c888', 'Ягодичный мост на одной ноге', 3, 10, 45),
      exercise('5fdb80a4-74d6-46da-b0dd-dbaf3aff53fe', 'Планка, сек', 3, 60, 60),
    ]),
  ],
};

const UL4: ProgramTemplate = {
  id: 'ul4',
  name: 'Верх / Низ',
  kind: 'split',
  level: 'mid',
  daysPerWeek: 4,
  source: 'fitnessvolt.com',
  summary: 'Каждая мышца дважды в неделю',
  workouts: [
    day('5e255830-9aeb-41c9-b6f1-02e3c1d3a47b', 'Верх 1', [
      exercise('1e1bd26b-c4ee-4f44-94b7-7b5a0c58ea5b', 'Подтягивания', 3, 8, 60),
      exercise('8f88fc23-fa6f-44f0-952e-58d09ba841b9', 'Тяга гантели в наклоне', 2, 12, 45),
      exercise('2122fa49-57e7-46da-b834-721774670127', 'Жим гантелей на наклонной', 3, 8, 60),
      exercise('13a2f44f-1e4a-4dd8-99e4-0926c74f3742', 'Разводка гантелей сидя', 2, 12, 45),
    ]),
    day('015cbd21-769d-405e-b3ce-bb8f70e85324', 'Низ 1', [
      exercise('1bd142d0-0b53-411a-b0e8-0cc39f253bed', 'Присед со штангой', 4, 5, 120),
      exercise('8e5daabf-561c-4779-8f74-d3feb5efae13', 'Болгарские выпады', 2, 12, 60),
      exercise('96863507-a1dc-4202-a585-abef1d97fc9a', 'Ягодичный мост со штангой', 2, 10, 60),
      exercise('5c8fe0ae-572c-46bc-a490-2f7ce901ad65', 'Сгибания ног лёжа', 2, 12, 45),
    ]),
    day('22bb5946-8738-4171-8d12-cf5dd713dd15', 'Верх 2', [
      exercise('fead282c-4bb2-4bda-8a2a-76d97c0c183a', 'Становая тяга', 2, 8, 90),
      exercise('178ed601-a89e-4649-9d8c-053c64bb1747', 'Жим штанги лёжа', 3, 8, 90),
      exercise('1460290a-5d36-428f-b7a8-d4e9b0f635ec', 'Жим штанги сидя', 3, 12, 60),
      exercise('c19991e8-a929-427a-8915-59c7f9ae9bf4', 'Тяга блока сидя', 2, 10, 45),
    ]),
    day('44a8f911-fe4e-40f3-a6a9-de466881f351', 'Низ 2', [
      exercise('273ac3dc-95d0-47cb-92f4-99f85383cfa3', 'Жим ногами', 3, 10, 60),
      exercise('dd5dfbbd-11cd-473f-a6a7-67630bf2d29b', 'Выпады назад с гантелями', 2, 15, 45),
      exercise('0ff010f8-a73f-44e6-b5d2-09bb9659ebea', 'Ягодичный мост', 2, 10, 45),
      exercise('61f25fc9-27db-471f-836c-50d4ba1fdca8', 'Сгибания ног сидя', 2, 12, 45),
    ]),
  ],
};

const PPL: ProgramTemplate = {
  id: 'ppl',
  name: 'Push / Pull / Legs',
  kind: 'split',
  level: 'mid',
  daysPerWeek: 6,
  source: 'jefit.com',
  summary: 'Жимы, тяги и ноги — по отдельности',
  workouts: [
    day('5bc8833b-c322-4112-8a23-15fe3bd956db', 'Push A', [
      exercise('eb47731d-f8d9-4929-b5ba-8bdc5ff9aa0d', 'Жим штанги лёжа', 4, 5, 180),
      exercise('5ebad617-e1bc-4b2d-8b00-e90a2544339b', 'Жим штанги стоя', 3, 8, 120),
      exercise('123bd074-7c50-4df0-8c62-338d78a04acb', 'Жим гантелей на наклонной', 3, 10, 90),
      exercise('ae8f9aae-0e5f-46ad-8ca5-daf3ed487004', 'Махи гантелями в стороны', 3, 15, 60),
    ]),
    day('d8245d91-d3f6-4090-bc7f-eadd66cf619c', 'Pull A', [
      exercise('8b386c87-c688-4013-a1a6-b9f06950ca67', 'Становая тяга', 3, 5, 180),
      exercise('ff01e742-5d65-4717-b163-fffb2ef4334b', 'Подтягивания', 3, 8, 120),
      exercise('21c41d84-557c-483a-9ef3-503eb36e60f7', 'Тяга штанги в наклоне', 3, 8, 120),
      exercise('514f162a-04eb-4e18-b538-e4743cb5d680', 'Тяга к лицу на блоке', 3, 15, 60),
    ]),
    day('6722415c-a26d-4619-a223-00a6c8c4821c', 'Legs A', [
      exercise('440f2a11-48e1-48bf-a40f-4a03640508a4', 'Присед со штангой', 4, 6, 180),
      exercise('3f79e717-dd91-4b6c-be53-019f582a6322', 'Румынская тяга', 3, 8, 120),
      exercise('6f613410-0cab-4694-b091-a2f0207fdf89', 'Жим ногами', 3, 10, 120),
      exercise('50f59361-26f6-401c-9ccf-4d8266aa794a', 'Подъём ног в висе', 3, 12, 60),
    ]),
    day('ec7188af-285c-4791-a583-9c02c29575fd', 'Push B', [
      exercise('66d3a69f-b61b-48f6-8ddc-22f93abd2cb7', 'Жим штанги на наклонной', 4, 6, 150),
      exercise('0bc5000b-5ad9-435d-b793-3b420a84c316', 'Жим гантелей лёжа', 3, 10, 90),
      exercise('43a5abb2-2202-4306-b204-410862a97b57', 'Жим гантелей сидя', 3, 10, 90),
      exercise('eaf3efad-1ee3-473f-b493-05dd5b019d11', 'Брусья', 3, 10, 90),
    ]),
    day('27d83e27-06b2-4df6-a686-815f634b1109', 'Pull B', [
      exercise('ce65e2a5-cc3e-4342-b530-5001a34041a8', 'Тяга штанги в наклоне', 4, 6, 150),
      exercise('4a83f91e-fbdc-472a-993c-d913e92d6747', 'Тяга верхнего блока', 3, 10, 90),
      exercise('7dc365f3-2f35-43e1-af8b-859c775cb731', 'Тяга блока сидя', 3, 10, 90),
      exercise('b7c414b1-c60e-438f-bd2e-aa9f220f0d5b', 'Обратная разводка', 3, 15, 60),
    ]),
    day('55a8f972-e196-4477-bfd1-435061c437c1', 'Legs B', [
      exercise('73aa0974-324f-41b1-bc69-a27e7311e1cd', 'Фронтальный присед', 3, 8, 150),
      exercise('ba951c1e-50d7-4d99-80b1-c8f3daca7939', 'Ягодичный мост со штангой', 3, 10, 120),
      exercise('40af86ba-bff6-4449-9070-76367ce10bca', 'Болгарские выпады', 3, 10, 90),
      exercise('386a868c-968f-41c4-a313-a674321295bb', 'Сгибания ног сидя', 3, 12, 60),
    ]),
  ],
};

export const PROGRAM_TEMPLATES: readonly ProgramTemplate[] = [SL5, RFB, HOME, UL4, PPL];

// Fewer training days get the simplest full-body program; more days get a split.
export function suggestTemplate(trainingDayCount: number): ProgramTemplate {
  if (trainingDayCount >= PPL_MIN_TRAINING_DAYS) return PPL;
  if (trainingDayCount >= UL4_MIN_TRAINING_DAYS) return UL4;
  return SL5;
}

// Typed names may carry spaces at the ends; the plan stores them trimmed.
export function isTimedExercise(name: string): boolean {
  return name.trim().endsWith(TIMED_EXERCISE_SUFFIX);
}

const roundToMinuteStep = (minutes: number): number => Math.round(minutes / MINUTE_STEP) * MINUTE_STEP;

const exerciseSeconds = (item: Exercise): number => {
  const secondsPerSet = isTimedExercise(item.name) ? item.repsMax : item.repsMax * SECONDS_PER_REP;
  return item.sets * (secondsPerSet + (item.restSec ?? 0));
};

export function workoutMinutes(target: Pick<Workout, 'exercises'>): number {
  const seconds = target.exercises.reduce((total, item) => total + exerciseSeconds(item), 0);
  return Math.max(MIN_WORKOUT_MINUTES, roundToMinuteStep(seconds / SECONDS_PER_MINUTE));
}

export function templateMinutes(template: ProgramTemplate): number {
  const total = template.workouts.reduce((sum, item) => sum + workoutMinutes(item), 0);
  return roundToMinuteStep(total / template.workouts.length);
}

// Training days are ISO weekdays (1 is Monday). The week to fill is the current one while a training day
// of it is still today or later, otherwise the next one.
export function fillableWeekStart(trainingDays: readonly number[], today: LocalDate): LocalDate {
  const currentWeek = startOfWeek(today);
  const todayWeekday = isoWeekday(today);
  const hasUpcomingDay = trainingDays.some((weekday) => weekday >= todayWeekday);
  return hasUpcomingDay ? currentWeek : addDays(currentWeek, WEEK_LENGTH_DAYS);
}

// Training day i of the week gets workout i % n, so a skipped past day still uses up its turn.
// Dates before today and locked dates get nothing.
export function layOutTemplate(input: {
  template: ProgramTemplate;
  trainingDays: readonly number[];
  weekStart: LocalDate;
  today: LocalDate;
  lockedDates: ReadonlySet<LocalDate>;
}): { date: LocalDate; workoutKey: string }[] {
  const { template, trainingDays, weekStart, today, lockedDates } = input;
  const turnOrder = [...trainingDays].sort((a, b) => a - b);
  return turnOrder.flatMap((weekday, turn) => {
    const date = addDays(weekStart, weekday - MONDAY);
    if (date < today || lockedDates.has(date)) return [];
    const next = template.workouts[turn % template.workouts.length];
    return next ? [{ date, workoutKey: next.key }] : [];
  });
}
