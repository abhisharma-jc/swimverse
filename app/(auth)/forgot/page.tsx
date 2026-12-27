import { forgot } from '@/lib/actions/account';
import { Submit } from '@/components/client';
export default async function Forgot({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  if ((await searchParams).sent) return <div className="card"><h1>Request received</h1><p>If that email has an account, a reset link was created. Ask the site owner to send it to you; it works for one hour.</p></div>;
  return (
    <form action={forgot} className="card stack"><h1>Reset password</h1>
      <label>Email<input type="email" name="email" required /></label><Submit>Request reset link</Submit></form>
  );
}
