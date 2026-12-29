export const SCHEMA = `
create table if not exists users(
  id serial primary key, email text not null unique, username text not null unique, password_hash text not null,
  name text not null, bio text not null default '', country text not null default '', city text not null default '',
  birth_date date not null, level text not null default 'Beginner', strokes text not null default '',
  distances text not null default '', club_name text not null default '', goals text not null default '',
  account_type text not null default 'Recreational swimmer', is_private boolean not null default true,
  default_visibility text not null default 'followers', show_stats boolean not null default true,
  show_pbs boolean not null default true, muted text not null default '', monthly_goal_m int not null default 0,
  avatar_id int, cover_id int, onboarded boolean not null default false, created_at timestamptz not null default now());
create table if not exists sessions(token_hash text primary key, user_id int not null references users on delete cascade, expires_at timestamptz not null);
create table if not exists resets(token_hash text primary key, user_id int not null references users on delete cascade, expires_at timestamptz not null);
create table if not exists attempts(key text not null, at timestamptz not null default now());
create table if not exists media(id serial primary key, owner_id int not null references users on delete cascade, mime text not null, bytes bytea not null, created_at timestamptz not null default now());
create table if not exists follows(follower_id int references users on delete cascade, followee_id int references users on delete cascade, status text not null, created_at timestamptz not null default now(), primary key(follower_id, followee_id));
create table if not exists blocks(blocker_id int references users on delete cascade, blocked_id int references users on delete cascade, primary key(blocker_id, blocked_id));
create table if not exists activities(
  id serial primary key, user_id int not null references users on delete cascade, title text not null, swam_on date not null,
  start_time text not null default '', setting text not null default 'pool', pool_m numeric not null default 25,
  stroke text not null, kind text not null default 'Training', distance_m int not null check(distance_m>0),
  duration_cs int not null check(duration_cs>0), notes text not null default '', visibility text not null,
  source text not null default 'manual', media_id int references media on delete set null, created_at timestamptz not null default now());
create table if not exists sets(id serial primary key, activity_id int not null references activities on delete cascade, position int not null,
  reps int not null, distance_m int not null, stroke text not null, time_cs int, rest_s int, strokes_per_length int);
create table if not exists splits(id serial primary key, activity_id int not null references activities on delete cascade, position int not null,
  distance_m int not null, time_cs int not null, strokes int);
create table if not exists pbs(id serial primary key, user_id int not null references users on delete cascade, stroke text not null,
  distance_m int not null, course_m numeric not null, time_cs int not null, achieved_on date not null, source text not null,
  activity_id int references activities on delete cascade, created_at timestamptz not null default now());
create table if not exists clubs(id serial primary key, name text not null unique, kind text not null, about text not null default '',
  is_open boolean not null default true, owner_id int not null references users on delete cascade, created_at timestamptz not null default now());
create table if not exists club_members(club_id int references clubs on delete cascade, user_id int references users on delete cascade, role text not null default 'member', status text not null default 'accepted', primary key(club_id,user_id));
create table if not exists posts(id serial primary key, user_id int not null references users on delete cascade, body text not null default '',
  media_id int references media on delete set null, activity_id int references activities on delete cascade, pb_id int references pbs on delete cascade,
  club_id int references clubs on delete cascade, visibility text not null, created_at timestamptz not null default now());
create table if not exists likes(post_id int references posts on delete cascade, user_id int references users on delete cascade, primary key(post_id,user_id));
create table if not exists saves(post_id int references posts on delete cascade, user_id int references users on delete cascade, primary key(post_id,user_id));
create table if not exists comments(id serial primary key, post_id int not null references posts on delete cascade, user_id int not null references users on delete cascade,
  parent_id int references comments on delete cascade, body text not null, created_at timestamptz not null default now());
create table if not exists challenges(id serial primary key, title text not null, about text not null default '', metric text not null,
  target int not null, starts_on date not null, ends_on date not null, creator_id int not null references users on delete cascade, club_id int references clubs on delete cascade);
create table if not exists challenge_members(challenge_id int references challenges on delete cascade, user_id int references users on delete cascade, primary key(challenge_id,user_id));
create table if not exists messages(id serial primary key, sender_id int not null references users on delete cascade, recipient_id int not null references users on delete cascade,
  body text not null default '', post_id int references posts on delete set null, created_at timestamptz not null default now(), read_at timestamptz);
create table if not exists notifications(id serial primary key, user_id int not null references users on delete cascade, actor_id int references users on delete cascade,
  type text not null, text text not null, link text not null, created_at timestamptz not null default now(), read_at timestamptz);
create table if not exists reports(id serial primary key, reporter_id int references users on delete set null, target_type text not null, target_id int not null,
  reason text not null, resolved boolean not null default false, created_at timestamptz not null default now());
-- What people think of the app itself. One per person, shown to every signed-in user.
create table if not exists reviews(id serial primary key, user_id int not null unique references users on delete cascade,
  rating int not null check(rating between 1 and 5), body text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now());
-- Reviews saved before they were shown to everyone stay hidden until their author saves again.
alter table reviews add column if not exists shared boolean not null default false;
create index if not exists posts_user on posts(user_id, created_at desc);
create index if not exists act_user on activities(user_id, swam_on desc);
create index if not exists msg_pair on messages(recipient_id, sender_id);

create or replace function blocked(a int, b int) returns boolean language sql stable as $f$
  select exists(select 1 from blocks where (blocker_id=a and blocked_id=b) or (blocker_id=b and blocked_id=a)) $f$;
-- The single privacy rule used by every query that shows one person's content to another.
create or replace function can_see(viewer int, owner int, vis text) returns boolean language sql stable as $f$
  select viewer = owner or (not blocked(viewer, owner) and (
    (vis = 'public' and not (select is_private from users where id = owner))
    or (vis in ('public','followers') and exists(select 1 from follows where follower_id=viewer and followee_id=owner and status='accepted')))) $f$;
create or replace function can_see_post(viewer int, pid int) returns boolean language sql stable as $f$
  select exists(select 1 from posts p where p.id = pid and (p.user_id = viewer or
    case when p.club_id is null then can_see(viewer, p.user_id, p.visibility)
    else not blocked(viewer, p.user_id) and exists(select 1 from club_members m where m.club_id=p.club_id and m.user_id=viewer and m.status='accepted') end)) $f$;
`;
