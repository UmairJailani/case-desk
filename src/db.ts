import Dexie, { type EntityTable } from 'dexie';

export const CASE_STATUSES = ['Open', 'Hearing', 'Decided', 'Closed'] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const HEARING_STATUSES = ['Scheduled', 'Held', 'Adjourned', 'Cancelled'] as const;
export type HearingStatus = (typeof HEARING_STATUSES)[number];

export interface CaseFile {
  id?: number;
  caseNo: string;
  complainant: string;
  contact: string;
  address: string;
  agency: string;
  subject: string;
  received: string; // YYYY-MM-DD
  officer: string;
  status: CaseStatus;
  closed: string; // YYYY-MM-DD or ''
  notes: string;
}

export interface Hearing {
  id?: number;
  caseId: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  purpose: string;
  status: HearingStatus;
  outcome: string;
}

export interface Settings {
  officeName: string;
  officeAddress: string;
  signatory: string;
  designation: string;
  targetDays: number;
}

export const DEFAULT_SETTINGS: Settings = {
  officeName: 'Complaints & Hearings Section',
  officeAddress: 'Block A, Federal Secretariat, Islamabad',
  signatory: 'Section Officer',
  designation: 'Complaints & Hearings Section',
  targetDays: 60,
};

export interface Meta {
  key: string;
  value: unknown;
}

export const db = new Dexie('case-desk') as Dexie & {
  cases: EntityTable<CaseFile, 'id'>;
  hearings: EntityTable<Hearing, 'id'>;
  meta: EntityTable<Meta, 'key'>;
};

db.version(1).stores({
  cases: '++id, caseNo, status, agency, officer, received, closed',
  hearings: '++id, caseId, date, status',
  meta: 'key',
});

export async function getSettings(): Promise<Settings> {
  const row = await db.meta.get('settings');
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
}

export async function saveSettings(s: Settings): Promise<void> {
  await db.meta.put({ key: 'settings', value: s });
}

export async function deleteCase(id: number): Promise<void> {
  await db.transaction('rw', db.cases, db.hearings, async () => {
    await db.hearings.where('caseId').equals(id).delete();
    await db.cases.delete(id);
  });
}

export async function nextCaseNo(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CD-${year}-`;
  const all = await db.cases.where('caseNo').startsWith(prefix).toArray();
  const max = all.reduce((m, c) => Math.max(m, parseInt(c.caseNo.slice(prefix.length), 10) || 0), 0);
  return prefix + String(max + 1).padStart(4, '0');
}
