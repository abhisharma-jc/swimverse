import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';

export default async function Landing() {
  if (await currentUser()) redirect('/home');
  return (
    <main className="landing">
      <header><span className="brand">SWIMVERSE</span><nav><Link href="/login">Log in</Link><Link href="/register" className="btn aqua">Join</Link></nav></header>
      <section className="hero">
        <p className="eyebrow">FOR EVERY SWIMMER</p>
        <h1>Record your swim.<br />Understand your progress.<br /><em>Share your journey.</em></h1>
        <p>A social home for swimmers with the detail of a training log: splits, pace, personal bests, clubs and challenges.</p>
        <div><Link href="/register" className="btn aqua">Create your account</Link> <Link href="/login" className="btn outline">I already swim here</Link></div>
        <div className="lanes" aria-hidden><i /><i /><i /><i /></div>
      </section>
      <section className="three">
        <div><h2>Record</h2><p>Log sets, splits, rest and stroke counts in pool or open water, or import a CSV file.</p></div>
        <div><h2>Understand</h2><p>See pace, training volume, split consistency and personal bests. Only measured data, never guesses.</p></div>
        <div><h2>Share</h2><p>Post photos and swims to followers and clubs, and choose who sees each one.</p></div>
      </section>
      <footer><Link href="/rules">Community rules and privacy</Link></footer>
    </main>
  );
}
