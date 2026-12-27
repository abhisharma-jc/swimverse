import Link from 'next/link';
import type { User } from '@/lib/auth';
import { fmtTime, fmtKm, pace, courseName } from '@/lib/swim';
import { toggleLike, toggleSave, deletePost, report } from '@/lib/actions/social';
import { Submit, CopyLink } from './client';

export function Avatar({ u, size = 40 }: { u: { name: string; avatar_id?: number | null }; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.34 };
  return u.avatar_id
    ? <img className="avatar" style={style} src={`/media/${u.avatar_id}`} alt="" />
    : <span className="avatar" style={style} aria-hidden>{u.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>;
}
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="card empty">{children}</div>;
export const Head = ({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) => (
  <header className="head"><div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>{children}</header>
);
export const Stat = ({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) => (
  <div className="card stat"><small>{label}</small><strong>{value}</strong>{note && <span>{note}</span>}</div>
);
export const ago = (d: Date | string) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
export const Visibility = ({ value }: { value?: string }) => (
  <label>Who can see it<select name="visibility" defaultValue={value ?? 'followers'}>
    <option value="public">Everyone</option><option value="followers">Followers</option><option value="private">Only me</option>
  </select></label>
);
export const Pager = ({ page, more, params }: { page: number; more: boolean; params: Record<string, string | undefined> }) => {
  const href = (p: number) => '?' + new URLSearchParams({ ...(Object.fromEntries(Object.entries(params).filter(([, v]) => v)) as Record<string, string>), page: String(p) });
  return (page > 1 || more) ? <div className="pager">{page > 1 ? <Link href={href(page - 1)}>← Newer</Link> : <span />}{more && <Link href={href(page + 1)}>Older →</Link>}</div> : null;
};

export function PostCard({ p, me }: { p: any; me: User }) {
  const mine = p.user_id === me.id;
  return (
    <article className="card post">
      <header>
        <Link href={`/u/${p.username}`}><Avatar u={p} /></Link>
        <div><Link href={`/u/${p.username}`}><strong>{p.name}</strong></Link>
          <small>@{p.username} · <Link href={`/post/${p.id}`}>{ago(p.created_at)}</Link> · {p.club ? p.club : p.visibility === 'public' ? 'Everyone' : p.visibility === 'private' ? 'Only me' : 'Followers'}</small></div>
      </header>
      {p.body && <p className="body">{p.body}</p>}
      {p.media_id && <img className="photo" src={`/media/${p.media_id}`} alt={`Photo shared by ${p.name}`} loading="lazy" />}
      {p.a_title && (
        <Link href={`/activity/${p.activity_id}`} className="swim">
          <div><small>{p.a_kind} · {courseName(p.a_pool)}</small><strong>{p.a_title}</strong><small>{fmtKm(p.a_distance)} · {p.a_stroke}</small></div>
          <div><strong>{fmtTime(p.a_duration)}</strong><small>time</small></div>
          <div><strong>{fmtTime(pace(p.a_duration, p.a_distance))}</strong><small>per 100 m</small></div>
        </Link>
      )}
      {p.pb_time && (
        <div className="swim pb">
          <div><small>PERSONAL BEST · {courseName(p.pb_course)}</small><strong>{p.pb_distance} m {p.pb_stroke}</strong><small>{p.pb_source} · {p.pb_date}</small></div>
          <div><strong>{fmtTime(p.pb_time)}</strong><small>{p.pb_prev ? `${fmtTime(p.pb_prev - p.pb_time)} faster than ${fmtTime(p.pb_prev)}` : 'first recorded time'}</small></div>
        </div>
      )}
      <footer>
        <form action={toggleLike}><input type="hidden" name="id" value={p.id} /><button className={p.liked ? 'link liked' : 'link'} aria-pressed={p.liked}>{p.liked ? '♥' : '♡'} {p.likes} {p.likes === 1 ? 'like' : 'likes'}</button></form>
        <Link href={`/post/${p.id}`}>{p.comments} {p.comments === 1 ? 'comment' : 'comments'}</Link>
        <form action={toggleSave}><input type="hidden" name="id" value={p.id} /><button className="link" aria-pressed={p.saved}>{p.saved ? 'Saved ✓' : 'Save'}</button></form>
        <CopyLink path={`/post/${p.id}`} />
        <Link href={`/messages?share=${p.id}`}>Send</Link>
        <details><summary aria-label="More options">•••</summary>
          <div className="menu">
            {mine && <Link href={`/post/${p.id}`}>Edit</Link>}
            {mine ? <form action={deletePost}><input type="hidden" name="id" value={p.id} /><Submit className="link danger" confirm="Delete this post?">Delete</Submit></form>
              : <form action={report} className="stack"><input type="hidden" name="type" value="post" /><input type="hidden" name="id" value={p.id} />
                  <input name="reason" placeholder="What is wrong?" aria-label="Reason for report" /><Submit className="link danger">Report post</Submit></form>}
          </div>
        </details>
      </footer>
    </article>
  );
}
