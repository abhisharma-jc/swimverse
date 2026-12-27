import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { answerFollow, markRead } from '@/lib/actions/social';
import { Head, Empty, ago, Avatar } from '@/components/ui';
import { Submit } from '@/components/client';

export default async function Notifications() {
  const me = await requireUser();
  const requests = await q(`select u.id,u.username,u.name,u.avatar_id from follows f join users u on u.id=f.follower_id where f.followee_id=$1 and f.status='pending'`, [me.id]);
  const list = await q('select * from notifications where user_id=$1 and (actor_id is null or not blocked($1,actor_id)) order by created_at desc limit 100', [me.id]);
  return (
    <div className="single">
      <Head title="Notifications"><form action={markRead}><Submit className="btn ghost">Mark all read</Submit></form></Head>
      {requests.length > 0 && <div className="card"><h2>Follow requests</h2>{requests.map((r) => (
        <div className="person" key={r.id}><Avatar u={r} size={34} /><Link href={`/u/${r.username}`}><strong>{r.name}</strong><small>@{r.username}</small></Link>
          {['accept', 'decline'].map((a) => <form action={answerFollow} key={a}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="answer" value={a} /><Submit className={a === 'accept' ? 'btn small' : 'btn ghost small'}>{a === 'accept' ? 'Approve' : 'Decline'}</Submit></form>)}</div>))}</div>}
      {list.length ? <div className="card list">{list.map((n) => <Link key={n.id} href={n.link} className={n.read_at ? '' : 'unread'}><span><strong>{n.text}</strong><small>{ago(n.created_at)}</small></span></Link>)}</div> : <Empty>Nothing new.</Empty>}
    </div>
  );
}
