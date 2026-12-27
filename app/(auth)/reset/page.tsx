import { reset } from '@/lib/actions/account';
import { Submit } from '@/components/client';
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <form action={reset} className="card stack"><h1>Choose a new password</h1>
      <input type="hidden" name="token" value={(await searchParams).token ?? ''} />
      <label>New password<input type="password" name="password" minLength={10} required autoComplete="new-password" /></label><Submit>Save password</Submit></form>
  );
}
