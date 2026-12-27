import { saveProfile } from '@/lib/actions/account';
import type { User } from '@/lib/auth';
import { STROKES } from '@/lib/swim';
import { Submit } from './client';

export function ProfileForm({ u, back }: { u: User; back: string }) {
  const opts = (list: string[]) => list.map((x) => <option key={x}>{x}</option>);
  return (
    <form action={saveProfile} className="card stack">
      <input type="hidden" name="back" value={back} />
      <div className="grid2">
        <label>Display name<input name="name" defaultValue={u.name} required maxLength={60} /></label>
        <label>Account type<select name="account_type" defaultValue={u.account_type}>{opts(['Recreational swimmer', 'Competitive swimmer', 'Professional athlete', 'Coach', 'Swimming club or team'])}</select></label>
        <label>Profile photo<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" /></label>
        <label>Cover photo<input type="file" name="cover" accept="image/jpeg,image/png,image/webp" /></label>
        <label>Country<input name="country" defaultValue={u.country} maxLength={60} /></label>
        <label>City (optional, followers only)<input name="city" defaultValue={u.city} maxLength={60} /></label>
        <label>Experience<select name="level" defaultValue={u.level}>{opts(['Beginner', 'Intermediate', 'Advanced', 'Elite', 'Masters'])}</select></label>
        <label>Club or team<input name="club_name" defaultValue={u.club_name} maxLength={80} /></label>
        <label>Preferred race distances<input name="distances" defaultValue={u.distances} placeholder="50, 100, 200" maxLength={100} /></label>
        <label>Monthly distance goal (km)<input type="number" name="monthly_goal_km" min="0" max="500" defaultValue={u.monthly_goal_m / 1000 || ''} /></label>
      </div>
      <fieldset><legend>Your strokes</legend><div className="checks">
        {STROKES.map((s) => <label key={s} className="check"><input type="checkbox" name="strokes" value={s} defaultChecked={u.strokes.includes(s)} /> {s}</label>)}
      </div></fieldset>
      <label>About you<textarea name="bio" rows={3} maxLength={300} defaultValue={u.bio} /></label>
      <label>Swimming goals<input name="goals" defaultValue={u.goals} maxLength={300} /></label>
      <Submit>Save profile</Submit>
    </form>
  );
}
