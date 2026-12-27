// Pure swimming calculations. All times are integer centiseconds, all distances metres.
export const STROKES = ['Freestyle', 'Backstroke', 'Breaststroke', 'Butterfly', 'IM', 'Open water'] as const;
export const PB_DISTANCES = [25, 50, 100, 200, 400, 800, 1500];

/** Accepts "28.2", "1:04.82", "1:06:14". Returns null when not a positive time. */
export function parseTime(input: string): number | null {
  const s = input.trim();
  if (!/^(\d{1,2}:)?(\d{1,3}:)?\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  const parts = s.split(':').map(Number);
  if (parts.length > 1 && parts.slice(1).some((p) => p >= 60)) return null;
  const cs = Math.round(parts.reduce((t, p) => t * 60 + p, 0) * 100);
  return cs > 0 && cs <= 24 * 360000 ? cs : null;
}

export function fmtTime(cs: number, decimals = true): string {
  const v = Math.round(Math.abs(cs));
  const t = decimals ? v : Math.round(v / 100) * 100;
  const h = Math.floor(t / 360000), m = Math.floor((t % 360000) / 6000), s = Math.floor((t % 6000) / 100), c = t % 100;
  const p = (n: number) => String(n).padStart(2, '0');
  const frac = decimals ? '.' + p(c) : '';
  if (h) return `${h}:${p(m)}:${p(s)}${frac}`;
  if (m) return `${m}:${p(s)}${frac}`;
  return decimals ? `${s}${frac}` : `0:${p(s)}`;
}

export const pace = (timeCs: number, distanceM: number, per = 100) => (timeCs * per) / distanceM;
export const speed = (timeCs: number, distanceM: number) => distanceM / (timeCs / 100);
export const fmtKm = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m % 1000 ? 1 : 0)} km` : `${m} m`);

export type Split = { distance_m: number; time_cs: number; strokes?: number | null };

export function analyseSplits(splits: Split[]) {
  if (!splits.length) return null;
  let dist = 0, time = 0;
  const rows = splits.map((s, i) => {
    const from = dist;
    dist += s.distance_m; time += s.time_cs;
    const prev = splits[i - 1];
    return {
      ...s, from, to: dist, cumulative: time, pace100: pace(s.time_cs, s.distance_m),
      change: prev && prev.distance_m === s.distance_m ? s.time_cs - prev.time_cs : null,
    };
  });
  // Halves are only reported when a split ends exactly at the halfway mark.
  const mid = rows.find((r) => r.to * 2 === dist);
  const halves = mid ? { first: mid.cumulative, second: time - mid.cumulative } : null;
  const paces = rows.map((r) => r.pace100);
  const mean = paces.reduce((a, b) => a + b, 0) / paces.length;
  const sd = Math.sqrt(paces.reduce((a, b) => a + (b - mean) ** 2, 0) / paces.length);
  const byPace = [...rows].sort((a, b) => a.pace100 - b.pace100);
  return {
    rows, distance: dist, time, halves, fastest: byPace[0], slowest: byPace[byPace.length - 1],
    average: time / rows.length, spreadPct: rows.length > 1 ? (sd / mean) * 100 : null,
  };
}

/** Stroke numbers for one swim over one pool length. Null without a recorded stroke count. */
export function strokeMetrics(timeCs: number, distanceM: number, strokes: number | null | undefined, poolM: number) {
  if (!strokes || !poolM) return null;
  const lengths = distanceM / poolM;
  if (lengths <= 0) return null;
  const perLength = strokes / lengths;
  return {
    perLength, distancePerStroke: distanceM / strokes, rate: strokes / (timeCs / 6000),
    swolf: timeCs / 100 / lengths + perLength,
  };
}

export const isPbDistance = (m: number) => PB_DISTANCES.includes(m);
export const courseName = (m: number) => (m === 50 ? 'Long course (50 m)' : m === 25 ? 'Short course (25 m)' : m === 0 ? 'Open water' : `${m} m pool`);
