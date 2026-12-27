import { requireUser } from '@/lib/auth';
import { importCsv } from '@/lib/actions/swim';
import { today } from '@/lib/form';
import { SwimForm, Submit } from '@/components/client';
import { Head } from '@/components/ui';

export default async function Log() {
  const me = await requireUser();
  return (
    <div className="single wide">
      <Head title="Log a swim" sub="Record only what you measured. Everything optional can stay empty." />
      <SwimForm date={today()} visibility={me.is_private && me.default_visibility === 'public' ? 'followers' : me.default_visibility} />
      <details className="card"><summary>Import several swims from a CSV file</summary>
        <form action={importCsv} className="stack">
          <p className="muted">First line: <code>date,title,distance_m,duration,pool_m,stroke</code><br />Example: <code>2026-12-01,Easy aerobic,2000,38:20,25,Freestyle</code> (pool_m 0 means open water). Imported swims are private.</p>
          <label>CSV file<input type="file" name="csv" accept=".csv,text/csv" required /></label><Submit>Import</Submit>
        </form>
      </details>
    </div>
  );
}
