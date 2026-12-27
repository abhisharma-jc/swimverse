import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { posts } from '@/lib/queries';
import { Head, Avatar, PostCard, Empty } from '@/components/ui';
import { STROKES } from '@/lib/swim';

export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireUser(), sp = await searchParams;
  const term = (sp.q ?? '').slice(0, 60), like = `%${term.replace(/[%_\\]/g, '\\$&')}%`;
  // Filters on profile details only match accounts whose details this viewer may see.
  const people = await q(`select u.id,u.username,u.name,u.avatar_id, can_see($1,u.id,'public') as open, u.level, u.country, u.account_type from users u
    where u.id<>$1 and not blocked($1,u.id) and (u.name ilike $2 or u.username ilike $2)
      and ($3='' or (can_see($1,u.id,'public') and u.country ilike $3)) and ($4='' or (can_see($1,u.id,'public') and u.strokes like '%'||$4||'%'))
      and ($5='' or (can_see($1,u.id,'public') and u.level=$5)) and ($6='' or u.account_type=$6)
    order by u.created_at desc limit 30`, [me.id, like, sp.country ?? '', sp.stroke ?? '', sp.level ?? '', sp.type ?? '']);
  const found = await posts(me.id, term ? 'p.body ilike $2' : `p.created_at > now() - interval '30 days' and p.user_id<>$1`, term ? [like] : [], 1,
    term ? undefined : '(select count(*) from likes l where l.post_id=p.id) desc, p.created_at desc');
  const clubs = await q('select id,name,kind,about from clubs where name ilike $1 or about ilike $1 order by created_at desc limit 8', [like]);
  const challenges = await q(`select id,title,ends_on from challenges c where ends_on>=current_date and title ilike $2
    and (club_id is null or exists(select 1 from club_members m where m.club_id=c.club_id and m.user_id=$1 and m.status='accepted')) order by ends_on limit 8`, [me.id, like]);
  const select = (name: string, label: string, list: readonly string[]) => (
    <label>{label}<select name={name} defaultValue={sp[name] ?? ''}><option value="">Any</option>{list.map((x) => <option key={x}>{x}</option>)}</select></label>
  );
  return (
    <div className="columns">
      <section>
        <Head title="Explore" />
        <form className="card row">
          <label className="grow">Search<input name="q" defaultValue={term} placeholder="Swimmers, clubs, posts, challenges" /></label>
          <label>Country<input name="country" defaultValue={sp.country} /></label>
          {select('stroke', 'Stroke', STROKES)}
          {select('level', 'Level', ['Beginner', 'Intermediate', 'Advanced', 'Elite', 'Masters'])}
          {select('type', 'Account', ['Recreational swimmer', 'Competitive swimmer', 'Professional athlete', 'Coach', 'Swimming club or team'])}
          <button className="btn">Search</button>
        </form>
        <h2>{term ? 'Posts' : 'Popular this month'}</h2>
        {found.rows.map((p) => <PostCard key={p.id} p={p} me={me} />)}
        {!found.rows.length && <Empty>No posts found.</Empty>}
      </section>
      <aside className="rail">
        <div className="card"><h2>Swimmers</h2>
          {people.map((s) => <Link className="person" key={s.id} href={`/u/${s.username}`}><Avatar u={s} size={34} /><span><strong>{s.name}</strong><small>@{s.username}{s.open ? ` · ${[s.level, s.country].filter(Boolean).join(' · ')}` : ' · private'}</small></span></Link>)}
          {!people.length && <p className="muted">No swimmers match.</p>}</div>
        <div className="card"><h2>Clubs and communities</h2>{clubs.map((c) => <p key={c.id}><Link href={`/clubs/${c.id}`}><strong>{c.name}</strong></Link><br /><small className="muted">{c.kind}</small></p>)}{!clubs.length && <p className="muted">None found.</p>}</div>
        <div className="card"><h2>Open challenges</h2>{challenges.map((c) => <p key={c.id}><Link href={`/challenges/${c.id}`}>{c.title}</Link><br /><small className="muted">ends {c.ends_on}</small></p>)}{!challenges.length && <p className="muted">None found.</p>}</div>
      </aside>
    </div>
  );
}
