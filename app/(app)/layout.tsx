import Link from 'next/link';
import { requireUser, isAdmin } from '@/lib/auth';
import { one } from '@/lib/db';
import { logout } from '@/lib/actions/account';
import { Nav } from '@/components/client';
import { Avatar } from '@/components/ui';
import { Icon } from '@/components/icons';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  const n = await one(`select (select count(*) from notifications where user_id=$1 and read_at is null) as notes,
    (select count(*) from messages where recipient_id=$1 and read_at is null and not blocked($1,sender_id)) as msgs`, [me.id]);
  const items: [string, string, string, number?][] = [
    ['/home', 'home', 'Home'], ['/explore', 'search', 'Explore'], ['/performance', 'chart', 'Performance'], ['/activities', 'waves', 'Activities'],
    ['/bests', 'star', 'Personal bests'], ['/challenges', 'target', 'Challenges'], ['/clubs', 'people', 'Communities'], ['/messages', 'mail', 'Messages', n.msgs],
    ['/notifications', 'bell', 'Notifications', n.notes], [`/u/${me.username}`, 'user', 'My profile'], ['/review', 'review', 'Review'], ['/settings', 'sliders', 'Settings'],
    ...(isAdmin(me) ? ([['/admin', 'flag', 'Moderation']] as [string, string, string][]) : []),
  ];
  return (
    <div className="shell">
      <aside>
        <Link href="/home" className="brand">SWIMVERSE</Link>
        <Link href="/log" className="btn aqua">+ Log a swim</Link>
        <Nav items={items} className="side" />
        <div className="me"><Avatar u={me} size={34} /><div><strong>{me.name}</strong><small>@{me.username}</small></div></div>
        <form action={logout}><button className="link">Log out</button></form>
      </aside>
      <div className="mobile-top">
        <Link href="/home" className="brand">SWIMVERSE</Link>
        <details><summary aria-label="Open menu"><Icon name="menu" /></summary><Nav items={items} className="drop" /><form action={logout}><button className="link">Log out</button></form></details>
      </div>
      <main>{children}</main>
      <Nav className="tabs" items={[['/home', 'home', 'Home'], ['/explore', 'search', 'Explore'], ['/log', 'plus', 'Log'], ['/performance', 'chart', 'Stats'], [`/u/${me.username}`, 'user', 'Me']]} />
    </div>
  );
}
