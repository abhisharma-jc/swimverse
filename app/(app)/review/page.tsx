import { requireUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { saveReview } from '@/lib/actions/review';
import { Head, ago } from '@/components/ui';
import { Icon } from '@/components/icons';
import { Submit } from '@/components/client';

export default async function Review() {
  const me = await requireUser();
  const mine = await one('select rating, body, updated_at from reviews where user_id=$1', [me.id]);
  return (
    <div className="single">
      <Head title="Review SWIMVERSE" sub="Tell us what works and what we should improve." />
      <form action={saveReview} className="card stack">
        <fieldset className="stars"><legend>Your rating</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} title={`${n} ${n === 1 ? 'star' : 'stars'}`}>
              <input type="radio" name="rating" value={n} required defaultChecked={mine?.rating === n} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} />
              <Icon name="star" />
            </label>
          ))}
        </fieldset>
        <label>Your review (optional)<textarea name="body" rows={5} maxLength={1000} defaultValue={mine?.body} placeholder="What do you like? What is missing?" /></label>
        <Submit>{mine ? 'Update review' : 'Send review'}</Submit>
        <p className="muted">{mine ? `Last saved ${ago(mine.updated_at)}. You can change it any time. ` : ''}Your review goes to the SWIMVERSE team with your name. Other swimmers cannot see it.</p>
      </form>
    </div>
  );
}
