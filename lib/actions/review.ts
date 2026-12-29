'use server';
import { redirect } from 'next/navigation';
import { q } from '../db';
import { requireUser, isAdmin } from '../auth';
import { str, int, fail } from '../form';

/** Saves this person's review of the app, replacing their earlier one. */
export async function saveReview(f: FormData) {
  const u = await requireUser(), rating = int(f, 'rating');
  if (rating < 1 || rating > 5) fail('/review', 'Choose between 1 and 5 stars.');
  await q(`insert into reviews(user_id,rating,body,shared) values($1,$2,$3,true)
    on conflict(user_id) do update set rating=excluded.rating, body=excluded.body, shared=true, updated_at=now()`, [u.id, rating, str(f, 'body', 1000)]);
  redirect('/review?ok=Thank+you.+Your+review+was+saved.');
}

/** Lets the site owner take down an abusive review. */
export async function removeReview(f: FormData) {
  if (!isAdmin(await requireUser())) fail('/review', 'Only the site owner can remove reviews.');
  await q('delete from reviews where id=$1', [int(f, 'id')]);
  redirect('/review?ok=Review+removed.');
}
