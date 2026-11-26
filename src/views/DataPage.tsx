import { useRef, useState } from 'react';
import { db, saveSettings, type Settings } from '../db';
import { loadDemoData } from '../demo';
import { CASE_COLUMNS, download, exportBackup, importCasesCSV, restoreBackup, toCSV } from '../io';
import { today } from '../rules';
import { Field, Modal, type AppData } from '../ui';

export default function DataPage({ data }: { data: AppData }) {
  const [s, setS] = useState<Settings>(data.settings);
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState<null | 'demo' | 'clear'>(null);
  const csvInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const set = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setS({ ...s, [k]: k === 'targetDays' ? Math.max(1, Number(e.target.value) || 1) : e.target.value });

  async function onCSV(file?: File) {
    if (!file) return;
    const res = await importCasesCSV(await file.text());
    setMsg(`Imported ${res.added} case(s).${res.skipped.length ? ` Skipped ${res.skipped.length}: ${res.skipped.slice(0, 3).join('; ')}${res.skipped.length > 3 ? '…' : ''}` : ''}`);
  }
  async function onBackup(file?: File) {
    if (!file) return;
    try {
      const res = await restoreBackup(await file.text());
      setMsg(`Restored ${res.cases} cases and ${res.hearings} hearings.`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Settings & data</h1>
          <p className="muted">Everything is stored in this browser only. Nothing is sent to a server.</p>
        </div>
      </header>
      {msg && <p className="notice" role="status">{msg}</p>}

      <div className="grid-2">
        <section className="card">
          <h2>Office details (used on letters)</h2>
          <form className="form" onSubmit={async (e) => { e.preventDefault(); await saveSettings(s); setMsg('Settings saved.'); }}>
            <Field label="Office / section name" full><input value={s.officeName} onChange={set('officeName')} /></Field>
            <Field label="Office address" full><input value={s.officeAddress} onChange={set('officeAddress')} /></Field>
            <Field label="Signatory"><input value={s.signatory} onChange={set('signatory')} /></Field>
            <Field label="Designation"><input value={s.designation} onChange={set('designation')} /></Field>
            <Field label="Target days to close a case"><input type="number" min={1} value={s.targetDays} onChange={set('targetDays')} /></Field>
            <div className="form-actions full"><button className="btn primary" type="submit">Save settings</button></div>
          </form>
        </section>

        <section className="card">
          <h2>Import & export</h2>
          <div className="data-actions">
            <div>
              <strong>Export all cases (Excel/CSV)</strong>
              <p className="muted small">Opens in Excel. Use the same columns to import.</p>
              <button className="btn" onClick={() => download(`case-desk-cases-${today()}.csv`, toCSV(data.cases as unknown as Record<string, unknown>[], CASE_COLUMNS))}>Export CSV</button>
            </div>
            <div>
              <strong>Import cases from CSV</strong>
              <p className="muted small">Needs at least caseNo and complainant columns. Dates as YYYY-MM-DD or DD/MM/YYYY. Existing case numbers are skipped.</p>
              <button className="btn" onClick={() => csvInput.current?.click()}>Choose CSV file</button>
              <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={(e) => { onCSV(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <div>
              <strong>Backup</strong>
              <p className="muted small">Save everything (cases, hearings, settings) to one file. Restoring replaces what's here.</p>
              <div className="actions">
                <button className="btn" onClick={async () => download(`case-desk-backup-${today()}.json`, await exportBackup(), 'application/json')}>Download backup</button>
                <button className="btn" onClick={() => backupInput.current?.click()}>Restore backup</button>
              </div>
              <input ref={backupInput} type="file" accept=".json,application/json" hidden onChange={(e) => { onBackup(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <div>
              <strong>Demo data</strong>
              <p className="muted small">{data.cases.length} cases and {data.hearings.length} hearings stored now.</p>
              <div className="actions">
                <button className="btn" onClick={() => setConfirm('demo')}>Reload demo data</button>
                <button className="btn danger" onClick={() => setConfirm('clear')}>Start empty</button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {confirm && (
        <Modal title={confirm === 'demo' ? 'Replace everything with demo data?' : 'Remove all cases and hearings?'} onClose={() => setConfirm(null)}>
          <p>This replaces all {data.cases.length} cases and {data.hearings.length} hearings in this browser. Download a backup first if you need them.</p>
          <div className="form-actions">
            <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="btn danger" onClick={async () => {
              if (confirm === 'demo') { const n = await loadDemoData(); setMsg(`Loaded ${n} demo cases.`); }
              else { await db.transaction('rw', db.cases, db.hearings, async () => { await db.cases.clear(); await db.hearings.clear(); }); setMsg('All cases removed. Start by adding a case or importing a CSV.'); }
              setConfirm(null);
            }}>{confirm === 'demo' ? 'Load demo data' : 'Remove all'}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
