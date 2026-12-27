// Small server-rendered SVG charts. Hover a point or bar to read its value.
type Point = { label: string; value: number };
const W = 600, H = 200, L = 58, R = 10, T = 12, B = 24;

export function Chart({ title, note, data, format, type = 'line' }: { title: string; note?: string; data: Point[]; format: (v: number) => string; type?: 'line' | 'bar' }) {
  const enough = type === 'bar' ? data.some((d) => d.value > 0) : data.length > 1;
  const values = data.map((d) => d.value);
  let min = type === 'bar' ? 0 : Math.min(...values), max = Math.max(...values);
  if (type === 'line') { const pad = (max - min) * 0.1 || max * 0.05 || 1; min = Math.max(0, min - pad); max += pad; }
  if (max === min) max = min + 1;
  const x = (i: number) => (type === 'bar' ? L + ((i + 0.5) * (W - L - R)) / data.length : L + (i * (W - L - R)) / Math.max(1, data.length - 1));
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const bw = Math.min(28, ((W - L - R) / Math.max(1, data.length)) * 0.65);
  return (
    <figure className="card chart">
      <figcaption><strong>{title}</strong>{note && <small>{note}</small>}</figcaption>
      {!enough ? <p className="muted">Not enough recorded data for this chart yet.</p> : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}`}>
          {[min, (min + max) / 2, max].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{format(v)}</text></g>)}
          {type === 'line' && <polyline className="line" points={data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ')} />}
          {data.map((d, i) => type === 'bar'
            ? <rect key={i} className="bar" x={x(i) - bw / 2} y={y(d.value)} width={bw} height={Math.max(0, H - B - y(d.value))} rx="3"><title>{`${d.label}: ${format(d.value)}`}</title></rect>
            : <circle key={i} className="dot" cx={x(i)} cy={y(d.value)} r="4"><title>{`${d.label}: ${format(d.value)}`}</title></circle>)}
          <text x={x(0)} y={H - 6} textAnchor="start">{data[0].label}</text>
          <text x={x(data.length - 1)} y={H - 6} textAnchor="end">{data[data.length - 1].label}</text>
        </svg>
      )}
    </figure>
  );
}
