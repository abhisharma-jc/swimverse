import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { Head, Empty } from '@/components/ui';
import { fmtKm, fmtTime, pace, STROKES, courseName } from '@/lib/swim';

export default async function Activities({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireUser(), sp = await searchParams;
  const all = await q('select * from activities where user_id=$1 order by swam_on desc, id desc', [me.id]);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? '') ? sp.month : new Date().toISOString().slice(0, 7);
  const first = new Date(month + '-01');
  const shift = (n: number) => { const d = new Date(first); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const list = all.filter((a) => (!sp.from || a.swam_on >= sp.from) && (!sp.to || a.swam_on <= sp.to) && (!sp.stroke || a.stroke === sp.stroke)
    && (!sp.pool || String(a.pool_m) === sp.pool) && (!sp.kind || a.kind === sp.kind) && (!sp.min || a.distance_m >= Number(sp.min)));
  return (
    <div className="single wide">
      <Head title="Training history"><Link className="btn" href="/log">+ Log a swim</Link></Head>
      <div className="card">
        <div className="row between"><Link href={`?month=${shift(-1)}`}>← Previous</Link><strong>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong><Link href={`?month=${shift(1)}`}>Next →</Link></div>
        <div className="calendar">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <b key={d}>{d}</b>)}
          {[...Array((first.getUTCDay() + 6) % 7)].map((_, i) => <span key={'x' + i} />)}
          {[...Array(days)].map((_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, '0')}`;
            const m = all.filter((a) => a.swam_on === date).reduce((n, a) => n + a.distance_m, 0);
            return m ? <Link key={date} className="swam" href={`?month=${month}&from=${date}&to=${date}`}>{i + 1}<small>{fmtKm(m)}</small></Link> : <span key={date}>{i + 1}</span>;
          })}
        </div>
      </div>
      <form className="card row">
        <label>From<input type="date" name="from" defaultValue={sp.from} /></label><label>To<input type="date" name="to" defaultValue={sp.to} /></label>
        <label>Stroke<select name="stroke" defaultValue={sp.stroke}><option value="">Any</option>{STROKES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Pool<select name="pool" defaultValue={sp.pool}><option value="">Any</option>{[...new Set(all.map((a) => a.pool_m))].map((p) => <option key={p} value={p}>{courseName(p)}</option>)}</select></label>
        <label>Type<select name="kind" defaultValue={sp.kind}><option value="">Any</option><option>Training</option><option>Competition</option><option>Time trial</option></select></label>
        <label>At least (m)<input type="number" name="min" defaultValue={sp.min} min="0" /></label>
        <button className="btn">Filter</button><Link href="/activities">Clear</Link>
      </form>
      {list.length ? <div className="card list">{list.slice(0, 200).map((a) => (
        <Link key={a.id} href={`/activity/${a.id}`}><span><strong>{a.title}</strong><small>{a.swam_on} · {a.kind} · {a.stroke} · {courseName(a.pool_m)}{a.source === 'import' ? ' · imported' : ''}</small></span>
          <span><strong>{fmtKm(a.distance_m)}</strong><small>{fmtTime(a.duration_cs)} · {fmtTime(pace(a.duration_cs, a.distance_m))} /100m</small></span></Link>))}</div>
        : <Empty>{all.length ? 'No swims match these filters.' : 'No swims yet.'}</Empty>}
    </div>
  );
}
