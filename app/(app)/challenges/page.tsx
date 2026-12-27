import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { createChallenge } from '@/lib/actions/groups';
import { Head, Empty } from '@/components/ui';
import { Submit } from '@/components/client';
import { today } from '@/lib/form';
import { fmtKm } from '@/lib/swim';

export default async function Challenges({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  const me = await requireUser(), club = (await searchParams).club;
  const list = await q(`select c.*, (select count(*) from challenge_members m where m.challenge_id=c.id)::int as members,
      exists(select 1 from challenge_members m where m.challenge_id=c.id and m.user_id=$1) as joined
    from challenges c where c.club_id is null or exists(select 1 from club_members m where m.club_id=c.club_id and m.user_id=$1 and m.status='accepted')
    order by (ends_on < current_date), ends_on limit 100`, [me.id]);
  const clubs = await q(`select c.id,c.name from clubs c join club_members m on m.club_id=c.id where m.user_id=$1 and m.role='admin'`, [me.id]);
  return (
    <div className="single wide">
      <Head title="Challenges" sub="Steady, sensible goals. At most 10 km a day counts towards any challenge." />
      <div className="tiles">{list.map((c) => <Link key={c.id} href={`/challenges/${c.id}`} className="card"><small>{c.ends_on < today() ? 'FINISHED' : c.joined ? 'JOINED ✓' : 'OPEN'}</small><h2>{c.title}</h2><p>{c.metric === 'distance' ? fmtKm(c.target) : `${c.target} sessions`}</p><small className="muted">{c.starts_on} to {c.ends_on} · {c.members} swimming</small></Link>)}</div>
      {!list.length && <Empty>No challenges yet. Create the first one.</Empty>}
      <details className="card" open={!!club}><summary>Create a challenge</summary>
        <form action={createChallenge} className="stack">
          <label>Name<input name="title" required maxLength={80} placeholder="Monthly 10 km" /></label>
          <label>About<textarea name="about" maxLength={500} /></label>
          <div className="grid2">
            <label>Measure<select name="metric"><option value="distance">Distance (km)</option><option value="sessions">Days with a swim</option></select></label>
            <label>Target<input name="target" type="number" min="1" required defaultValue={10} /></label>
            <label>Starts<input name="starts_on" type="date" required defaultValue={today()} /></label>
            <label>Ends<input name="ends_on" type="date" required /></label>
          </div>
          {clubs.length > 0 && <label>For<select name="club_id" defaultValue={club ?? ''}><option value="">Everyone</option>{clubs.map((c) => <option key={c.id} value={c.id}>{c.name} members</option>)}</select></label>}
          <Submit>Create challenge</Submit>
        </form>
      </details>
    </div>
  );
}
