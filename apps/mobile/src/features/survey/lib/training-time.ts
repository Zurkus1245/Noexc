// Training time of day as the app edits it: HH:MM in the client's zone (the contract accepts any minute).
export const TRAINING_TIME_PRESETS = ['07:00', '12:00', '18:00', '20:00'] as const;
export const DEFAULT_TRAINING_TIME = '18:00';
export const TRAINING_TIME_STEP_MINUTES = 5;

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const PAD = 2;

const toMinutes = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
};

const fromMinutes = (total: number): string => {
  const wrapped = ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(wrapped / MINUTES_PER_HOUR);
  return `${String(hours).padStart(PAD, '0')}:${String(wrapped % MINUTES_PER_HOUR).padStart(PAD, '0')}`;
};

export const isPresetTime = (time: string): boolean => (TRAINING_TIME_PRESETS as readonly string[]).includes(time);

// One hour forward or back; past midnight wraps to the other end of the day.
export const shiftHour = (time: string, direction: 1 | -1): string => fromMinutes(toMinutes(time) + direction * MINUTES_PER_HOUR);

// To the next step on the 5-minute grid in that direction (17:03 → 17:05 or 17:00), staying within the same hour.
export const shiftMinutes = (time: string, direction: 1 | -1): string => {
  const total = toMinutes(time);
  const minutes = total % MINUTES_PER_HOUR;
  const onGrid = minutes % TRAINING_TIME_STEP_MINUTES === 0;
  const stepped =
    direction === 1
      ? Math.floor(minutes / TRAINING_TIME_STEP_MINUTES) * TRAINING_TIME_STEP_MINUTES + TRAINING_TIME_STEP_MINUTES
      : onGrid
        ? minutes - TRAINING_TIME_STEP_MINUTES
        : Math.floor(minutes / TRAINING_TIME_STEP_MINUTES) * TRAINING_TIME_STEP_MINUTES;
  const wrapped = ((stepped % MINUTES_PER_HOUR) + MINUTES_PER_HOUR) % MINUTES_PER_HOUR;
  return fromMinutes(total - minutes + wrapped);
};

export const hoursOf = (time: string): string => time.slice(0, PAD);
export const minutesOf = (time: string): string => time.slice(PAD + 1);

const HOURS_MAX = 23;
const MINUTES_MAX = MINUTES_PER_HOUR - 1;
const TYPED_PART = /^\d{1,2}$/;

// A typed hour (0–23) or minute (0–59) put into the time; anything else is not a time and gives null.
export const withTypedPart = (time: string, part: 'hours' | 'minutes', text: string): string | null => {
  const value = Number(text);
  if (!TYPED_PART.test(text) || value > (part === 'hours' ? HOURS_MAX : MINUTES_MAX)) return null;
  const total = toMinutes(time);
  return part === 'hours'
    ? fromMinutes(value * MINUTES_PER_HOUR + (total % MINUTES_PER_HOUR))
    : fromMinutes(total - (total % MINUTES_PER_HOUR) + value);
};
