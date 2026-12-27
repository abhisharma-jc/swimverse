import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { ProfileForm } from '@/components/profile-form';
export default async function Onboarding() {
  const u = await requireUser();
  return <main className="narrow wide"><h1>Set up your swimmer profile</h1><p className="muted">You can change all of this later. <Link href="/home">Skip for now</Link></p><ProfileForm u={u} back="/onboarding" /></main>;
}
