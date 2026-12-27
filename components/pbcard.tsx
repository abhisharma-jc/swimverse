import { fmtTime, courseName } from '@/lib/swim';
import { DownloadCard } from './client';

export function PbShareCard({ b, prev, username, splits }: { b: any; prev?: number; username: string; splits: { distance_m: number; time_cs: number }[] }) {
  const id = `pb-${b.id}`;
  return (
    <div className="stack">
      <svg id={id} className="pbcard" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080" fontFamily="Arial, sans-serif" role="img" aria-label="Personal best card">
        <rect width="1080" height="1080" fill="#0a1f33" />
        {[860, 920, 980].map((y) => <path key={y} d={`M0 ${y} q 135 -40 270 0 t 270 0 t 270 0 t 270 0`} fill="none" stroke="#4fb3ab" strokeOpacity="0.35" strokeWidth="6" />)}
        <text x="80" y="120" fill="#8fd8d1" fontSize="34" letterSpacing="8">SWIMVERSE · PERSONAL BEST</text>
        <text x="80" y="270" fill="#fff" fontSize="72" fontWeight="bold">{b.distance_m} m {b.stroke}</text>
        <text x="80" y="325" fill="#b8c4cf" fontSize="34">{courseName(b.course_m)} · {b.achieved_on}</text>
        <text x="70" y="540" fill="#fff" fontSize="190" fontWeight="bold">{fmtTime(b.time_cs)}</text>
        <text x="80" y="620" fill="#8fd8d1" fontSize="40">{prev ? `${fmtTime(prev - b.time_cs)} faster than ${fmtTime(prev)}` : 'First recorded time'}</text>
        {splits.slice(0, 8).map((s, i) => <text key={i} x={80 + (i % 4) * 240} y={700 + Math.floor(i / 4) * 55} fill="#b8c4cf" fontSize="34">{s.distance_m} m  {fmtTime(s.time_cs)}</text>)}
        <text x="80" y="830" fill="#fff" fontSize="40">@{username}</text>
        <text x="1000" y="830" textAnchor="end" fill="#b8c4cf" fontSize="28">{b.source}</text>
      </svg>
      <DownloadCard id={id} name={`pb-${b.distance_m}-${b.stroke}.png`} />
    </div>
  );
}
