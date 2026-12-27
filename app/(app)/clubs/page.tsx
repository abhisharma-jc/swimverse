import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { createClub } from '@/lib/actions/groups';
import { Head, Empty } from '@/components/ui';
import { Submit } from '@/components/client';

export default async function Clubs() {
  const me = await requireUser();
  const clubs = await q(`select c.*, (select count(*) from club_members m where m.club_id=c.id and m.status='accepted')::int as members,
    (select status from club_members m where m.club_id=c.id and m.user_id=$1) as mine from clubs c order by (select 1 from club_members m where m.club_id=c.id and m.user_id=$1) nulls last, c.name limit 200`, [me.id]);
  return (
    <div className="single wide">
      <Head title="Clubs and communities" />
      <div className="tiles">{clubs.map((c) => <Link key={c.id} href={`/clubs/${c.id}`} className="card"><small>{c.kind.toUpperCase()}{c.is_open ? '' : ' · BY REQUEST'}</small><h2>{c.name}</h2><p className="muted">{c.about}</p><small>{c.members} {c.members === 1 ? 'member' : 'members'}{c.mine === 'accepted' ? ' · joined ✓' : c.mine ? ' · requested' : ''}</small></Link>)}</div>
      {!clubs.length && <Empty>No communities yet. Start the first one.</Empty>}
      <details className="card"><summary>Start a club or community</summary>
        <form action={createClub} className="stack">
          <label>Name<input name="name" required maxLength={60} placeholder="Open Water Collective" /></label>
          <label>Type<select name="kind"><option>Community</option><option>Club</option></select></label>
          <label>About<textarea name="about" maxLength={500} /></label>
          <label className="check"><input type="checkbox" name="is_open" defaultChecked /> Anyone can join without approval</label>
          <Submit>Create</Submit>
        </form>
      </details>
    </div>
  );
}
