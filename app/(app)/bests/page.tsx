import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { addPb, deletePb, sharePb } from '@/lib/actions/swim';
import { Head, Empty, Visibility } from '@/components/ui';
import { Submit } from '@/components/client';
import { PbShareCard } from '@/components/pbcard';
import { fmtTime, courseName, STROKES, PB_DISTANCES } from '@/lib/swim';
import { today } from '@/lib/form';

export default async function Bests() {
  const me = await requireUser();
  const pbs = await q('select * from pbs where user_id=$1 order by stroke, distance_m, course_m, achieved_on, time_cs', [me.id]);
  const splits = await q('select s.* from splits s join activities a on a.id=s.activity_id where a.user_id=$1 order by s.position', [me.id]);
  const events = new Map<string, any[]>();
  for (const b of pbs) { const k = `${b.stroke}|${b.distance_m}|${b.course_m}`; events.set(k, [...(events.get(k) ?? []), b]); }
  return (
    <div className="single wide">
      <Head title="Personal bests" sub="Times are compared only within the same stroke, distance and pool length." />
      <form action={addPb} className="card row">
        <label>Stroke<select name="stroke">{STROKES.filter((s) => s !== 'Open water').map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Distance (m)<input name="distance" type="number" list="dist" min="25" required defaultValue={100} /><datalist id="dist">{PB_DISTANCES.map((d) => <option key={d} value={d} />)}</datalist></label>
        <label>Pool<select name="course"><option value="25">25 m</option><option value="50">50 m</option></select></label>
        <label>Time<input name="time" placeholder="1:04.82" required /></label>
        <label>Date<input name="date" type="date" max={today()} required /></label>
        <Submit>Add time</Submit>
      </form>
      {!events.size && <Empty>Add an existing best above, or log a competition or time-trial swim.</Empty>}
      {[...events.values()].map((list) => {
        const best = list.reduce((a, b) => (b.time_cs < a.time_cs ? b : a));
        const earlier = list.filter((x) => x.achieved_on <= best.achieved_on && x.time_cs > best.time_cs);
        const prev = earlier.length ? Math.min(...earlier.map((x) => x.time_cs)) : undefined;
        return (
          <section className="card" key={best.id}>
            <div className="row between"><div><h2>{best.distance_m} m {best.stroke}</h2><small className="muted">{courseName(best.course_m)}</small></div>
              <div className="right"><strong className="big">{fmtTime(best.time_cs)}</strong><small className="muted">{prev ? `${fmtTime(prev - best.time_cs)} faster than before` : best.achieved_on}</small></div></div>
            <details><summary>History ({list.length})</summary>
              <div className="list">{[...list].reverse().map((x) => (
                <div key={x.id}><span><strong>{fmtTime(x.time_cs)}</strong><small>{x.achieved_on} · {x.source}{x.activity_id && <> · <Link href={`/activity/${x.activity_id}`}>view swim</Link></>}</small></span>
                  <form action={deletePb}><input type="hidden" name="id" value={x.id} /><Submit className="link danger" confirm="Delete this time and any posts about it?">Delete</Submit></form></div>))}</div>
            </details>
            <details><summary>Share card</summary>
              <PbShareCard b={best} prev={prev} username={me.username} splits={splits.filter((s) => s.activity_id === best.activity_id)} />
              <form action={sharePb} className="row"><input type="hidden" name="id" value={best.id} /><label>Caption<input name="body" maxLength={500} /></label><Visibility value={me.default_visibility} /><Submit>Publish to feed</Submit></form>
            </details>
          </section>
        );
      })}
    </div>
  );
}
