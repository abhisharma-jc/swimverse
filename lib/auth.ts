import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { one, q } from './db';

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}
export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), await scrypt(password, Buffer.from(salt, 'hex'), 64));
}
export async function startSession(userId: number) {
  const token = randomBytes(32).toString('hex');
  await q(`insert into sessions values($1,$2, now() + interval '30 days')`, [sha(token), userId]);
  (await cookies()).set('sv', token, { httpOnly: true, sameSite: 'lax', secure: !!process.env.SECURE_COOKIES, path: '/', maxAge: 30 * 86400 });
}
export async function endSession() {
  const jar = await cookies();
  const t = jar.get('sv')?.value;
  if (t) await q('delete from sessions where token_hash=$1', [sha(t)]);
  jar.delete('sv');
}
export type User = {
  id: number; email: string; username: string; password_hash: string; name: string; bio: string; country: string; city: string;
  birth_date: string; level: string; strokes: string; distances: string; club_name: string; goals: string; account_type: string;
  is_private: boolean; default_visibility: string; show_stats: boolean; show_pbs: boolean; muted: string; monthly_goal_m: number;
  avatar_id: number | null; cover_id: number | null; onboarded: boolean;
};
export async function currentUser(): Promise<User | undefined> {
  const t = (await cookies()).get('sv')?.value;
  if (!t) return;
  return one<User>('select u.* from sessions s join users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at>now()', [sha(t)]);
}
export async function requireUser() {
  return (await currentUser()) ?? redirect('/login');
}
export const isAdmin = (u: User) => !!process.env.ADMIN_EMAIL && u.email === process.env.ADMIN_EMAIL.toLowerCase();
