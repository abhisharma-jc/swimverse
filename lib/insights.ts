import { analyseSplits, fmtTime, fmtKm, pace } from './swim.ts';

export type Insight = { type: 'observation' | 'suggestion'; text: string };

/** Each rule states how much data it used and stays silent when there is too little. */
export function insights(acts: any[], splits: any[], pbs: any[], now = Date.now()): Insight[] {
  const out: Insight[] = [];
  const obs = (text: string) => out.push({ type: 'observation', text });
  const tip = (text: string) => out.push({ type: 'suggestion', text });
  const within = (from: number, to: number) => acts.filter((a) => { const d = (now - Date.parse(a.swam_on)) / 86400000; return d >= from && d < to; });
  const dist = (l: any[]) => l.reduce((n, a) => n + a.distance_m, 0);
  const recent = within(0, 28), before = within(28, 56);
  if (recent.length && before.length) {
    const change = (dist(recent) / dist(before) - 1) * 100;
    obs(`You swam ${fmtKm(dist(recent))} in the last 4 weeks and ${fmtKm(dist(before))} in the 4 weeks before (${change >= 0 ? '+' : ''}${change.toFixed(0)}%).`);
    if (change > 30) tip('That is a quick rise in volume. Consider how recovered you feel before adding more.');
  }
  const groups = new Map<string, any[]>();
  for (const a of acts) if (a.pool_m) groups.set(`${a.stroke}|${a.pool_m}`, [...(groups.get(`${a.stroke}|${a.pool_m}`) ?? []), a]);
  for (const [key, list] of groups) {
    if (list.length < 6) continue;
    const [stroke, pool] = key.split('|');
    const avg = (l: any[]) => pace(l.reduce((n, a) => n + a.duration_cs, 0), dist(l));
    const a = avg(list.slice(-6, -3)), b = avg(list.slice(-3));
    if (Math.abs(b - a) >= 100) obs(`${stroke} (${pool} m pool): average session pace over your last 3 swims was ${fmtTime(Math.abs(b - a))} per 100 m ${b < a ? 'faster' : 'slower'} than the 3 before. Different kinds of session can explain this.`);
  }
  const timed = [...acts].reverse().find((a) => splits.filter((s) => s.activity_id === a.id).length >= 3);
  if (timed) {
    const s = analyseSplits(splits.filter((x) => x.activity_id === timed.id))!;
    if (s.halves) obs(`“${timed.title}”: your second half took ${fmtTime(Math.abs(s.halves.second - s.halves.first))} ${s.halves.second > s.halves.first ? 'longer' : 'less'} than your first.`);
    if (s.spreadPct! > 5) tip(`Splits in “${timed.title}” varied by about ${s.spreadPct!.toFixed(1)}%. If even pacing was the aim, try a set at a target split.`);
  }
  const last = [...pbs].reverse().find((b) => pbs.some((o) => o.id !== b.id && o.stroke === b.stroke && o.distance_m === b.distance_m && o.course_m === b.course_m && o.achieved_on < b.achieved_on && o.time_cs > b.time_cs));
  if (last) {
    const prev = Math.min(...pbs.filter((o) => o.stroke === last.stroke && o.distance_m === last.distance_m && o.course_m === last.course_m && o.achieved_on < last.achieved_on).map((o) => o.time_cs));
    if (prev > last.time_cs) obs(`Your ${last.distance_m} m ${last.stroke} improved by ${fmtTime(prev - last.time_cs)} on ${last.achieved_on}.`);
  }
  if (!out.length) obs('Not enough data for insights yet. They appear as you log more swims, especially with splits.');
  return out;
}
