const SECONDS_PER_MINUTE = 60;

// Prototype rest clock: minutes without padding, seconds with two digits ("1:05", "0:45").
export const formatRestClock = (totalSeconds: number): string => {
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${Math.floor(totalSeconds / SECONDS_PER_MINUTE)}:${String(seconds).padStart(2, '0')}`;
};
