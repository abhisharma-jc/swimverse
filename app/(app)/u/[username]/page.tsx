import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { posts, profileByName } from '@/lib/queries';
import { toggleFollow, toggleBlock, report } from '@/lib/actions/social';
import { PostCard, Avatar, Stat, Empty, Pager } from '@/components/ui';
import { Submit } from '@/components/client';
import { Chart } from '@/components/charts';
import { fmtKm, fmtTime, pace, courseName } from '@/lib/swim';

export default async function Profile({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<Record<string, string>> }) {
  const me = await requireUser(), sp = await searchParams;
  const u = await profileByName((await params).username);
  if (!u) notFound();
  const mine = u.id === me.id;
  const rel = await one(`select can_see($1,$2,'public') as open,
     (select status from follows where follower_id=$1 and followee_id=$2) as status,
     exists(select 1 from blocks where blocker_id=$1 and blocked_id=$2) as i_blocked,
     exists(select 1 from blocks where blocker_id=$2 and blocked_id=$1) as they_blocked`, [me.id, u.id]);
  if (rel.they_blocked) notFound();
  const open: boolean = rel.open;
  const counts = await one(`select (select count(*) from follows where followee_id=$1 and status='accepted')::int as followers,
     (select count(*) from follows where follower_id=$1 and status='accepted')::int as following`, [u.id]);
  const acts = open ? await q(`select * from activities where user_id=$2 and can_see($1,user_id,visibility) order by swam_on desc, id desc`, [me.id, u.id]) : [];
  const pbs = open && (mine || u.show_pbs) ? await q(`select distinct on (stroke,distance_m,course_m) * from pbs where user_id=$1 order by stroke,distance_m,course_m,time_cs`, [u.id]) : [];
  const done = open ? await q(`select c.id,c.title from challenges c join challenge_members m on m.challenge_id=c.id and m.user_id=$1
     where (select case when c.metric='distance' then coalesce(sum(d.m),0) else count(*) end from
       (select least(sum(distance_m),10000) as m from activities where user_id=$1 and swam_on between c.starts_on and c.ends_on group by swam_on) d) >= c.target`, [u.id]) : [];
  const total = acts.reduce((n, a) => n + a.distance_m, 0);
  const tab = ['posts', 'activities', 'bests', 'progress', 'achievements'].includes(sp.tab) ? sp.tab : 'posts';
  const page = Math.max(1, Number(sp.page) || 1);
  const feed = tab === 'posts' ? await posts(me.id, 'p.user_id=$2', [u.id], page) : null;
  const badges = [
    ...[1, 10, 50, 100].filter((n) => acts.length >= n).map((n) => `${n} ${n === 1 ? 'swim' : 'swims'} logged`),
    ...[10, 50, 100, 500].filter((km) => total >= km * 1000).map((km) => `${km} km swum`),
    ...done.map((c) => `Completed: ${c.title}`),
  ];
  const months = [...Array(12)].map((_, i) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 11 + i); return d.toISOString().slice(0, 7); });
  return (
    <div className="single wide">
      <div className="card profile">
        <div className="cover" style={u.cover_id && !rel.i_blocked ? { backgroundImage: `url(/media/${u.cover_id})` } : undefined} />
        <Avatar u={u} size={92} />
        <h1>{u.name}</h1>
        <p className="muted">@{u.username} · {u.account_type}{open && u.country ? ` · ${u.country}` : ''}{open && u.city && (mine || rel.status === 'accepted') ? `, ${u.city}` : ''}</p>
        {open && <>
          {u.bio && <p>{u.bio}</p>}
          <p className="muted">{[u.strokes, u.distances && `${u.distances} m`, u.club_name].filter(Boolean).join(' · ')}</p>
          {u.goals && <p className="muted">Goal: {u.goals}</p>}
        </>}
        <p><Link href={`/u/${u.username}/people?list=followers`}><b>{counts.followers}</b> followers</Link> · <Link href={`/u/${u.username}/people?list=following`}><b>{counts.following}</b> following</Link></p>
        {mine ? <Link className="btn ghost" href="/settings">Edit profile</Link> : (
          <div className="row">
            {!rel.i_blocked && <form action={toggleFollow}><input type="hidden" name="id" value={u.id} /><Submit className={rel.status ? 'btn ghost' : 'btn'}>{rel.status === 'accepted' ? 'Following ✓' : rel.status === 'pending' ? 'Requested (cancel)' : 'Follow'}</Submit></form>}
            {!rel.i_blocked && <Link className="btn ghost" href={`/messages/${u.username}`}>Message</Link>}
            <form action={toggleBlock}><input type="hidden" name="id" value={u.id} /><Submit className="link danger" confirm={rel.i_blocked ? undefined : `Block @${u.username}?`}>{rel.i_blocked ? 'Unblock' : 'Block'}</Submit></form>
            <form action={report}><input type="hidden" name="type" value="user" /><input type="hidden" name="id" value={u.id} /><Submit className="link" confirm="Report this account to the moderators?">Report</Submit></form>
          </div>
        )}
      </div>
      {!open ? <Empty>{rel.i_blocked ? 'You blocked this swimmer.' : 'This account is private. Follow to see their swims and posts.'}</Empty> : <>
        {(mine || u.show_stats) && <div className="stats">
          <Stat label="DISTANCE" value={fmtKm(total)} /><Stat label="SESSIONS" value={acts.length} /><Stat label="EVENTS WITH A PB" value={pbs.length} /><Stat label="ACHIEVEMENTS" value={badges.length} />
        </div>}
        <div className="tabs-inline">{[['posts', 'Posts'], ['activities', 'Activities'], ['bests', 'Personal bests'], ['progress', 'Progress'], ['achievements', 'Achievements']].map(([k, l]) => <Link key={k} href={`?tab=${k}`} className={k === tab ? 'on' : ''}>{l}</Link>)}</div>
        {feed && <>{feed.rows.map((p) => <PostCard key={p.id} p={p} me={me} />)}{!feed.rows.length && <Empty>No posts yet.</Empty>}<Pager page={page} more={feed.more} params={{ tab }} /></>}
        {tab === 'activities' && (acts.length ? <div className="card list">{acts.slice(0, 50).map((a) => <Link key={a.id} href={`/activity/${a.id}`}><span><strong>{a.title}</strong><small>{a.swam_on} · {a.stroke}</small></span><span>{fmtKm(a.distance_m)}<small>{fmtTime(pace(a.duration_cs, a.distance_m))} /100m</small></span></Link>)}</div> : <Empty>No visible swims.</Empty>)}
        {tab === 'bests' && (pbs.length ? <div className="card list">{pbs.map((b) => <div key={b.id}><span><strong>{b.distance_m} m {b.stroke}</strong><small>{courseName(b.course_m)} · {b.achieved_on} · {b.source}</small></span><span><strong>{fmtTime(b.time_cs)}</strong></span></div>)}</div> : <Empty>No personal bests to show.</Empty>)}
        {tab === 'progress' && (mine || u.show_stats ? <Chart type="bar" title="Distance per month" note="Last 12 months" format={(v) => fmtKm(Math.round(v))}
          data={months.map((m) => ({ label: m, value: acts.filter((a) => a.swam_on.startsWith(m)).reduce((n, a) => n + a.distance_m, 0) }))} /> : <Empty>This swimmer keeps statistics private.</Empty>)}
        {tab === 'achievements' && (badges.length ? <div className="badges">{badges.map((b) => <span key={b} className="card">★ {b}</span>)}</div> : <Empty>Achievements appear as swims are logged.</Empty>)}
      </>}
    </div>
  );
}
