import Link from 'next/link';
import { register } from '@/lib/actions/account';
import { Submit } from '@/components/client';
export default function Register() {
  return (
    <form action={register} className="card stack">
      <h1>Join SWIMVERSE</h1>
      <label>Name<input name="name" required maxLength={60} autoComplete="name" /></label>
      <label>Username<input name="username" required pattern="[A-Za-z0-9_]{3,24}" title="3 to 24 letters, numbers or underscores" autoComplete="username" /></label>
      <label>Email<input type="email" name="email" required autoComplete="email" /></label>
      <label>Password (10 characters or more)<input type="password" name="password" required minLength={10} autoComplete="new-password" /></label>
      <label>Date of birth (never shown to others)<input type="date" name="birth" required /></label>
      <label className="check"><input type="checkbox" name="terms" required /> I am 18 or older and agree to the <Link href="/rules" target="_blank">community rules</Link></label>
      <Submit>Create account</Submit>
      <p className="muted">Your account starts private. <Link href="/login">Already registered?</Link></p>
    </form>
  );
}
