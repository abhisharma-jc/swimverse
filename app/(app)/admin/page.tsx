import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, isAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import { resolveReport, deletePost, deleteComment } from '@/lib/actions/social';
import { Head, Empty, ago } from '@/components/ui';
import { Submit } from '@/components/client';

export default async function Admin() {
  const me = await requireUser();
  if (!isAdmin(me)) notFound();
  const list = await q(`select r.*, u.username as reporter,
    case r.target_type when 'post' then (select body from posts where id=r.target_id) when 'comment' then (select body from comments where id=r.target_id)
      else (select username from users where id=r.target_id) end as content
    from reports r left join users u on u.id=r.reporter_id where not resolved order by r.created_at`);
  return (
    <div className="single wide"><Head title="Moderation" sub={`${list.length} open reports`} />
      {list.map((r) => <div className="card" key={r.id}>
        <p><b>{r.target_type}</b> #{r.target_id} · reported by @{r.reporter ?? 'deleted account'} {ago(r.created_at)}</p><p>Reason: {r.reason}</p><blockquote>{r.content ?? 'Already deleted'}</blockquote>
        <div className="row">
          {r.target_type === 'user' && r.content && <Link href={`/u/${r.content}`}>Open profile</Link>}
          {r.target_type !== 'user' && r.content !== null && <form action={r.target_type === 'post' ? deletePost : deleteComment}><input type="hidden" name="id" value={r.target_id} /><Submit className="btn red" confirm="Remove this content?">Remove content</Submit></form>}
          <form action={resolveReport}><input type="hidden" name="id" value={r.id} /><Submit className="btn ghost">Mark resolved</Submit></form>
        </div></div>)}
      {!list.length && <Empty>No open reports.</Empty>}
    </div>
  );
}
