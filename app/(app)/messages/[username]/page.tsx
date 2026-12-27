import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { profileByName } from '@/lib/queries';
import { sendMessage, toggleBlock, report } from '@/lib/actions/social';
import { Head, ago } from '@/components/ui';
import { Submit } from '@/components/client';

export default async function Thread({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ share?: string }> }) {
  const me = await requireUser(), u = await profileByName((await params).username);
  if (!u || u.id === me.id) notFound();
  const share = Number((await searchParams).share) || 0;
  await q('update messages set read_at=now() where recipient_id=$1 and sender_id=$2 and read_at is null', [me.id, u.id]);
  const list = await q(`select * from (select m.*, (m.post_id is not null and can_see_post($1,m.post_id)) as visible from messages m
    where ((sender_id=$1 and recipient_id=$2) or (sender_id=$2 and recipient_id=$1)) and not blocked($1,$2) order by created_at desc limit 200) t order by created_at`, [me.id, u.id]);
  return (
    <div className="single">
      <Head title={u.name} sub={`@${u.username}`}>
        <div className="row">
          <Link href={`/u/${u.username}`}>Profile</Link>
          <form action={report}><input type="hidden" name="type" value="user" /><input type="hidden" name="id" value={u.id} /><Submit className="link" confirm="Report this account to the moderators?">Report</Submit></form>
          <form action={toggleBlock}><input type="hidden" name="id" value={u.id} /><Submit className="link danger" confirm="Block or unblock this swimmer?">Block / unblock</Submit></form>
        </div>
      </Head>
      <div className="card thread">
        {list.map((m) => <div key={m.id} className={m.sender_id === me.id ? 'msg mine' : 'msg'}>{m.body && <p>{m.body}</p>}{m.post_id && (m.visible ? <Link href={`/post/${m.post_id}`}>View shared post →</Link> : <em>Shared post not available to you</em>)}<small>{ago(m.created_at)}</small></div>)}
        {!list.length && <p className="muted">Say hello. Until they reply or follow you, you can send one message.</p>}
      </div>
      <form action={sendMessage} className="card row"><input type="hidden" name="to" value={u.username} /><input type="hidden" name="post_id" value={share} />
        <input className="grow" name="body" maxLength={2000} aria-label="Message" placeholder={share ? 'Add a note to the shared post' : 'Write a message'} required={!share} /><Submit>{share ? 'Send post' : 'Send'}</Submit></form>
    </div>
  );
}
