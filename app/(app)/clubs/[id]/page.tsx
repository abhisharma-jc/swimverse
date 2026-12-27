import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { posts } from '@/lib/queries';
import { toggleMembership, manageMember } from '@/lib/actions/groups';
import { createPost } from '@/lib/actions/social';
import { Head, Empty, PostCard, Stat, Avatar, Pager } from '@/components/ui';
import { Submit } from '@/components/client';
import { fmtKm } from '@/lib/swim';

export default async function Club({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const me = await requireUser(), id = Number((await params).id) || 0;
  const c = await one('select * from clubs where id=$1', [id]);
  if (!c) notFound();
  const my = await one('select role,status from club_members where club_id=$1 and user_id=$2', [id, me.id]);
  const inside = my?.status === 'accepted', admin = inside && my.role === 'admin';
  const members = await q('select u.id,u.username,u.name,u.avatar_id,m.role,m.status from club_members m join users u on u.id=m.user_id where m.club_id=$1 and not blocked($2,u.id) order by m.role, u.name', [id, me.id]);
  const accepted = members.filter((m) => m.status === 'accepted');
  // Totals include only swims members made visible to followers or everyone.
  const stats = await one(`select coalesce(sum(a.distance_m),0)::int as m, count(a.id)::int as n from club_members x join activities a on a.user_id=x.user_id and a.visibility<>'private' and a.swam_on > current_date - 30
    where x.club_id=$1 and x.status='accepted'`, [id]);
  const challenges = inside ? await q('select id,title,ends_on from challenges where club_id=$1 order by ends_on desc', [id]) : [];
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const feed = await posts(me.id, 'p.club_id=$2', [id], page);
  const manage = (user: number, what: string, label: string) => (
    <form action={manageMember}><input type="hidden" name="id" value={id} /><input type="hidden" name="user_id" value={user} /><input type="hidden" name="what" value={what} /><Submit className="link">{label}</Submit></form>
  );
  return (
    <div className="columns">
      <section>
        <Head title={c.name} sub={c.about || c.kind}>
          {c.owner_id !== me.id && <form action={toggleMembership}><input type="hidden" name="id" value={id} /><Submit className={my ? 'btn ghost' : 'btn'}>{inside ? 'Leave' : my ? 'Cancel request' : c.is_open ? 'Join' : 'Request to join'}</Submit></form>}
        </Head>
        <div className="stats"><Stat label="MEMBERS" value={accepted.length} /><Stat label="SHARED DISTANCE, 30 DAYS" value={fmtKm(stats.m)} /><Stat label="SHARED SWIMS" value={stats.n} /></div>
        {inside ? <>
          <form action={createPost} className="card stack composer"><input type="hidden" name="club_id" value={id} /><input type="hidden" name="visibility" value="followers" />
            <label>Post to members<textarea name="body" rows={2} maxLength={2000} placeholder="Start a discussion…" /></label>
            <div className="row"><label>Photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /></label>{admin && <label className="check"><input type="checkbox" name="announce" /> Announce (notify members)</label>}<Submit>Post</Submit></div></form>
          {feed.rows.map((p) => <PostCard key={p.id} p={p} me={me} />)}
          {!feed.rows.length && <Empty>No discussions yet.</Empty>}
          <Pager page={page} more={feed.more} params={{}} />
        </> : <Empty>Posts are visible to members.</Empty>}
      </section>
      <aside className="rail">
        {inside && <div className="card"><h2>Challenges</h2>{challenges.map((x) => <p key={x.id}><Link href={`/challenges/${x.id}`}>{x.title}</Link></p>)}{admin ? <Link href={`/challenges?club=${id}`}>Create a club challenge</Link> : !challenges.length && <p className="muted">None yet.</p>}</div>}
        <div className="card"><h2>Members</h2>
          {(inside ? members : []).filter((m) => admin || m.status === 'accepted').map((m) => (
            <div className="person" key={m.id}><Avatar u={m} size={32} /><Link href={`/u/${m.username}`}><strong>{m.name}</strong><small>{m.status === 'pending' ? 'wants to join' : m.role}</small></Link>
              {admin && m.id !== c.owner_id && <span className="row">{m.status === 'pending' ? manage(m.id, 'approve', 'Approve') : m.role === 'member' && manage(m.id, 'admin', 'Make admin')}{manage(m.id, 'remove', 'Remove')}</span>}</div>))}
          {!inside && <p className="muted">Join to see who is here.</p>}
        </div>
      </aside>
    </div>
  );
}
