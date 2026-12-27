import { q, one } from './db';

export const POST_SELECT = `
  select p.*, u.username, u.name, u.avatar_id, c.name as club,
    (select count(*) from likes l where l.post_id=p.id) as likes,
    (select count(*) from comments m where m.post_id=p.id) as comments,
    exists(select 1 from likes l where l.post_id=p.id and l.user_id=$1) as liked,
    exists(select 1 from saves s where s.post_id=p.id and s.user_id=$1) as saved,
    a.title as a_title, a.distance_m as a_distance, a.duration_cs as a_duration, a.stroke as a_stroke, a.pool_m as a_pool, a.kind as a_kind,
    b.stroke as pb_stroke, b.distance_m as pb_distance, b.time_cs as pb_time, b.achieved_on as pb_date, b.course_m as pb_course, b.source as pb_source,
    (select min(o.time_cs) from pbs o where o.user_id=b.user_id and o.stroke=b.stroke and o.distance_m=b.distance_m and o.course_m=b.course_m and o.achieved_on<=b.achieved_on and o.id<>b.id and o.time_cs>b.time_cs) as pb_prev
  from posts p join users u on u.id=p.user_id
    left join clubs c on c.id=p.club_id left join activities a on a.id=p.activity_id left join pbs b on b.id=p.pb_id`;

export const PAGE = 15;
/** where uses $2 onwards; $1 is always the viewer. Visibility is enforced here for every caller. */
export async function posts(viewer: number, where = 'true', params: unknown[] = [], page = 1, order = 'p.created_at desc') {
  const rows = await q(`${POST_SELECT} where can_see_post($1,p.id) and (${where}) order by ${order} limit ${PAGE + 1} offset ${(page - 1) * PAGE}`, [viewer, ...params]);
  return { rows: rows.slice(0, PAGE), more: rows.length > PAGE };
}

export async function notify(userId: number, actorId: number, type: string, text: string, link: string) {
  if (userId === actorId) return;
  await q(
    `insert into notifications(user_id,actor_id,type,text,link)
     select $1,$2,$3,$4,$5 from users where id=$1 and not blocked($1,$2) and position($3 in muted)=0`,
    [userId, actorId, type, text, link],
  );
}
export const profileByName = (username: string) => one('select * from users where username=$1', [username.toLowerCase()]);

/** Challenge progress. Distance counts at most 10 km a day and sessions once a day, so overtraining never helps. */
export async function leaderboard(challengeId: number, viewer: number) {
  return q(
    `with c as (select * from challenges where id=$1),
     daily as (select m.user_id, a.swam_on, least(sum(a.distance_m),10000) as metres
       from challenge_members m join c on c.id=m.challenge_id
       join activities a on a.user_id=m.user_id and a.swam_on between c.starts_on and c.ends_on
       group by m.user_id, a.swam_on)
     select u.id, u.username, u.name, u.level, u.avatar_id,
       coalesce(case when (select metric from c)='distance' then sum(d.metres) else count(d.swam_on) end,0)::int as value
     from challenge_members m join users u on u.id=m.user_id left join daily d on d.user_id=m.user_id
     where m.challenge_id=$1 and not blocked($2,u.id) group by u.id order by value desc, u.name`,
    [challengeId, viewer],
  );
}
