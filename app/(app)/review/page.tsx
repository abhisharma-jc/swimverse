import Link from 'next/link';
import { requireUser, isAdmin } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { saveReview, removeReview } from '@/lib/actions/review';
import { Head, Empty, Avatar, Pager, ago } from '@/components/ui';
import { Icon } from '@/components/icons';
import { Submit } from '@/components/client';

const SIZE = 20;
const stars = (n: number) => `${n} ${n === 1 ? 'star' : 'stars'}`;
const Rating = ({ value }: { value: number }) => (
  <span className="rating" role="img" aria-label={`${stars(value)} out of 5`}>
    {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= Math.round(value) ? 'on' : ''}><Icon name="star" /></span>)}
  </span>
);

export default async function Review({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const me = await requireUser(), admin = isAdmin(me);
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const mine = await one('select rating, body, shared, updated_at from reviews where user_id=$1', [me.id]);
  const total = (await one('select count(*)::int as n, coalesce(avg(rating),0)::float as average from reviews where shared and not blocked($1,user_id)', [me.id]))!;
  const rows = await q(`select r.id, r.rating, r.body, r.updated_at, u.username, u.name, u.avatar_id from reviews r join users u on u.id=r.user_id
    where r.shared and not blocked($1,u.id) order by r.updated_at desc, r.id desc limit $2 offset $3`, [me.id, SIZE + 1, (page - 1) * SIZE]);
  return (
    <div className="single">
      <Head title="Review SWIMVERSE" sub="Tell us what works and what we should improve." />
      <form action={saveReview} className="card stack">
        <fieldset className="stars"><legend>Your rating</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} title={stars(n)}>
              <input type="radio" name="rating" value={n} required defaultChecked={mine?.rating === n} aria-label={stars(n)} />
              <Icon name="star" />
            </label>
          ))}
        </fieldset>
        <label>Your review (optional)<textarea name="body" rows={5} maxLength={1000} defaultValue={mine?.body} placeholder="What do you like? What is missing?" /></label>
        <Submit>{mine ? 'Update review' : 'Send review'}</Submit>
        <p className="muted">{mine && !mine.shared ? 'Your earlier review is still private. Update it to share it with everyone. ' : mine ? `Last saved ${ago(mine.updated_at)}. You can change it any time. ` : ''}Everyone signed in to SWIMVERSE can see your review, with your name and photo.</p>
      </form>
      <div className="head"><h2>Reviews from swimmers</h2>
        {total.n > 0 && <span><Rating value={total.average} /> <strong>{total.average.toFixed(1)}</strong> <span className="muted">from {total.n} {total.n === 1 ? 'review' : 'reviews'}</span></span>}
      </div>
      {rows.slice(0, SIZE).map((r) => (
        <article className="card review" key={r.id}>
          <header><Avatar u={r} /><div><Link href={`/u/${r.username}`}><strong>{r.name}</strong></Link><small>@{r.username} · {ago(r.updated_at)}</small></div><Rating value={r.rating} /></header>
          {r.body && <p className="body">{r.body}</p>}
          {admin && <form action={removeReview}><input type="hidden" name="id" value={r.id} /><Submit className="link danger" confirm="Remove this review?">Remove</Submit></form>}
        </article>
      ))}
      {!rows.length && <Empty>{page > 1 ? 'No more reviews.' : 'No reviews yet. Be the first.'}</Empty>}
      <Pager page={page} more={rows.length > SIZE} params={{}} />
    </div>
  );
}
