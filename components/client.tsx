'use client';
import { useSearchParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState, useActionState, startTransition } from 'react';
import { useFormStatus } from 'react-dom';
import { logSwim } from '@/lib/actions/swim';
import { STROKES, parseTime, fmtTime } from '@/lib/swim';
import { Icon } from './icons';

export function Flash() {
  const sp = useSearchParams();
  const error = sp.get('error'), ok = sp.get('ok');
  if (!error && !ok) return null;
  return <div className={`flash ${error ? 'bad' : ''}`} role={error ? 'alert' : 'status'} key={error ?? ok}>{error ?? ok}</div>;
}

export function Nav({ items, className }: { items: [string, string, string, number?][]; className: string }) {
  const path = usePathname();
  return (
    <nav className={className} aria-label="Main">
      {items.map(([href, icon, label, badge]) => (
        <Link key={href} href={href} className={path === href || path.startsWith(href + '/') ? 'on' : ''} aria-current={path === href ? 'page' : undefined}>
          <span aria-hidden><Icon name={icon} /></span> {label} {badge ? <b className="badge">{badge}</b> : null}
        </Link>
      ))}
    </nav>
  );
}

export function Submit({ children, className = 'btn', confirm, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...p} className={className} disabled={pending} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {pending ? 'Working…' : children}
    </button>
  );
}

export function CopyLink({ path }: { path: string }) {
  const [label, setLabel] = useState('Copy link');
  return (
    <button type="button" className="link" onClick={async () => {
      try { await navigator.clipboard.writeText(location.origin + path); setLabel('Copied'); } catch { setLabel(location.origin + path); }
    }}>{label}</button>
  );
}

/** Turns the on-page SVG card into a PNG download. */
export function DownloadCard({ id, name }: { id: string; name: string }) {
  return (
    <button type="button" className="btn ghost" onClick={() => {
      const svg = document.getElementById(id);
      if (!svg) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 1080;
        c.getContext('2d')!.drawImage(img, 0, 0, 1080, 1080);
        const a = document.createElement('a');
        a.href = c.toDataURL('image/png'); a.download = name; a.click();
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    }}>Download image</button>
  );
}

type Row = Record<string, string>;
function Rows({ name, rows, set, cols, add, label }: {
  name: string; rows: Row[]; set: (r: Row[]) => void; add: () => Row; label: string;
  cols: { key: string; label: string; options?: readonly string[]; placeholder?: string }[];
}) {
  return (
    <>
      <input type="hidden" name={name} value={JSON.stringify(rows)} />
      {rows.map((r, i) => (
        <div className="row-line" key={i}>
          {cols.map((c) => (
            <label key={c.key}>{c.label}
              {c.options ? (
                <select value={r[c.key]} onChange={(e) => set(rows.map((x, j) => (j === i ? { ...x, [c.key]: e.target.value } : x)))}>
                  {c.options.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : (
                <input value={r[c.key]} placeholder={c.placeholder} onChange={(e) => set(rows.map((x, j) => (j === i ? { ...x, [c.key]: e.target.value } : x)))} />
              )}
            </label>
          ))}
          <button type="button" className="link" aria-label={`Remove ${label} ${i + 1}`} onClick={() => set(rows.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <button type="button" className="btn ghost small" onClick={() => set([...rows, add()])}>Add {label}</button>
    </>
  );
}

export function SwimForm({ date, visibility }: { date: string; visibility: string }) {
  const [state, action, pending] = useActionState(logSwim, null);
  const [setting, setSetting] = useState('pool');
  const [pool, setPool] = useState('25');
  const [sets, setSets] = useState<Row[]>([]);
  const [splits, setSplits] = useState<Row[]>([]);
  const [today, setToday] = useState(date);
  useEffect(() => { const d = new Date(); setToday(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)); }, []);
  const splitTotal = splits.reduce((n, s) => n + (Number(s.distance) || 0), 0);
  const splitTime = splits.reduce((n, s) => n + (parseTime(s.time || '') ?? 0), 0);
  const setTotal = sets.reduce((n, s) => n + (Number(s.reps) || 1) * (Number(s.distance) || 0), 0);
  const auto = splitTotal || setTotal;

  return (
    // Submitted by hand so that a rejected entry keeps everything the swimmer typed.
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <div className="grid2">
        <label>Session name<input name="title" required maxLength={80} placeholder="Morning aerobic" /></label>
        <label>Date<input type="date" name="date" required key={today} defaultValue={today} /></label>
        <label>Start time (optional)<input type="time" name="start" /></label>
        <label>Session type<select name="kind"><option>Training</option><option>Competition</option><option>Time trial</option></select></label>
        <label>Where<select name="setting" value={setting} onChange={(e) => setSetting(e.target.value)}><option value="pool">Pool</option><option value="open">Open water</option></select></label>
        {setting === 'pool' && (
          <label>Pool length (metres)<input name="pool" type="number" min="10" max="100" step="0.01" list="pools" value={pool} onChange={(e) => setPool(e.target.value)} />
            <datalist id="pools"><option value="25" /><option value="50" /></datalist></label>
        )}
        {setting === 'pool' && <label>Main stroke<select name="stroke">{STROKES.filter((s) => s !== 'Open water').map((s) => <option key={s}>{s}</option>)}</select></label>}
        <label>Total distance (m)<input name="distance" type="number" min="1" placeholder={auto ? `${auto} (from sets or splits)` : '2000'} /></label>
        <label>Total time<input name="duration" placeholder={splitTime ? `${fmtTime(splitTime)} (from splits)` : '45:00 or 1:04.82'} /></label>
      </div>
      {setting === 'pool' && pool && auto ? <p className="muted">{+(auto / Number(pool)).toFixed(1)} lengths</p> : null}

      <fieldset><legend>Sets (optional)</legend>
        <Rows name="sets" rows={sets} set={setSets} label="set"
          add={() => ({ reps: '4', distance: '100', stroke: 'Freestyle', time: '', rest: '', strokes: '' })}
          cols={[{ key: 'reps', label: 'Repeats' }, { key: 'distance', label: 'Metres each' }, { key: 'stroke', label: 'Stroke', options: STROKES },
            { key: 'time', label: 'Avg time each', placeholder: '1:25' }, { key: 'rest', label: 'Rest (s)' }, { key: 'strokes', label: 'Strokes / length' }]} />
      </fieldset>
      <fieldset><legend>Splits (optional, for timed swims)</legend>
        <Rows name="splits" rows={splits} set={setSplits} label="split"
          add={() => ({ distance: splits.at(-1)?.distance ?? '50', time: '', strokes: '' })}
          cols={[{ key: 'distance', label: 'Metres' }, { key: 'time', label: 'Time', placeholder: '29.10' }, { key: 'strokes', label: 'Strokes (optional)' }]} />
      </fieldset>

      <label>Private notes<textarea name="notes" rows={3} maxLength={2000} /></label>
      <label>Photo (optional, up to 5 MB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /></label>
      <div className="grid2">
        <label>Who can see this swim<select name="visibility" defaultValue={visibility}><option value="private">Only me</option><option value="followers">Followers</option><option value="public">Everyone</option></select></label>
        <label>Caption for your post<input name="caption" maxLength={500} placeholder="How did it feel?" /></label>
      </div>
      <label className="check"><input type="checkbox" name="share" /> Also post this swim to the feed</label>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? 'Saving…' : 'Save swim'}</button>
    </form>
  );
}
