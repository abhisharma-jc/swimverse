'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q, one } from '../db';
import { requireUser } from '../auth';
import { str, int, fail, pick, validDate, today } from '../form';
import { notify } from '../queries';

export async function createClub(f: FormData) {
  const u = await requireUser(), name = str(f, 'name', 60);
  if (name.length < 3) fail('/clubs', 'Names need at least 3 characters.');
  if (await one('select 1 from clubs where lower(name)=lower($1)', [name])) fail('/clubs', 'That name is taken.');
  const c = await one('insert into clubs(name,kind,about,is_open,owner_id) values($1,$2,$3,$4,$5) returning id',
    [name, pick(str(f, 'kind'), ['Community', 'Club'] as const, 'Community'), str(f, 'about', 500), f.get('is_open') === 'on', u.id]);
  await q(`insert into club_members values($1,$2,'admin','accepted')`, [c.id, u.id]);
  redirect(`/clubs/${c.id}`);
}
export async function toggleMembership(f: FormData) {
  const u = await requireUser(), id = int(f, 'id');
  const c = await one('select * from clubs where id=$1', [id]);
  if (!c || c.owner_id === u.id) return;
  const left = await q('delete from club_members where club_id=$1 and user_id=$2 returning 1', [id, u.id]);
  if (!left.length) {
    await q(`insert into club_members values($1,$2,'member',$3)`, [id, u.id, c.is_open ? 'accepted' : 'pending']);
    await notify(c.owner_id, u.id, 'club', `@${u.username} ${c.is_open ? 'joined' : 'asked to join'} ${c.name}`, `/clubs/${id}`);
  }
  revalidatePath('/', 'layout');
}
export async function manageMember(f: FormData) {
  const u = await requireUser(), id = int(f, 'id'), member = int(f, 'user_id'), what = str(f, 'what');
  const c = await one(`select c.* from clubs c join club_members m on m.club_id=c.id where c.id=$1 and m.user_id=$2 and m.role='admin'`, [id, u.id]);
  if (!c || member === c.owner_id) return;
  if (what === 'approve') {
    const ok = await q(`update club_members set status='accepted' where club_id=$1 and user_id=$2 returning 1`, [id, member]);
    if (ok.length) await notify(member, u.id, 'club', `You joined ${c.name}`, `/clubs/${id}`);
  } else if (what === 'admin') await q(`update club_members set role='admin' where club_id=$1 and user_id=$2 and status='accepted'`, [id, member]);
  else await q('delete from club_members where club_id=$1 and user_id=$2', [id, member]);
  revalidatePath('/', 'layout');
}
export async function createChallenge(f: FormData) {
  const u = await requireUser();
  const title = str(f, 'title', 80), metric = f.get('metric') === 'sessions' ? 'sessions' : 'distance';
  const from = str(f, 'starts_on', 10), to = str(f, 'ends_on', 10), clubId = int(f, 'club_id') || null;
  if (!title) fail('/challenges', 'Give the challenge a name.');
  if (!validDate(from) || !validDate(to) || to < from || to < today()) fail('/challenges', 'Check the start and end dates.');
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  if (days > 366) fail('/challenges', 'Challenges can last up to a year.');
  const target = metric === 'distance' ? int(f, 'target') * 1000 : int(f, 'target');
  // Keeps goals within a sensible training load.
  const max = metric === 'distance' ? days * 5000 : Math.ceil((days * 6) / 7);
  if (target < 1 || target > max) fail('/challenges', `For ${days} days the target can be at most ${metric === 'distance' ? Math.floor(max / 1000) + ' km' : max + ' sessions'}.`);
  if (clubId && !(await one(`select 1 from club_members where club_id=$1 and user_id=$2 and role='admin'`, [clubId, u.id]))) fail('/challenges', 'Only club admins can create club challenges.');
  const c = await one('insert into challenges(title,about,metric,target,starts_on,ends_on,creator_id,club_id) values($1,$2,$3,$4,$5,$6,$7,$8) returning id',
    [title, str(f, 'about', 500), metric, target, from, to, u.id, clubId]);
  await q('insert into challenge_members values($1,$2)', [c.id, u.id]);
  redirect(`/challenges/${c.id}`);
}
export async function toggleChallenge(f: FormData) {
  const u = await requireUser(), id = int(f, 'id');
  const left = await q('delete from challenge_members where challenge_id=$1 and user_id=$2 returning 1', [id, u.id]);
  if (!left.length)
    await q(`insert into challenge_members select c.id,$2 from challenges c where c.id=$1 and (c.club_id is null or exists(select 1 from club_members m where m.club_id=c.club_id and m.user_id=$2 and m.status='accepted'))`, [id, u.id]);
  revalidatePath('/', 'layout');
}
