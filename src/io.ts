import { db, CASE_STATUSES, type CaseFile, type CaseStatus } from './db';

export const CASE_COLUMNS: (keyof CaseFile)[] = ['caseNo', 'complainant', 'contact', 'address', 'agency', 'subject', 'received', 'officer', 'status', 'closed', 'notes'];

const BOM = String.fromCharCode(0xfeff);

function esc(v: unknown): string {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(rows: Record<string, unknown>[], columns: string[]): string {
  // BOM so Excel opens UTF-8 (Urdu names) correctly
  return BOM + [columns.join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\r\n');
}

export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  if (text.startsWith(BOM)) text = text.slice(1);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Accepts YYYY-MM-DD, DD/MM/YYYY or DD-MM-YYYY. */
function normDate(v: string): string {
  v = v.trim();
  if (!v) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

export interface ImportResult { added: number; skipped: string[] }

export async function importCasesCSV(text: string): Promise<ImportResult> {
  const rows = parseCSV(text);
  if (rows.length < 2) return { added: 0, skipped: ['The file has no data rows.'] };
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/[^a-z]/g, ''));
  const col = (name: string) => header.indexOf(name.toLowerCase());
  if (col('caseNo') < 0 || col('complainant') < 0) {
    return { added: 0, skipped: ['Missing required columns "caseNo" and "complainant". Export a CSV first to see the expected columns.'] };
  }
  const existing = new Set((await db.cases.toArray()).map((c) => c.caseNo));
  const skipped: string[] = [];
  const toAdd: CaseFile[] = [];
  rows.slice(1).forEach((r, i) => {
    const get = (k: string) => (col(k) >= 0 ? (r[col(k)] ?? '').trim() : '');
    const caseNo = get('caseNo');
    if (!caseNo) { skipped.push(`Row ${i + 2}: no case number`); return; }
    if (existing.has(caseNo)) { skipped.push(`Row ${i + 2}: ${caseNo} already exists`); return; }
    const status = (CASE_STATUSES as readonly string[]).includes(get('status')) ? (get('status') as CaseStatus) : 'Open';
    existing.add(caseNo);
    toAdd.push({
      caseNo, complainant: get('complainant'), contact: get('contact'), address: get('address'), agency: get('agency'),
      subject: get('subject'), received: normDate(get('received')) || new Date().toISOString().slice(0, 10),
      officer: get('officer'), status, closed: normDate(get('closed')), notes: get('notes'),
    });
  });
  await db.cases.bulkAdd(toAdd);
  return { added: toAdd.length, skipped };
}

export function download(name: string, content: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBackup(): Promise<string> {
  const [cases, hearings, meta] = await Promise.all([db.cases.toArray(), db.hearings.toArray(), db.meta.toArray()]);
  return JSON.stringify({ app: 'case-desk', version: 1, exported: new Date().toISOString(), cases, hearings, meta }, null, 2);
}

export async function restoreBackup(text: string): Promise<{ cases: number; hearings: number }> {
  const data = JSON.parse(text);
  if (data?.app !== 'case-desk' || !Array.isArray(data.cases) || !Array.isArray(data.hearings)) {
    throw new Error('This is not a Case Desk backup file.');
  }
  await db.transaction('rw', db.cases, db.hearings, db.meta, async () => {
    await Promise.all([db.cases.clear(), db.hearings.clear(), db.meta.clear()]);
    await db.cases.bulkAdd(data.cases);
    await db.hearings.bulkAdd(data.hearings);
    if (Array.isArray(data.meta)) await db.meta.bulkAdd(data.meta);
  });
  return { cases: data.cases.length, hearings: data.hearings.length };
}
