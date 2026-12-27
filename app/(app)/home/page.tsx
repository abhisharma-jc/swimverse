import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { posts } from '@/lib/queries';
import { createPost, toggleFollow } from '@/lib/actions/social';
import { PostCard, Empty, Avatar, Pager, Visibility } from '@/components/ui';
import { Submit } from '@/components/client';
import { fmtKm } from '@/lib/swim';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireUser(), sp = await searchParams;
  const feed = sp.feed === 'everyone' || sp.feed === 'saved' ? sp.feed : 'following';
  const sort = sp.sort === 'top' ? 'top' : 'latest';
  const page = Math.max(1, Number(sp.page) || 1);
  const where = feed === 'saved' ? 'exists(select 1 from saves s where s.post_id=p.id and s.user_id=$1)'
    : feed === 'everyone' ? 'true'
    : `p.user_id=$1 or exists(select 1 from follows f where f.follower_id=$1 and f.followee_id=p.user_id and f.status='accepted')
       or exists(select 1 from club_members m where m.club_id=p.club_id and m.user_id=$1 and m.status='accepted')`;
  const { rows, more } = await posts(me.id, where, [], page,
    sort === 'top' ? `(select count(*) from likes l where l.post_id=p.id) + 2*(select count(*) from comments m where m.post_id=p.id) desc, p.created_at desc` : undefined);
  const month = await one(`select coalesce(sum(distance_m),0)::int as m, count(*)::int as n from activities where user_id=$1 and date_trunc('month',swam_on)=date_trunc('month',current_date)`, [me.id]);
  const suggested = await q(`select u.id,u.username,u.name,u.avatar_id,u.level,u.country from users u where u.id<>$1 and not blocked($1,u.id)
    and not exists(select 1 from follows f where f.follower_id=$1 and f.followee_id=u.id) order by (u.country=$2 and u.country<>'') desc, u.created_at desc limit 5`, [me.id, me.country]);
  const tab = (f: string, s: string) => `/home?feed=${f}&sort=${s}`;
  return (
    <div className="columns">
      <section>
        <form action={createPost} className="card stack composer">
          <label>Share something<textarea name="body" rows={2} maxLength={2000} placeholder="A reflection, a question, a milestone…" /></label>
          <div className="row"><label>Photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /></label><Visibility value={me.default_visibility} /><Submit>Post</Submit></div>
        </form>
        <div className="tabs-inline">
          {['following', 'everyone', 'saved'].map((f) => <Link key={f} href={tab(f, sort)} className={f === feed ? 'on' : ''}>{f[0].toUpperCase() + f.slice(1)}</Link>)}
          <span />
          <Link href={tab(feed, sort === 'latest' ? 'top' : 'latest')}>Sorted by {sort} ⇅</Link>
        </div>
        {rows.map((p) => <PostCard key={p.id} p={p} me={me} />)}
        {!rows.length && <Empty>{feed === 'saved' ? 'Posts you save appear here.' : <>Nothing here yet. <Link href="/log">Log a swim</Link> or <Link href="/explore">find swimmers to follow</Link>.</>}</Empty>}
        <Pager page={page} more={more} params={{ feed, sort }} />
      </section>
      <aside className="rail">
        <div className="card navy">
          <small>THIS MONTH</small><strong className="big">{fmtKm(month.m)}</strong><p>{month.n} {month.n === 1 ? 'session' : 'sessions'}</p>
          {me.monthly_goal_m > 0 && <><progress max={me.monthly_goal_m} value={month.m} /><p>{Math.round((month.m / me.monthly_goal_m) * 100)}% of your {fmtKm(me.monthly_goal_m)} goal</p></>}
        </div>
        <div className="card">
          <h2>Swimmers to follow</h2>
          {suggested.map((s) => (
            <div className="person" key={s.id}><Avatar u={s} size={34} /><Link href={`/u/${s.username}`}><strong>{s.name}</strong><small>{[s.level, s.country].filter(Boolean).join(' · ')}</small></Link>
              <form action={toggleFollow}><input type="hidden" name="id" value={s.id} /><button className="btn ghost small">Follow</button></form></div>
          ))}
          {!suggested.length && <p className="muted">No new swimmers to suggest.</p>}
        </div>
      </aside>
    </div>
  );
}
