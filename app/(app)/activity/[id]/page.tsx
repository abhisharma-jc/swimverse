import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { deleteActivity, confirmPb, setActivityVisibility } from '@/lib/actions/swim';
import { Head, Stat, Visibility } from '@/components/ui';
import { Submit } from '@/components/client';
import { Chart } from '@/components/charts';
import { analyseSplits, strokeMetrics, fmtTime, fmtKm, pace, speed, courseName, isPbDistance } from '@/lib/swim';

export default async function Activity({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser(), id = Number((await params).id) || 0;
  const a = await one(`select a.*, u.username, u.name from activities a join users u on u.id=a.user_id where a.id=$2 and can_see($1,a.user_id,a.visibility)`, [me.id, id]);
  if (!a) notFound();
  const sets = await q('select * from sets where activity_id=$1 order by position', [id]);
  const splits = await q('select * from splits where activity_id=$1 order by position', [id]);
  const s = analyseSplits(splits);
  const mine = a.user_id === me.id;
  const eligible = mine && a.kind !== 'Training' && a.stroke !== 'Open water' && isPbDistance(a.distance_m) && !(await one('select 1 from pbs where activity_id=$1', [id]));
  const hasStrokes = splits.some((x) => x.strokes) && a.pool_m > 0;
  return (
    <div className="single wide">
      <Head title={a.title} sub={`${a.swam_on}${a.start_time ? ' ' + a.start_time : ''} · ${a.kind} · ${courseName(a.pool_m)} · ${a.stroke}`}>
        {!mine && <Link href={`/u/${a.username}`}>{a.name}</Link>}
      </Head>
      <div className="stats">
        <Stat label="DISTANCE" value={fmtKm(a.distance_m)} note={a.pool_m ? `${+(a.distance_m / a.pool_m).toFixed(1)} lengths` : undefined} />
        <Stat label="TOTAL TIME" value={fmtTime(a.duration_cs)} />
        <Stat label="PACE / 100 M" value={fmtTime(pace(a.duration_cs, a.distance_m))} note={`${fmtTime(pace(a.duration_cs, a.distance_m, 50))} per 50 m · includes any rest`} />
        <Stat label="SPEED" value={`${speed(a.duration_cs, a.distance_m).toFixed(2)} m/s`} />
      </div>
      {a.media_id && <img className="photo" src={`/media/${a.media_id}`} alt="Photo from this swim" />}
      {eligible && <form action={confirmPb} className="card row"><input type="hidden" name="id" value={id} /><span>This is a full {a.distance_m} m {a.kind.toLowerCase()} swim. Save {fmtTime(a.duration_cs)} to your bests?</span><Submit>Save time</Submit></form>}
      {s && <>
        <div className="stats">
          <Stat label="AVERAGE SPLIT" value={fmtTime(s.average)} />
          <Stat label="FASTEST PACE" value={fmtTime(s.fastest.pace100)} note={`${s.fastest.from}–${s.fastest.to} m`} />
          <Stat label="SLOWEST PACE" value={fmtTime(s.slowest.pace100)} note={`${s.slowest.from}–${s.slowest.to} m`} />
          {s.spreadPct !== null && <Stat label="PACE SPREAD" value={`±${s.spreadPct.toFixed(1)}%`} note="lower is steadier" />}
          {s.halves && <Stat label="FIRST / SECOND HALF" value={`${fmtTime(s.halves.first)} / ${fmtTime(s.halves.second)}`} note={s.halves.second <= s.halves.first ? `negative split by ${fmtTime(s.halves.first - s.halves.second)}` : `${fmtTime(s.halves.second - s.halves.first)} slower`} />}
        </div>
        <div className="card scroll"><table>
          <thead><tr><th>Split</th><th>Time</th><th>Cumulative</th><th>Change</th><th>Per 100 m</th>{hasStrokes && <><th>Strokes/length</th><th>m/stroke</th><th>Strokes/min</th><th>SWOLF</th></>}</tr></thead>
          <tbody>{s.rows.map((r, i) => { const m = strokeMetrics(r.time_cs, r.distance_m, r.strokes, a.pool_m); return (
            <tr key={i}><td>{r.from}–{r.to} m</td><td>{fmtTime(r.time_cs)}</td><td>{fmtTime(r.cumulative)}</td><td>{r.change === null ? '—' : `${r.change > 0 ? '+' : r.change < 0 ? '−' : ''}${fmtTime(r.change)}`}</td><td>{fmtTime(r.pace100)}</td>
              {hasStrokes && <><td>{m ? m.perLength.toFixed(1) : '—'}</td><td>{m ? m.distancePerStroke.toFixed(2) : '—'}</td><td>{m ? m.rate.toFixed(0) : '—'}</td><td>{m ? m.swolf.toFixed(1) : '—'}</td></>}</tr>); })}</tbody>
        </table>{hasStrokes && <p className="muted">Stroke figures come from the counts you entered and include push-offs.</p>}</div>
        <Chart title="Pace by split" note="Per 100 m; lower is faster" format={(v) => fmtTime(v)} data={s.rows.map((r) => ({ label: `${r.to} m`, value: r.pace100 }))} />
      </>}
      {sets.length > 0 && <div className="card scroll"><table>
        <thead><tr><th>Set</th><th>Stroke</th><th>Avg time</th><th>Rest</th><th>Strokes/length</th></tr></thead>
        <tbody>{sets.map((x) => <tr key={x.id}><td>{x.reps} × {x.distance_m} m</td><td>{x.stroke}</td><td>{x.time_cs ? fmtTime(x.time_cs) : '—'}</td><td>{x.rest_s != null ? `${x.rest_s} s` : '—'}</td><td>{x.strokes_per_length ?? '—'}</td></tr>)}</tbody>
      </table></div>}
      {mine && <>
        {a.notes && <div className="card"><h2>Your notes</h2><p className="body">{a.notes}</p></div>}
        <div className="card row">
          <form action={setActivityVisibility} className="row"><input type="hidden" name="id" value={id} /><Visibility value={a.visibility} /><Submit className="btn ghost">Update</Submit></form>
          <Link href={`/performance/compare?a=${id}`}>Compare with another swim</Link>
          <form action={deleteActivity}><input type="hidden" name="id" value={id} /><Submit className="link danger" confirm="Delete this swim and its posts?">Delete swim</Submit></form>
        </div>
      </>}
    </div>
  );
}
