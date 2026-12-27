import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { Head, Empty } from '@/components/ui';
import { analyseSplits, strokeMetrics, fmtTime, fmtKm, pace } from '@/lib/swim';

export default async function Compare({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const me = await requireUser(), sp = await searchParams;
  const acts = await q('select * from activities where user_id=$1 order by swam_on desc, id desc', [me.id]);
  const a = acts.find((x) => x.id === Number(sp.a)), b = acts.find((x) => x.id === Number(sp.b));
  const load = async (id: number) => analyseSplits(await q('select * from splits where activity_id=$1 order by position', [id]));
  const sa = a && b ? await load(a.id) : null, sb = a && b ? await load(b.id) : null;
  const diff = (x: number, y: number) => (x === y ? 'same' : `${y > x ? '+' : '−'}${fmtTime(y - x)}`);
  const strokes = (x: any, s: ReturnType<typeof analyseSplits>) => {
    const l = s?.rows.filter((r) => r.strokes) ?? [];
    const m = l.length ? strokeMetrics(l.reduce((n, r) => n + r.time_cs, 0), l.reduce((n, r) => n + r.distance_m, 0), l.reduce((n, r) => n + r.strokes!, 0), x.pool_m) : null;
    return m ? `${m.distancePerStroke.toFixed(2)} m/stroke` : 'not recorded';
  };
  const Select = ({ name, value }: { name: string; value?: number }) => (
    <label>Swim {name.toUpperCase()}<select name={name} defaultValue={value}>{acts.map((x) => <option key={x.id} value={x.id}>{x.swam_on} · {x.title} · {x.distance_m} m</option>)}</select></label>
  );
  return (
    <div className="single wide">
      <Head title="Compare swims" sub="Differences are shown as B minus A." />
      {acts.length < 2 ? <Empty>Log at least two swims to compare them. <Link href="/log">Log a swim</Link></Empty> :
        <form className="card row"><Select name="a" value={a?.id} /><Select name="b" value={b?.id ?? acts.find((x) => x.id !== a?.id)?.id} /><button className="btn">Compare</button></form>}
      {a && b && <div className="card scroll">
        {(a.stroke !== b.stroke || a.pool_m !== b.pool_m) && <p className="error">These swims differ in stroke or pool length, so times are not directly comparable.</p>}
        <table><thead><tr><th /><th>A</th><th>B</th><th>Difference</th></tr></thead><tbody>
          <tr><th>Swim</th><td>{a.title}<br /><small>{a.swam_on}</small></td><td>{b.title}<br /><small>{b.swam_on}</small></td><td /></tr>
          <tr><th>Distance</th><td>{fmtKm(a.distance_m)}</td><td>{fmtKm(b.distance_m)}</td><td>{b.distance_m - a.distance_m} m</td></tr>
          <tr><th>Time</th><td>{fmtTime(a.duration_cs)}</td><td>{fmtTime(b.duration_cs)}</td><td>{diff(a.duration_cs, b.duration_cs)}</td></tr>
          <tr><th>Pace / 100 m</th><td>{fmtTime(pace(a.duration_cs, a.distance_m))}</td><td>{fmtTime(pace(b.duration_cs, b.distance_m))}</td><td>{diff(pace(a.duration_cs, a.distance_m), pace(b.duration_cs, b.distance_m))}</td></tr>
          <tr><th>Stroke</th><td>{strokes(a, sa)}</td><td>{strokes(b, sb)}</td><td /></tr>
          {sa && sb && sa.rows.map((r, i) => { const o = sb.rows[i]; return o && o.distance_m === r.distance_m && o.to === r.to ? (
            <tr key={i}><th>{r.from}–{r.to} m</th><td>{fmtTime(r.time_cs)}</td><td>{fmtTime(o.time_cs)}</td><td>{diff(r.time_cs, o.time_cs)}</td></tr>) : null; })}
        </tbody></table>
      </div>}
    </div>
  );
}
