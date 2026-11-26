import { useState } from 'react';
import { HEARING_STATUSES, db, deleteCase, type Hearing } from '../db';
import { caseAge, formatDate, isCaseOverdue, isHearingOverdue, today } from '../rules';
import { Badge, Empty, Field, Modal, go, type AppData } from '../ui';
import { CaseForm } from './Cases';

function HearingForm({ initial, onDone }: { initial: Hearing; onDone: () => void }) {
  const [h, setH] = useState<Hearing>(initial);
  const set = (k: keyof Hearing) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setH({ ...h, [k]: e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    await db.hearings.put(h);
    // a case with a hearing on file moves to the hearing stage
    const c = await db.cases.get(h.caseId);
    if (c && c.status === 'Open') await db.cases.update(h.caseId, { status: 'Hearing' });
    onDone();
  }
  return (
    <form className="form" onSubmit={save}>
      <Field label="Date"><input type="date" value={h.date} onChange={set('date')} required /></Field>
      <Field label="Time"><input type="time" value={h.time} onChange={set('time')} required /></Field>
      <Field label="Purpose" full><input value={h.purpose} onChange={set('purpose')} placeholder="First hearing, further hearing, final hearing…" /></Field>
      <Field label="Status">
        <select value={h.status} onChange={set('status')}>{HEARING_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
      </Field>
      <Field label="Outcome / proceedings" full><textarea rows={3} value={h.outcome} onChange={set('outcome')} placeholder="What happened, and what was directed" /></Field>
      <div className="form-actions full">
        <button type="button" className="btn" onClick={onDone}>Cancel</button>
        <button type="submit" className="btn primary">Save hearing</button>
      </div>
    </form>
  );
}

export default function CaseDetail({ id, data }: { id: number; data: AppData }) {
  const c = data.caseById.get(id);
  const [editing, setEditing] = useState(false);
  const [hearing, setHearing] = useState<Hearing | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!c) return <div className="page"><Empty>Case not found. <a href="#/cases">Back to cases</a></Empty></div>;
  const hearings = data.hearings.filter((h) => h.caseId === id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const overdue = isCaseOverdue(c, data.settings.targetDays);

  return (
    <div className="page">
      <a className="back" href="#/cases">← All cases</a>
      <header className="page-head">
        <div>
          <h1><span className="mono">{c.caseNo}</span> <Badge status={c.status} overdue={overdue} /></h1>
          <p className="muted">{c.subject}</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => go(`/letters?case=${id}`)}>Write letter</button>
          <button className="btn" onClick={() => setEditing(true)}>Edit</button>
          <button className="btn primary" onClick={() => setHearing({ caseId: id, date: today(), time: '10:00', purpose: hearings.length ? 'Further hearing' : 'First hearing', status: 'Scheduled', outcome: '' })}>+ Hearing</button>
        </div>
      </header>

      <div className="grid-2">
        <section className="card">
          <h2>Case details</h2>
          <dl className="details">
            <dt>Complainant</dt><dd>{c.complainant}</dd>
            <dt>Contact</dt><dd>{c.contact || '—'}</dd>
            <dt>Address</dt><dd>{c.address || '—'}</dd>
            <dt>Agency</dt><dd>{c.agency}</dd>
            <dt>Officer</dt><dd>{c.officer || '—'}</dd>
            <dt>Received</dt><dd>{formatDate(c.received)}</dd>
            {c.closed && <><dt>Closed</dt><dd>{formatDate(c.closed)}</dd></>}
            <dt>Age</dt><dd className={overdue ? 'danger' : ''}>{caseAge(c)} days{overdue ? ` (target ${data.settings.targetDays})` : ''}</dd>
            {c.notes && <><dt>Notes</dt><dd className="pre">{c.notes}</dd></>}
          </dl>
          <button className="link danger" onClick={() => setConfirmDelete(true)}>Delete case</button>
        </section>

        <section className="card">
          <h2>Hearings ({hearings.length})</h2>
          {hearings.length === 0 ? <Empty>No hearings yet. Use “+ Hearing” to fix one.</Empty> : (
            <ol className="timeline">
              {hearings.map((h) => {
                const late = isHearingOverdue(h);
                return (
                  <li key={h.id} className={late ? 'late' : ''}>
                    <div className="tl-head">
                      <strong>{formatDate(h.date)}</strong> <span className="muted">{h.time} · {h.purpose}</span>
                      <Badge status={h.status} overdue={late} />
                    </div>
                    {h.outcome ? <p>{h.outcome}</p> : late ? <p className="danger">Date has passed: record the outcome or reschedule.</p> : null}
                    <button className="link" onClick={() => setHearing(h)}>{late ? 'Record outcome' : 'Edit'}</button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {editing && (
        <Modal title={`Edit ${c.caseNo}`} onClose={() => setEditing(false)} wide>
          <CaseForm initial={c} data={data} onDone={() => setEditing(false)} />
        </Modal>
      )}
      {hearing && (
        <Modal title={hearing.id ? 'Edit hearing' : 'Fix a hearing'} onClose={() => setHearing(null)}>
          <HearingForm initial={hearing} onDone={() => setHearing(null)} />
        </Modal>
      )}
      {confirmDelete && (
        <Modal title="Delete this case?" onClose={() => setConfirmDelete(false)}>
          <p>{c.caseNo} and its {hearings.length} hearing(s) will be removed from this browser. This can't be undone unless you have a backup.</p>
          <div className="form-actions">
            <button className="btn" onClick={() => setConfirmDelete(false)}>Keep it</button>
            <button className="btn danger" onClick={async () => { await deleteCase(id); go('/cases'); }}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
