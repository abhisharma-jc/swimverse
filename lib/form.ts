import { redirect } from 'next/navigation';

export const str = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? '').trim().slice(0, max);
export const int = (f: FormData, k: string) => { const n = Number(f.get(k)); return Number.isInteger(n) ? n : 0; };
export function fail(path: string, message: string): never {
  redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(message)}`);
}
export const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => ((allowed as readonly string[]).includes(v) ? (v as T) : fallback);
export const VIS = ['public', 'followers', 'private'] as const;
export const today = () => new Date().toISOString().slice(0, 10);
export const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
