'use server';
import { redirect } from 'next/navigation';
import { q } from '../db';
import { requireUser } from '../auth';
import { str, int, fail } from '../form';

/** Saves this person's review of the app, replacing their earlier one. */
export async function saveReview(f: FormData) {
  const u = await requireUser(), rating = int(f, 'rating');
  if (rating < 1 || rating > 5) fail('/review', 'Choose between 1 and 5 stars.');
  await q(`insert into reviews(user_id,rating,body) values($1,$2,$3)
    on conflict(user_id) do update set rating=excluded.rating, body=excluded.body, updated_at=now()`, [u.id, rating, str(f, 'body', 1000)]);
  redirect('/review?ok=Thank+you.+Your+review+was+saved.');
}
