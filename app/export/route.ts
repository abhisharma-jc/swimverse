import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';

export async function GET() {
  const me = await currentUser();
  if (!me) return new Response(null, { status: 401 });
  const { password_hash, ...account } = me;
  const get = (sql: string) => q(sql, [me.id]);
  const data = {
    account,
    activities: await get('select * from activities where user_id=$1'),
    sets: await get('select s.* from sets s join activities a on a.id=s.activity_id where a.user_id=$1'),
    splits: await get('select s.* from splits s join activities a on a.id=s.activity_id where a.user_id=$1'),
    personalBests: await get('select * from pbs where user_id=$1'),
    posts: await get('select * from posts where user_id=$1'),
    comments: await get('select * from comments where user_id=$1'),
    likes: await get('select * from likes where user_id=$1'),
    follows: await get('select * from follows where follower_id=$1 or followee_id=$1'),
    messages: await get('select * from messages where sender_id=$1 or recipient_id=$1'),
    appReview: await get('select rating, body, created_at, updated_at from reviews where user_id=$1'),
    clubs: await get('select * from club_members where user_id=$1'),
    challenges: await get('select * from challenge_members where user_id=$1'),
    photos: (await get('select id, mime, bytes, created_at from media where owner_id=$1')).map((m) => ({ ...m, bytes: Buffer.from(m.bytes).toString('base64') })),
  };
  return new Response(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="swimverse-data.json"' } });
}
