import Link from 'next/link';
export default function NotFound() { return <main className="narrow"><div className="card"><h1>Not available</h1><p>This page does not exist, or you do not have permission to see it.</p><Link href="/home">Back to home</Link></div></main>; }
