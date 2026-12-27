import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { savePrivacy, changePassword, deleteAccount } from '@/lib/actions/account';
import { toggleBlock } from '@/lib/actions/social';
import { ProfileForm } from '@/components/profile-form';
import { Head, Visibility } from '@/components/ui';
import { Submit } from '@/components/client';

export default async function Settings() {
  const me = await requireUser();
  const blocked = await q('select u.id,u.username from blocks b join users u on u.id=b.blocked_id where b.blocker_id=$1', [me.id]);
  const muted = me.muted.split(',');
  const kinds = [['follow', 'New followers'], ['like', 'Likes'], ['comment', 'Comments'], ['reply', 'Replies'], ['mention', 'Mentions'], ['message', 'Messages'], ['club', 'Club announcements']];
  return (
    <div className="single wide">
      <Head title="Settings and privacy" />
      <ProfileForm u={me} back="/settings" />
      <form action={savePrivacy} className="card stack">
        <h2>Privacy and notifications</h2>
        <label className="check"><input type="checkbox" name="is_private" defaultChecked={me.is_private} /> Private account: I approve each follower</label>
        <label className="check"><input type="checkbox" name="show_stats" defaultChecked={me.show_stats} /> Show my statistics on my profile</label>
        <label className="check"><input type="checkbox" name="show_pbs" defaultChecked={me.show_pbs} /> Show my personal bests on my profile</label>
        <label>Default audience for new swims and posts<select name="default_visibility" defaultValue={me.default_visibility}><option value="public">Everyone</option><option value="followers">Followers</option><option value="private">Only me</option></select></label>
        <fieldset><legend>Notify me about</legend><div className="checks">{kinds.map(([k, l]) => <label key={k} className="check"><input type="checkbox" name={'n_' + k} defaultChecked={!muted.includes(k)} /> {l}</label>)}</div></fieldset>
        <Submit>Save settings</Submit>
      </form>
      <form action={changePassword} className="card stack"><h2>Password</h2>
        <label>Current password<input type="password" name="current" required autoComplete="current-password" /></label>
        <label>New password<input type="password" name="next" required minLength={10} autoComplete="new-password" /></label><Submit>Change password</Submit></form>
      <div className="card"><h2>Blocked swimmers</h2>{blocked.map((b) => <form action={toggleBlock} key={b.id} className="row"><input type="hidden" name="id" value={b.id} /><Link href={`/u/${b.username}`}>@{b.username}</Link><Submit className="link">Unblock</Submit></form>)}{!blocked.length && <p className="muted">Nobody.</p>}</div>
      <div className="card"><h2>Your data</h2><p><a className="btn ghost" href="/export">Download my data (JSON)</a></p><p><Link href="/rules">Community rules and privacy</Link></p></div>
      <form action={deleteAccount} className="card stack danger-zone"><h2>Delete account</h2><p className="muted">This permanently removes your profile, swims, posts, photos and messages.</p>
        <label>Your password<input type="password" name="password" required /></label><Submit className="btn red" confirm="Delete your account permanently?">Delete my account</Submit></form>
    </div>
  );
}
