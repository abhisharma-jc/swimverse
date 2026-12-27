import Link from 'next/link';
import { login } from '@/lib/actions/account';
import { Submit } from '@/components/client';
export default function Login() {
  return (
    <form action={login} className="card stack">
      <h1>Welcome back</h1>
      <label>Email<input type="email" name="email" required autoComplete="email" /></label>
      <label>Password<input type="password" name="password" required autoComplete="current-password" /></label>
      <Submit>Log in</Submit>
      <p className="muted"><Link href="/forgot">Forgot password?</Link> · <Link href="/register">Create an account</Link></p>
    </form>
  );
}
