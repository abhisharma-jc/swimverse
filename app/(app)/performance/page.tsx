import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { Head, Stat, Empty } from '@/components/ui';
import { Chart } from '@/components/charts';
import { analyseSplits, fmtKm, fmtTime, pace, STROKES, courseName } from '@/lib/swim';
import { insights } from '@/lib/insights';

const day = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export default async function Performance({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireUser(), sp = await searchParams;
  const all = await q('select * from activities where user_id=$1 order by swam_on, id', [me.id]);
  const splits = await q('select s.* from splits s join activities a on a.id=s.activity_id where a.user_id=$1 order by s.activity_id, s.position', [me.id]);
  const pbs = await q('select * from pbs where user_id=$1 order by achieved_on, id', [me.id]);
  const range = ['30', '90', '365', 'all'].includes(sp.range) ? sp.range : '90';
  const stroke = sp.stroke ?? '', pool = sp.pool ?? '';
  const from = range === 'all' ? '0000' : iso(Date.now() - Number(range) * day);
  const acts = all.filter((a) => a.swam_on >= from && (!stroke || a.stroke === stroke) && (!pool || String(a.pool_m) === pool));
  const sum = (l: any[], k: string) => l.reduce((n, a) => n + a[k], 0);

  const monday = (d: string) => { const t = new Date(d); return iso(t.getTime() - ((t.getUTCDay() + 6) % 7) * day); };
  const thisWeek = monday(iso(Date.now()));
  const weeks = [...Array(12)].map((_, i) => iso(Date.parse(thisWeek) - (11 - i) * 7 * day));
  const months = [...Array(12)].map((_, i) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 11 + i); return iso(d.getTime()).slice(0, 7); });
  const short = (d: string) => d.slice(5);

  // Pace and race times are only comparable within one stroke and pool length.
  const events = [...new Set(pbs.map((b) => `${b.stroke}|${b.distance_m}|${b.course_m}`))];
  const event = events.includes(sp.event) ? sp.event : events[0];
  const [es, ed, ec] = (event ?? '||').split('|');
  const history = pbs.filter((b) => b.stroke === es && b.distance_m === +ed && b.course_m === +ec);
  let best = Infinity;
  const progression = history.map((b) => ({ label: b.achieved_on, value: (best = Math.min(best, b.time_cs)) }));

  const paceStroke = stroke || 'Freestyle';
  const paced = acts.filter((a) => a.stroke === paceStroke);
  const spread = acts.map((a) => ({ a, s: analyseSplits(splits.filter((x) => x.activity_id === a.id)) })).filter((x) => x.s?.spreadPct != null);

  return (
    <div className="single wide">
      <Head title="Performance" sub="Calculated only from what you recorded."><Link className="btn ghost" href="/performance/compare">Compare swims</Link></Head>
      <form className="card row">
        <label>Period<select name="range" defaultValue={range}><option value="30">30 days</option><option value="90">90 days</option><option value="365">1 year</option><option value="all">All time</option></select></label>
        <label>Stroke<select name="stroke" defaultValue={stroke}><option value="">All strokes</option>{STROKES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Pool<select name="pool" defaultValue={pool}><option value="">All pools</option>{[...new Set(all.map((a) => a.pool_m))].map((p) => <option key={p} value={p}>{courseName(p)}</option>)}</select></label>
        {event && <label>Event<select name="event" defaultValue={event}>{events.map((e) => { const [s, d, c] = e.split('|'); return <option key={e} value={e}>{d} m {s}, {courseName(+c)}</option>; })}</select></label>}
        <button className="btn">Apply</button>
      </form>
      {!all.length ? <Empty>Your charts appear after you <Link href="/log">log a swim</Link>.</Empty> : <>
        <div className="stats">
          <Stat label="THIS WEEK" value={fmtKm(sum(all.filter((a) => a.swam_on >= thisWeek), 'distance_m'))} />
          <Stat label="THIS MONTH" value={fmtKm(sum(all.filter((a) => a.swam_on.startsWith(months[11])), 'distance_m'))} />
          <Stat label="DISTANCE IN PERIOD" value={fmtKm(sum(acts, 'distance_m'))} note={`${acts.length} sessions`} />
          <Stat label="TIME IN PERIOD" value={fmtTime(sum(acts, 'duration_cs'), false)} />
          <Stat label="AVERAGE PACE" value={acts.length ? fmtTime(pace(sum(acts, 'duration_cs'), sum(acts, 'distance_m'))) : '—'} note="per 100 m, includes rest" />
        </div>
        <section className="card insights"><h2>Swim intelligence</h2>
          {insights(all, splits, pbs).map((i, n) => <p key={n}><b className={i.type}>{i.type === 'observation' ? 'Observation' : 'Suggestion'}</b> {i.text}</p>)}
          <small className="muted">Simple rules applied to your log. Not coaching or medical advice.</small>
        </section>
        <div className="charts">
          <Chart type="bar" title="Weekly volume" note="Last 12 weeks, all swims" format={(v) => fmtKm(Math.round(v))} data={weeks.map((w) => ({ label: short(w), value: sum(all.filter((a) => monday(a.swam_on) === w), 'distance_m') }))} />
          <Chart type="bar" title="Monthly volume" note="Last 12 months, all swims" format={(v) => fmtKm(Math.round(v))} data={months.map((m) => ({ label: m, value: sum(all.filter((a) => a.swam_on.startsWith(m)), 'distance_m') }))} />
          <Chart title={`${paceStroke} pace`} note="Session average per 100 m; lower is faster" format={(v) => fmtTime(v)} data={paced.map((a) => ({ label: short(a.swam_on), value: pace(a.duration_cs, a.distance_m) }))} />
          <Chart type="bar" title="Distance per session" note="In the selected period" format={(v) => fmtKm(Math.round(v))} data={acts.slice(-30).map((a) => ({ label: short(a.swam_on), value: a.distance_m }))} />
          <Chart title="Split consistency" note="Pace spread %; lower is steadier" format={(v) => `${v.toFixed(1)}%`} data={spread.map((x) => ({ label: short(x.a.swam_on), value: x.s!.spreadPct! }))} />
          <Chart title="Race times" note={event ? `${ed} m ${es}: every saved time` : 'Save a time under Personal bests'} format={(v) => fmtTime(v)} data={history.map((b) => ({ label: b.achieved_on, value: b.time_cs }))} />
          <Chart title="Personal best progression" note="Best time to date" format={(v) => fmtTime(v)} data={progression} />
        </div>
      </>}
    </div>
  );
}
