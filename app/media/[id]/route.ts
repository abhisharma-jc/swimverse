import { currentUser } from '@/lib/auth';
import { one } from '@/lib/db';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await currentUser(), id = Number((await params).id) || 0;
  if (!me) return new Response(null, { status: 401 });
  const m = await one(
    `select mime, bytes from media m where m.id=$2 and (m.owner_id=$1
       or exists(select 1 from users u where (u.avatar_id=m.id or u.cover_id=m.id) and not blocked($1,u.id))
       or exists(select 1 from posts p where p.media_id=m.id and can_see_post($1,p.id))
       or exists(select 1 from activities a where a.media_id=m.id and can_see($1,a.user_id,a.visibility)))`, [me.id, id]);
  if (!m) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(m.bytes), { headers: { 'Content-Type': m.mime, 'Cache-Control': 'private, no-cache' } });
}
