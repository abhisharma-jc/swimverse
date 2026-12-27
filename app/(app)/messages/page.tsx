import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { sendMessage } from '@/lib/actions/social';
import { Head, Empty, Avatar, ago } from '@/components/ui';
import { Submit } from '@/components/client';

export default async function Messages({ searchParams }: { searchParams: Promise<{ share?: string }> }) {
  const me = await requireUser(), share = Number((await searchParams).share) || 0;
  const threads = await q(`select * from (select distinct on (u.id) u.id,u.username,u.name,u.avatar_id,m.body,m.created_at,
      (exists(select 1 from follows f where f.follower_id=$1 and f.followee_id=u.id and f.status='accepted') or exists(select 1 from messages o where o.sender_id=$1 and o.recipient_id=u.id)) as known
    from messages m join users u on u.id = case when m.sender_id=$1 then m.recipient_id else m.sender_id end
    where (m.sender_id=$1 or m.recipient_id=$1) and not blocked($1,u.id) order by u.id, m.created_at desc) t order by created_at desc`, [me.id]);
  const list = (rows: any[]) => <div className="card list">{rows.map((t) => <Link key={t.id} href={`/messages/${t.username}${share ? `?share=${share}` : ''}`}><Avatar u={t} /><span><strong>{t.name}</strong><small>{t.body.slice(0, 80) || 'Shared a post'}</small></span><small>{ago(t.created_at)}</small></Link>)}</div>;
  return (
    <div className="single">
      <Head title={share ? 'Send post' : 'Messages'} />
      <form action={sendMessage} className="card row"><input type="hidden" name="post_id" value={share} />
        <label>To (username)<input name="to" required /></label><label className="grow">Message<input name="body" maxLength={2000} required={!share} /></label><Submit>Send</Submit></form>
      {threads.some((t) => !t.known) && <><h2>Message requests</h2>{list(threads.filter((t) => !t.known))}</>}
      {threads.some((t) => t.known) ? list(threads.filter((t) => t.known)) : !threads.length && <Empty>No conversations yet.</Empty>}
    </div>
  );
}
