import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser, isAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import { posts } from '@/lib/queries';
import { addComment, deleteComment, editPost, report } from '@/lib/actions/social';
import { PostCard, ago, Visibility, Avatar } from '@/components/ui';
import { Submit } from '@/components/client';

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser(), id = Number((await params).id) || 0;
  const { rows: [p] } = await posts(me.id, 'p.id=$2', [id]);
  if (!p) notFound();
  const comments = await q(`select c.*, u.username, u.name, u.avatar_id from comments c join users u on u.id=c.user_id where c.post_id=$1 and not blocked($2,u.id) order by c.created_at`, [id, me.id]);
  const one = (c: any, reply = false) => (
    <div key={c.id} className={reply ? 'comment reply' : 'comment'}>
      <Avatar u={c} size={30} />
      <div>
        <p><Link href={`/u/${c.username}`}><strong>{c.name}</strong></Link> {c.body}</p>
        <div className="comment-actions">
        <small>{ago(c.created_at)}</small>
        {!reply && <details><summary>Reply</summary><form action={addComment} className="row"><input type="hidden" name="id" value={id} /><input type="hidden" name="parent_id" value={c.id} /><input name="body" required aria-label="Your reply" maxLength={1000} /><Submit>Reply</Submit></form></details>}
        {(c.user_id === me.id || p.user_id === me.id || isAdmin(me)) && <form action={deleteComment}><input type="hidden" name="id" value={c.id} /><Submit className="link danger">Delete</Submit></form>}
        {c.user_id !== me.id && <form action={report}><input type="hidden" name="type" value="comment" /><input type="hidden" name="id" value={c.id} /><Submit className="link" confirm="Report this comment to the moderators?">Report</Submit></form>}
        </div>
      </div>
    </div>
  );
  return (
    <div className="single">
      <PostCard p={p} me={me} />
      {p.user_id === me.id && (
        <details className="card"><summary>Edit post</summary>
          <form action={editPost} className="stack"><input type="hidden" name="id" value={id} /><label>Text<textarea name="body" defaultValue={p.body} rows={3} /></label><Visibility value={p.visibility} /><Submit>Save changes</Submit></form></details>
      )}
      <section className="card">
        <h2>Comments</h2>
        {comments.filter((c) => !c.parent_id).map((c) => <div key={c.id}>{one(c)}{comments.filter((r) => r.parent_id === c.id).map((r) => one(r, true))}</div>)}
        <form action={addComment} className="row"><input type="hidden" name="id" value={id} /><input name="body" required maxLength={1000} placeholder="Write something kind…" aria-label="Your comment" /><Submit>Comment</Submit></form>
      </section>
    </div>
  );
}
