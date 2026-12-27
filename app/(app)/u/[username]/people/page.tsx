import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { profileByName } from '@/lib/queries';
import { Avatar, Head, Empty } from '@/components/ui';

export default async function People({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ list?: string }> }) {
  const me = await requireUser(), u = await profileByName((await params).username);
  if (!u) notFound();
  const following = (await searchParams).list === 'following';
  const { open } = (await one(`select can_see($1,$2,'public') as open`, [me.id, u.id]))!;
  const rows = open ? await q(`select p.id,p.username,p.name,p.avatar_id from follows f join users p on p.id=${following ? 'f.followee_id' : 'f.follower_id'}
    where ${following ? 'f.follower_id' : 'f.followee_id'}=$2 and f.status='accepted' and not blocked($1,p.id) order by p.name limit 500`, [me.id, u.id]) : [];
  return (
    <div className="single">
      <Head title={following ? 'Following' : 'Followers'} sub={`@${u.username}`} />
      {rows.length ? <div className="card list">{rows.map((p) => <Link key={p.id} href={`/u/${p.username}`}><Avatar u={p} size={34} /><span><strong>{p.name}</strong><small>@{p.username}</small></span></Link>)}</div>
        : <Empty>{open ? 'Nobody here yet.' : 'This list is private.'}</Empty>}
    </div>
  );
}
