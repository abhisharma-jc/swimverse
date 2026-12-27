'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q, one, tx } from '../db';
import { requireUser } from '../auth';
import { str, int, fail, pick, VIS, validDate, today } from '../form';
import { saveImage, dropOrphans } from '../upload';
import { parseTime, STROKES, isPbDistance } from '../swim';

type SetRow = { reps: string; distance: string; stroke: string; time: string; rest: string; strokes: string };
type SplitRow = { distance: string; time: string; strokes: string };
const whole = (v: string, min: number, max: number) => { const n = Number(v); return v !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null; };
const rows = <T>(s: string): T[] => { try { const v = JSON.parse(s); return Array.isArray(v) ? v.slice(0, 100) : []; } catch { return []; } };

export async function logSwim(_: { error: string } | null, f: FormData): Promise<{ error: string }> {
  const u = await requireUser();
  const title = str(f, 'title', 80), date = str(f, 'date', 10), setting = f.get('setting') === 'open' ? 'open' : 'pool';
  const pool = setting === 'open' ? 0 : Number(f.get('pool'));
  const stroke = setting === 'open' ? 'Open water' : pick(str(f, 'stroke'), STROKES, 'Freestyle');
  if (!title) return { error: 'Give the session a name.' };
  if (!validDate(date) || date > today()) return { error: 'Choose a date that is not in the future.' };
  if (setting === 'pool' && !(pool >= 10 && pool <= 100)) return { error: 'Pool length must be between 10 and 100 metres.' };

  const sets: unknown[][] = [];
  for (const [i, s] of rows<SetRow>(str(f, 'sets', 20000)).entries()) {
    if (!s.distance && !s.time) continue;
    const reps = whole(s.reps || '1', 1, 200), d = whole(s.distance, 1, 20000), t = s.time ? parseTime(s.time) : null;
    if (!reps || !d || (s.time && !t)) return { error: `Set ${i + 1}: check the repeats, distance and time.` };
    if (pool && d % pool !== 0) return { error: `Set ${i + 1}: ${d} m is not a whole number of ${pool} m lengths.` };
    sets.push([reps, d, pick(s.stroke, STROKES, 'Freestyle'), t, whole(s.rest, 0, 3600), whole(s.strokes, 1, 200)]);
  }
  const splits: unknown[][] = [];
  for (const [i, s] of rows<SplitRow>(str(f, 'splits', 20000)).entries()) {
    if (!s.distance && !s.time) continue;
    const d = whole(s.distance, 1, 5000), t = parseTime(s.time);
    if (!d || !t) return { error: `Split ${i + 1}: enter a distance and a time such as 29.10.` };
    if (pool && d % pool !== 0) return { error: `Split ${i + 1}: ${d} m is not a whole number of ${pool} m lengths.` };
    splits.push([d, t, whole(s.strokes, 1, 5000)]);
  }
  const sum = (a: any[], fn: (r: any) => number) => a.reduce((n, r) => n + fn(r), 0);
  const setDistance = sum(sets, (s) => s[0] * s[1]), splitDistance = sum(splits, (s) => s[0]), splitTime = sum(splits, (s) => s[1]);
  const distance = Number(f.get('distance')) || splitDistance || setDistance;
  if (!Number.isInteger(distance) || distance < 1 || distance > 100000) return { error: 'Enter the total distance in metres.' };
  if (pool && distance % pool !== 0) return { error: `${distance} m is not a whole number of ${pool} m lengths.` };
  if (splits.length && splitDistance !== distance) return { error: `Splits add up to ${splitDistance} m but the total is ${distance} m.` };
  if (sets.length && setDistance !== distance) return { error: `Sets add up to ${setDistance} m but the total is ${distance} m.` };
  const typed = str(f, 'duration', 12);
  const duration = typed ? parseTime(typed) : splitTime || null;
  if (!duration) return { error: 'Enter the total time as mm:ss, or h:mm:ss.' };
  if (splits.length && duration < splitTime) return { error: 'Total time is shorter than the splits added together.' };
  if (distance / (duration / 100) > 2.6) return { error: 'That is faster than any recorded swim. Check the time: 45 means 45 seconds, 45:00 means 45 minutes.' };

  const vis = pick(str(f, 'visibility'), VIS, 'private');
  const media = await saveImage(u.id, f.get('photo'), '/log');
  const id = await tx(async (t) => {
    const [a] = await t(
      `insert into activities(user_id,title,swam_on,start_time,setting,pool_m,stroke,kind,distance_m,duration_cs,notes,visibility,media_id)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`,
      [u.id, title, date, str(f, 'start', 5), setting, pool, stroke, pick(str(f, 'kind'), ['Training', 'Competition', 'Time trial'] as const, 'Training'), distance, duration, str(f, 'notes'), vis, media]);
    for (const [i, s] of sets.entries()) await t('insert into sets(activity_id,position,reps,distance_m,stroke,time_cs,rest_s,strokes_per_length) values($1,$2,$3,$4,$5,$6,$7,$8)', [a.id, i, ...s]);
    for (const [i, s] of splits.entries()) await t('insert into splits(activity_id,position,distance_m,time_cs,strokes) values($1,$2,$3,$4,$5)', [a.id, i, ...s]);
    if (f.get('share') === 'on' && vis !== 'private')
      await t('insert into posts(user_id,body,activity_id,media_id,visibility) values($1,$2,$3,$4,$5)', [u.id, str(f, 'caption'), a.id, media, vis]);
    return a.id as number;
  });
  revalidatePath('/', 'layout');
  redirect(`/activity/${id}`);
}

