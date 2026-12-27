import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { leaderboard } from '@/lib/queries';
import { toggleChallenge } from '@/lib/actions/groups';
import { createPost } from '@/lib/actions/social';
import { Head, Avatar, Visibility } from '@/components/ui';
import { Submit } from '@/components/client';
import { fmtKm } from '@/lib/swim';

export default async function Challenge({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ level?: string }> }) {
  const me = await requireUser(), id = Number((await params).id) || 0;
  const c = await one(`select * from challenges c where id=$1 and (club_id is null or exists(select 1 from club_members m where m.club_id=c.club_id and m.user_id=$2 and m.status='accepted'))`, [id, me.id]);
  if (!c) notFound();
  const level = (await searchParams).level ?? '';
  const all = await leaderboard(id, me.id);
  const board = all.filter((r) => !level || r.level === level);
  const mine = all.find((r) => r.id === me.id);
  const show = (v: number) => (c.metric === 'distance' ? fmtKm(v) : `${v} days`);
  const complete = mine && mine.value >= c.target;
  return (
    <div className="single">
      <Head title={c.title} sub={`${c.starts_on} to ${c.ends_on} · target ${show(c.target)}`}>
        <form action={toggleChallenge}><input type="hidden" name="id" value={id} /><Submit className={mine ? 'btn ghost' : 'btn'}>{mine ? 'Leave' : 'Join'}</Submit></form>
      </Head>
      {c.about && <p>{c.about}</p>}
      {mine && <div className="card"><h2>Your progress</h2><progress max={c.target} value={mine.value} /><p>{show(mine.value)} · {Math.min(100, Math.round((mine.value / c.target) * 100))}%</p></div>}
      {complete && <form action={createPost} className="card row"><input type="hidden" name="body" value={`I completed the “${c.title}” challenge! 🏊`} /><Visibility value={me.default_visibility} /><Submit>Share completion</Submit></form>}
      <div className="card"><div className="row between"><h2>Leaderboard</h2>
        <form className="row"><label>Level<select name="level" defaultValue={level}><option value="">All</option>{['Beginner', 'Intermediate', 'Advanced', 'Elite', 'Masters'].map((x) => <option key={x}>{x}</option>)}</select></label><button className="btn ghost">Show</button></form></div>
        <p className="muted">Joining shows your challenge total to other participants, including from private swims.</p>
        <div className="list">{board.map((r, i) => <Link key={r.id} href={`/u/${r.username}`}><b>{i + 1}</b><Avatar u={r} size={30} /><span><strong>{r.name}</strong><small>{r.level}</small></span><span><strong>{show(r.value)}</strong>{r.value >= c.target && <small>complete ✓</small>}</span></Link>)}</div>
      </div>
    </div>
  );
}
