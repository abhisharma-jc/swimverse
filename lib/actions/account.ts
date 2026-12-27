'use server';
import { redirect } from 'next/navigation';
import { randomBytes } from 'node:crypto';
import { q, one } from '../db';
import { requireUser, hashPassword, checkPassword, startSession, endSession, sha } from '../auth';
import { str, int, fail, pick, VIS, validDate, today } from '../form';
import { saveImage } from '../upload';

async function throttle(key: string, path: string, max = 8) {
  await q(`delete from attempts where at < now() - interval '15 minutes'`);
  const n = (await one<{ n: number }>('select count(*) as n from attempts where key=$1', [key]))!.n;
  if (n >= max) fail(path, 'Too many attempts. Wait 15 minutes and try again.');
  await q('insert into attempts(key) values($1)', [key]);
}
const age = (birth: string) => {
  const d = new Date(birth), n = new Date();
  return n.getUTCFullYear() - d.getUTCFullYear() - (n.getUTCMonth() < d.getUTCMonth() || (n.getUTCMonth() === d.getUTCMonth() && n.getUTCDate() < d.getUTCDate()) ? 1 : 0);
};

export async function register(f: FormData) {
  const email = str(f, 'email', 200).toLowerCase(), username = str(f, 'username', 24).toLowerCase(), name = str(f, 'name', 60);
  const password = String(f.get('password') ?? ''), birth = str(f, 'birth', 10);
  if (!/^\S+@\S+\.\S+$/.test(email)) fail('/register', 'Enter a valid email address.');
  if (!/^[a-z0-9_]{3,24}$/.test(username)) fail('/register', 'Usernames are 3 to 24 letters, numbers or underscores.');
  if (!name) fail('/register', 'Enter your name.');
  if (password.length < 10 || password.length > 200) fail('/register', 'Use a password of at least 10 characters.');
  if (!validDate(birth) || birth > today()) fail('/register', 'Enter your date of birth.');
  if (age(birth) < 18) fail('/register', 'SWIMVERSE is currently open to people aged 18 and over.');
  if (f.get('terms') !== 'on') fail('/register', 'Please agree to the community rules.');
  if (await one('select 1 from users where email=$1 or username=$2', [email, username])) fail('/register', 'That email or username is already in use.');
  const u = await one<{ id: number }>('insert into users(email,username,password_hash,name,birth_date) values($1,$2,$3,$4,$5) returning id',
    [email, username, await hashPassword(password), name, birth]);
  await startSession(u!.id);
  redirect('/onboarding');
}
export async function login(f: FormData) {
  const email = str(f, 'email', 200).toLowerCase();
  await throttle('login:' + email, '/login');
  const u = await one('select id,password_hash from users where email=$1', [email]);
  if (!u || !(await checkPassword(String(f.get('password') ?? ''), u.password_hash))) fail('/login', 'Wrong email or password.');
  await q('delete from attempts where key=$1', ['login:' + email]);
  await startSession(u.id);
  redirect('/home');
}
export async function logout() { await endSession(); redirect('/'); }

export async function forgot(f: FormData) {
  const email = str(f, 'email', 200).toLowerCase();
  await throttle('forgot:' + email, '/forgot', 4);
  const u = await one('select id from users where email=$1', [email]);
  if (u) {
    const token = randomBytes(32).toString('hex');
    await q(`insert into resets values($1,$2, now() + interval '1 hour')`, [sha(token), u.id]);
    // No email service is connected yet, so the site owner passes this link on.
    console.log(`\nPassword reset for ${email}: ${process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000'}/reset?token=${token}\n`);
  }
  redirect('/forgot?sent=1');
}
export async function reset(f: FormData) {
  const token = str(f, 'token', 80), password = String(f.get('password') ?? ''), back = `/reset?token=${encodeURIComponent(token)}`;
  if (password.length < 10 || password.length > 200) fail(back, 'Use a password of at least 10 characters.');
  const r = await one('delete from resets where token_hash=$1 and expires_at>now() returning user_id', [sha(token)]);
  if (!r) fail(back, 'This link has expired or was already used.');
  await q('update users set password_hash=$1 where id=$2', [await hashPassword(password), r.user_id]);
  await q('delete from sessions where user_id=$1', [r.user_id]);
  redirect('/login?ok=Password+changed.+Log+in+with+the+new+one.');
}

export async function saveProfile(f: FormData) {
  const u = await requireUser();
  const back = str(f, 'back') === '/onboarding' ? '/onboarding' : '/settings';
  const avatar = await saveImage(u.id, f.get('avatar'), back), cover = await saveImage(u.id, f.get('cover'), back);
  const list = (k: string) => f.getAll(k).map(String).join(', ').slice(0, 200);
  await q(
    `update users set name=$2,bio=$3,country=$4,city=$5,level=$6,strokes=$7,distances=$8,club_name=$9,goals=$10,account_type=$11,
     monthly_goal_m=$12, avatar_id=coalesce($13,avatar_id), cover_id=coalesce($14,cover_id), onboarded=true where id=$1`,
    [u.id, str(f, 'name', 60) || u.name, str(f, 'bio', 300), str(f, 'country', 60), str(f, 'city', 60), str(f, 'level', 30), list('strokes'),
      str(f, 'distances', 100), str(f, 'club_name', 80), str(f, 'goals', 300), str(f, 'account_type', 40),
      Math.max(0, Math.min(int(f, 'monthly_goal_km'), 500)) * 1000, avatar, cover],
  );
  redirect(back === '/onboarding' ? '/home' : '/settings?ok=Profile+saved.');
}
export async function savePrivacy(f: FormData) {
  const u = await requireUser();
  const muted = ['follow', 'like', 'comment', 'reply', 'mention', 'message', 'pb', 'challenge', 'club'].filter((t) => f.get('n_' + t) !== 'on').join(',');
  const priv = f.get('is_private') === 'on';
  await q('update users set is_private=$2, default_visibility=$3, show_stats=$4, show_pbs=$5, muted=$6 where id=$1',
    [u.id, priv, pick(str(f, 'default_visibility'), VIS, 'followers'), f.get('show_stats') === 'on', f.get('show_pbs') === 'on', muted]);
  if (!priv) await q(`update follows set status='accepted' where followee_id=$1`, [u.id]);
  redirect('/settings?ok=Privacy+and+notification+settings+saved.');
}
export async function changePassword(f: FormData) {
  const u = await requireUser();
  const next = String(f.get('next') ?? '');
  if (!(await checkPassword(String(f.get('current') ?? ''), u.password_hash))) fail('/settings', 'Your current password is wrong.');
  if (next.length < 10 || next.length > 200) fail('/settings', 'Use a password of at least 10 characters.');
  await q('update users set password_hash=$1 where id=$2', [await hashPassword(next), u.id]);
  await q('delete from sessions where user_id=$1', [u.id]);
  await startSession(u.id);
  redirect('/settings?ok=Password+changed.+Other+devices+were+logged+out.');
}
export async function deleteAccount(f: FormData) {
  const u = await requireUser();
  if (!(await checkPassword(String(f.get('password') ?? ''), u.password_hash))) fail('/settings', 'Wrong password, so nothing was deleted.');
  await endSession();
  await q('delete from users where id=$1', [u.id]);
  redirect('/?ok=Your+account+and+data+were+deleted.');
}