export async function deleteActivity(f: FormData) {
  const u = await requireUser();
  await q('delete from activities where id=$1 and user_id=$2', [int(f, 'id'), u.id]);
  await dropOrphans(u.id);
  revalidatePath('/', 'layout');
  redirect('/activities');
}

/** A whole competition or time-trial swim at a standard distance can be saved as a personal best, after the swimmer confirms. */
export async function confirmPb(f: FormData) {
  const u = await requireUser(), id = int(f, 'id');
  const a = await one('select * from activities where id=$1 and user_id=$2', [id, u.id]);
  if (!a || a.kind === 'Training' || a.stroke === 'Open water' || !isPbDistance(a.distance_m)) redirect('/bests');
  if (!(await one('select 1 from pbs where activity_id=$1', [id])))
    await q(`insert into pbs(user_id,stroke,distance_m,course_m,time_cs,achieved_on,source,activity_id) values($1,$2,$3,$4,$5,$6,'From a logged swim',$7)`,
      [u.id, a.stroke, a.distance_m, a.pool_m, a.duration_cs, a.swam_on, id]);
  revalidatePath('/', 'layout');
  redirect('/bests');
}
export async function addPb(f: FormData) {
  const u = await requireUser();
  const d = int(f, 'distance'), t = parseTime(str(f, 'time', 12)), date = str(f, 'date', 10), course = Number(f.get('course'));
  if (d < 25 || d > 25000 || !t || d / (t / 100) > 2.6) fail('/bests', 'Check the distance and time (for example 1:04.82).');
  if (!validDate(date) || date > today()) fail('/bests', 'Choose a date that is not in the future.');
  if (course !== 25 && course !== 50) fail('/bests', 'Choose a pool length.');
  await q(`insert into pbs(user_id,stroke,distance_m,course_m,time_cs,achieved_on,source) values($1,$2,$3,$4,$5,$6,'Entered by swimmer')`,
    [u.id, pick(str(f, 'stroke'), STROKES, 'Freestyle'), d, course, t, date]);
  revalidatePath('/', 'layout');
  redirect('/bests?ok=Time+saved.');
}
export async function deletePb(f: FormData) {
  const u = await requireUser();
  await q('delete from pbs where id=$1 and user_id=$2', [int(f, 'id'), u.id]);
  revalidatePath('/', 'layout');
}
export async function sharePb(f: FormData) {
  const u = await requireUser();
  const b = await one('select id from pbs where id=$1 and user_id=$2', [int(f, 'id'), u.id]);
  if (!b) redirect('/bests');
  await q('insert into posts(user_id,body,pb_id,visibility) values($1,$2,$3,$4)', [u.id, str(f, 'body', 500), b.id, pick(str(f, 'visibility'), VIS, 'followers')]);
  revalidatePath('/', 'layout');
  redirect('/home');
}

export async function importCsv(f: FormData) {
  const u = await requireUser();
  const file = f.get('csv');
  if (!file || typeof file === 'string' || !file.size || file.size > 500_000) fail('/log', 'Choose a CSV file under 500 KB.');
  const lines = (await file.text()).split(/\r?\n/).filter((l) => l.trim()).slice(0, 1001);
  if (!/^date,title,distance_m,duration,pool_m,stroke/i.test(lines[0] ?? '')) fail('/log', 'The first line must be: date,title,distance_m,duration,pool_m,stroke');
  const good: unknown[][] = [], bad: number[] = [];
  for (const [i, line] of lines.slice(1).entries()) {
    const [date, title, dist, dur, pool, stroke] = line.split(',').map((x) => x.trim());
    const d = Number(dist), t = parseTime(dur ?? ''), p = Number(pool);
    const s = STROKES.find((x) => x.toLowerCase() === (stroke ?? '').toLowerCase());
    if (validDate(date) && date <= today() && title && Number.isInteger(d) && d > 0 && d <= 100000 && t && d / (t / 100) <= 2.6 && (p === 0 || (p >= 10 && p <= 100)) && s)
      good.push([u.id, title.slice(0, 80), date, p ? 'pool' : 'open', p, s, d, t]);
    else bad.push(i + 2);
  }
  if (bad.length) fail('/log', `Nothing was imported. Check line(s) ${bad.slice(0, 8).join(', ')}.`);
  await tx(async (t) => {
    for (const g of good) await t(`insert into activities(user_id,title,swam_on,setting,pool_m,stroke,distance_m,duration_cs,visibility,source) values($1,$2,$3,$4,$5,$6,$7,$8,'private','import')`, g);
  });
  revalidatePath('/', 'layout');
  redirect(`/activities?ok=${good.length}+swim(s)+imported+as+private.`);
}

export async function setActivityVisibility(f: FormData) {
  const u = await requireUser(), id = int(f, 'id'), vis = pick(str(f, 'visibility'), VIS, 'private');
  await q('update activities set visibility=$1 where id=$2 and user_id=$3', [vis, id, u.id]);
  await q('update posts set visibility=$1 where activity_id=$2 and user_id=$3', [vis, id, u.id]);
  revalidatePath('/', 'layout');
}
