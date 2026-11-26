import type { CaseFile, Hearing } from './db';

/** Today's date as YYYY-MM-DD in local time. */
export function today(): string {
  return toISO(new Date());
}

export function toISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function daysBetween(fromISO: string, toISODate: string): number {
  const a = new Date(fromISO + 'T00:00:00').getTime();
  const b = new Date(toISODate + 'T00:00:00').getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isActive(c: CaseFile): boolean {
  return c.status === 'Open' || c.status === 'Hearing';
}

/**
 * A hearing is overdue when its date has passed but nobody recorded what happened
 * (it is still "Scheduled"). The clerk needs to enter the outcome or reschedule.
 */
export function isHearingOverdue(h: Hearing, now = today()): boolean {
  return h.status === 'Scheduled' && h.date < now;
}

/**
 * A case is overdue when it is still active and older than the target
 * number of days (set in Settings, 60 by default).
 */
export function isCaseOverdue(c: CaseFile, targetDays: number, now = today()): boolean {
  return isActive(c) && daysBetween(c.received, now) > targetDays;
}

export function caseAge(c: CaseFile, now = today()): number {
  return daysBetween(c.received, c.closed || now);
}
