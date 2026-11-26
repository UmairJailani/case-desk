import { useEffect, type ReactNode } from 'react';
import type { CaseFile, CaseStatus, Hearing, HearingStatus, Settings } from './db';

export interface AppData {
  cases: CaseFile[];
  hearings: Hearing[];
  settings: Settings;
  caseById: Map<number, CaseFile>;
}

const STATUS_TONE: Record<CaseStatus | HearingStatus, string> = {
  Open: 'blue', Hearing: 'amber', Decided: 'violet', Closed: 'green',
  Scheduled: 'blue', Held: 'green', Adjourned: 'amber', Cancelled: 'grey',
};

export function Badge({ status, overdue }: { status: CaseStatus | HearingStatus; overdue?: boolean }) {
  return (
    <span className={`badge ${overdue ? 'red' : STATUS_TONE[status]}`}>
      {overdue ? 'Overdue' : status}
    </span>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={`field ${full ? 'full' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function go(path: string) {
  window.location.hash = path;
}
