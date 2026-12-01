export interface TimedValue {
  // Milliseconds since epoch.
  readonly t: number;
  readonly value: number;
}

// Mean of the points inside the trailing window that ends at each point: the window is (t - windowMs, t].
// Points must be sorted by time ascending; each output point keeps its own time.
export function trailingMean(points: readonly TimedValue[], windowMs: number): TimedValue[] {
  let start = 0;
  let sum = 0;
  return points.map((point, end) => {
    sum += point.value;
    let oldest = points[start];
    while (oldest !== undefined && oldest.t <= point.t - windowMs) {
      sum -= oldest.value;
      start += 1;
      oldest = points[start];
    }
    return { t: point.t, value: sum / (end - start + 1) };
  });
}
