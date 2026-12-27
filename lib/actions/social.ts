'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q, one } from '../db';
import { requireUser, isAdmin } from '../auth';
import { str, int, fail, pick, VIS } from '../form';
import { saveImage, dropOrphans } from '../upload';
import { notify } from '../queries';

const done = () => revalidatePath('/', 'layout');

async function mentions(text: string, actor: { id: number; username: string }, postId: number) {
  const names = [...new Set([...text.matchAll(/@([a-z0-9_]{3,24})/gi)].map((m) => m[1].toLowerCase()))].slice(0, 10);
  for (const n of names) {
    const t = await one('select id from users where username=$1 and can_see_post(id,$2)', [n, postId]);
    if (t) await notify(t.id, actor.id, 'mention', `@${actor.username} mentioned you`, `/post/${postId}`);
  }
}

export async function createPost(f: FormData) {
  const u = await requireUser();
  const clubId = int(f, 'club_id') || null;
  const back = clubId ? `/clubs/${clubId}` : '/home';
  if (clubId && !(await one(`select 1 from club_members where club_id=$1 and user_id=$2 and status='accepted'`, [clubId, u.id]))) fail(back, 'Join first to post here.');
  const body = str(f, 'body');
  const media = await saveImage(u.id, f.get('photo'), back);
  if (!body && !media) fail(back, 'Write something or add a photo.');
  const p = await one<{ id: number }>('insert into posts(user_id,body,media_id,club_id,visibility) values($1,$2,$3,$4,$5) returning id',
    [u.id, body, media, clubId, pick(str(f, 'visibility'), VIS, 'followers')]);
  await mentions(body, u, p!.id);
  if (clubId && f.get('announce') === 'on') {
    const admin = await one(`select name from clubs c join club_members m on m.club_id=c.id where c.id=$1 and m.user_id=$2 and m.role='admin'`, [clubId, u.id]);
    if (admin) for (const m of await q(`select user_id from club_members where club_id=$1 and status='accepted'`, [clubId]))
      await notify(m.user_id, u.id, 'club', `Announcement in ${admin.name}`, `/post/${p!.id}`);
  }
  done();
  redirect(back);
}
export async function editPost(f: FormData) {
  const u = await requireUser();
  const id = int(f, 'id');
  await q('update posts set body=$1, visibility=$2 where id=$3 and user_id=$4', [str(f, 'body'), pick(str(f, 'visibility'), VIS, 'followers'), id, u.id]);
  done();
  redirect(`/post/${id}`);
}
export async function deletePost(f: FormData) {
  const u = await requireUser();
  await q('delete from posts where id=$1 and (user_id=$2 or $3)', [int(f, 'id'), u.id, isAdmin(u)]);
  await dropOrphans(u.id);
  done();
  redirect('/home');
}
async function toggle(table: 'likes' | 'saves', postId: number, userId: number) {
  const removed = await q(`delete from ${table} where post_id=$1 and user_id=$2 returning 1`, [postId, userId]);
  if (removed.length) return false;
  await q(`insert into ${table} select $1,$2 where can_see_post($2,$1) on conflict do nothing`, [postId, userId]);
  return true;
}
export async function toggleLike(f: FormData) {
  const u = await requireUser(), id = int(f, 'id');
  if (await toggle('likes', id, u.id)) {
    const p = await one('select user_id from posts where id=$1 and can_see_post($2,id)', [id, u.id]);
    if (p) await notify(p.user_id, u.id, 'like', `@${u.username} liked your post`, `/post/${id}`);
  }
  done();
}
export async function toggleSave(f: FormData) {
  const u = await requireUser();
  await toggle('saves', int(f, 'id'), u.id);
  done();
}
export async function addComment(f: FormData) {
  const u = await requireUser(), id = int(f, 'id'), body = str(f, 'body', 1000);
  const p = await one('select user_id from posts where id=$1 and can_see_post($2,id)', [id, u.id]);
  if (!p || !body) redirect(`/post/${id}`);
  const parent = int(f, 'parent_id') ? await one('select id,user_id from comments where id=$1 and post_id=$2', [int(f, 'parent_id'), id]) : undefined;
  await q('insert into comments(post_id,user_id,parent_id,body) values($1,$2,$3,$4)', [id, u.id, parent?.id ?? null, body]);
  await notify(p.user_id, u.id, 'comment', `@${u.username} commented on your post`, `/post/${id}`);
  if (parent && parent.user_id !== p.user_id) await notify(parent.user_id, u.id, 'reply', `@${u.username} replied to you`, `/post/${id}`);
  await mentions(body, u, id);
  done();
  redirect(`/post/${id}`);
}
export async function deleteComment(f: FormData) {
  const u = await requireUser();
  await q('delete from comments c using posts p where c.id=$1 and p.id=c.post_id and (c.user_id=$2 or p.user_id=$2 or $3)', [int(f, 'id'), u.id, isAdmin(u)]);
  done();
}
export async function toggleFollow(f: FormData) {
  const u = await requireUser(), id = int(f, 'id');
  if (id === u.id) return;
  const removed = await q('delete from follows where follower_id=$1 and followee_id=$2 returning 1', [u.id, id]);
  if (!removed.length) {
    const t = await one('select is_private from users where id=$1 and not blocked($1,$2)', [id, u.id]);
    if (t) {
      await q('insert into follows(follower_id,followee_id,status) values($1,$2,$3) on conflict do nothing', [u.id, id, t.is_private ? 'pending' : 'accepted']);
      await notify(id, u.id, 'follow', t.is_private ? `@${u.username} asked to follow you` : `@${u.username} followed you`, t.is_private ? '/notifications' : `/u/${u.username}`);
    }
  }
  done();
}
export async function answerFollow(f: FormData) {
  const u = await requireUser(), id = int(f, 'id');
  if (str(f, 'answer') === 'accept') {
    const ok = await q(`update follows set status='accepted' where follower_id=$1 and followee_id=$2 and status='pending' returning 1`, [id, u.id]);
    if (ok.length) await notify(id, u.id, 'follow', `@${u.username} accepted your follow request`, `/u/${u.username}`);
  } else await q('delete from follows where follower_id=$1 and followee_id=$2', [id, u.id]);
  done();
}
export async function toggleBlock(f: FormData) {
  const u = await requireUser(), id = int(f, 'id');
  if (id === u.id) return;
  const removed = await q('delete from blocks where blocker_id=$1 and blocked_id=$2 returning 1', [u.id, id]);
  if (!removed.length) {
    await q('insert into blocks select $1,id from users where id=$2 on conflict do nothing', [u.id, id]);
    await q('delete from follows where (follower_id=$1 and followee_id=$2) or (follower_id=$2 and followee_id=$1)', [u.id, id]);
  }
  done();
}
export async function report(f: FormData) {
  const u = await requireUser();
  await q('insert into reports(reporter_id,target_type,target_id,reason) values($1,$2,$3,$4)',
    [u.id, pick(str(f, 'type'), ['post', 'comment', 'user'] as const, 'post'), int(f, 'id'), str(f, 'reason', 300) || 'No reason given']);
  redirect('/home?ok=Thanks.+Your+report+was+sent+to+the+moderators.');
}
export async function resolveReport(f: FormData) {
  const u = await requireUser();
  if (!isAdmin(u)) return;
  await q('update reports set resolved=true where id=$1', [int(f, 'id')]);
  done();
}
export async function sendMessage(f: FormData) {
  const u = await requireUser();
  const to = await one('select id,username from users where username=$1 and not blocked(id,$2) and id<>$2', [str(f, 'to', 24).replace('@', '').toLowerCase(), u.id]);
  if (!to) fail('/messages', 'You cannot message that username.');
  const body = str(f, 'body');
  const share = int(f, 'post_id');
  const post = share ? await one('select id from posts where id=$1 and can_see_post($2,id)', [share, u.id]) : undefined;
  if (!body && !post) redirect(`/messages/${to.username}`);
  // A stranger may send one message request; more needs a reply or a follow from the recipient.
  const open = await one(
    `select 1 where exists(select 1 from follows where follower_id=$1 and followee_id=$2 and status='accepted')
       or exists(select 1 from messages where sender_id=$1 and recipient_id=$2)
       or not exists(select 1 from messages where sender_id=$2 and recipient_id=$1)`, [to.id, u.id]);
  if (!open) fail(`/messages/${to.username}`, 'Your request was sent. You can write again once they reply.');
  await q('insert into messages(sender_id,recipient_id,body,post_id) values($1,$2,$3,$4)', [u.id, to.id, body, post?.id ?? null]);
  await notify(to.id, u.id, 'message', `New message from @${u.username}`, `/messages/${u.username}`);
  done();
  redirect(`/messages/${to.username}`);
}
export async function markRead() {
  const u = await requireUser();
  await q('update notifications set read_at=now() where user_id=$1 and read_at is null', [u.id]);
  done();
}
