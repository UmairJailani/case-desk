import { useMemo, useState } from 'react';
import { CASE_STATUSES, db, nextCaseNo, type CaseFile } from '../db';
import { caseAge, formatDate, isActive, isCaseOverdue, today } from '../rules';
import { Badge, Empty, Field, Modal, go, type AppData } from '../ui';

export const EMPTY_CASE: CaseFile = {
  caseNo: '', complainant: '', contact: '', address: '', agency: '', subject: '',
  received: today(), officer: '', status: 'Open', closed: '', notes: '',
};

export function CaseForm({ initial, data, onDone }: { initial: CaseFile; data: AppData; onDone: (id?: number) => void }) {
  const [c, setC] = useState<CaseFile>(initial);
  const [error, setError] = useState('');
  const set = (k: keyof CaseFile) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setC({ ...c, [k]: e.target.value });
  const agencies = useMemo(() => [...new Set(data.cases.map((x) => x.agency).filter(Boolean))].sort(), [data.cases]);
  const officers = useMemo(() => [...new Set(data.cases.map((x) => x.officer).filter(Boolean))].sort(), [data.cases]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!c.complainant.trim() || !c.agency.trim() || !c.subject.trim()) {
      setError('Complainant, agency and subject are required.');
      return;
    }
    const caseNo = c.caseNo.trim() || (await nextCaseNo());
    const dup = data.cases.find((x) => x.caseNo === caseNo && x.id !== c.id);
    if (dup) { setError(`Case number ${caseNo} is already used.`); return; }
    let closed = c.closed;
    if (c.status === 'Closed' && !closed) closed = today();
    if (c.status !== 'Closed') closed = '';
    const record = { ...c, caseNo, closed };
    const id = c.id ? (await db.cases.put(record), c.id) : await db.cases.add(record);
    onDone(id);
  }

  return (
    <form className="form" onSubmit={save}>
      <Field label="Case number"><input value={c.caseNo} onChange={set('caseNo')} placeholder="Leave blank to number automatically" /></Field>
      <Field label="Date received"><input type="date" value={c.received} onChange={set('received')} required /></Field>
      <Field label="Complainant *"><input value={c.complainant} onChange={set('complainant')} autoFocus /></Field>
      <Field label="Contact number"><input value={c.contact} onChange={set('contact')} inputMode="tel" /></Field>
      <Field label="Postal address" full><input value={c.address} onChange={set('address')} /></Field>
      <Field label="Agency complained against *">
        <input value={c.agency} onChange={set('agency')} list="agencies" />
        <datalist id="agencies">{agencies.map((a) => <option key={a} value={a} />)}</datalist>
      </Field>
      <Field label="Assigned officer">
        <input value={c.officer} onChange={set('officer')} list="officers" />
        <datalist id="officers">{officers.map((a) => <option key={a} value={a} />)}</datalist>
      </Field>
      <Field label="Subject *" full><input value={c.subject} onChange={set('subject')} /></Field>
      <Field label="Status">
        <select value={c.status} onChange={set('status')}>{CASE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
      </Field>
      {c.status === 'Closed' && <Field label="Date closed"><input type="date" value={c.closed || today()} onChange={set('closed')} /></Field>}
      <Field label="Notes" full><textarea rows={3} value={c.notes} onChange={set('notes')} /></Field>
      {error && <p className="error full">{error}</p>}
      <div className="form-actions full">
        <button type="button" className="btn" onClick={() => onDone()}>Cancel</button>
        <button type="submit" className="btn primary">Save case</button>
      </div>
    </form>
  );
}

type Filter = 'all' | 'active' | 'overdue' | (typeof CASE_STATUSES)[number];

export default function Cases({ data, query }: { data: AppData; query: URLSearchParams }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>((query.get('filter') as Filter) || 'all');
  const [agency, setAgency] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'age'>('newest');
  const showNew = query.get('new') === '1';
  const { settings } = data;

  const agencies = useMemo(() => [...new Set(data.cases.map((c) => c.agency))].sort(), [data.cases]);
  const nextHearing = useMemo(() => {
    const m = new Map<number, string>();
    const now = today();
    data.hearings.filter((h) => h.status === 'Scheduled' && h.date >= now).forEach((h) => {
      const cur = m.get(h.caseId);
      if (!cur || h.date < cur) m.set(h.caseId, h.date);
    });
    return m;
  }, [data.hearings]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let r = data.cases.filter((c) => {
      if (filter === 'active' && !isActive(c)) return false;
      if (filter === 'overdue' && !isCaseOverdue(c, settings.targetDays)) return false;
      if ((CASE_STATUSES as readonly string[]).includes(filter) && c.status !== filter) return false;
      if (agency && c.agency !== agency) return false;
      if (!q) return true;
      return [c.caseNo, c.complainant, c.agency, c.subject, c.officer, c.contact].some((v) => v.toLowerCase().includes(q));
    });
    r = [...r].sort((a, b) =>
      sort === 'newest' ? b.received.localeCompare(a.received)
        : sort === 'oldest' ? a.received.localeCompare(b.received)
          : caseAge(b) - caseAge(a));
    return r;
  }, [data.cases, search, filter, agency, sort, settings.targetDays]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Cases</h1>
          <p className="muted">{rows.length} of {data.cases.length} cases</p>
        </div>
        <button className="btn primary" onClick={() => go('/cases?new=1')}>+ New case</button>
      </header>

      <div className="toolbar">
        <input className="search" type="search" placeholder="Search number, name, agency, subject…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Status filter">
          <option value="all">All statuses</option>
          <option value="active">Active (open + hearing)</option>
          <option value="overdue">Overdue</option>
          {CASE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={agency} onChange={(e) => setAgency(e.target.value)} aria-label="Agency filter">
          <option value="">All agencies</option>
          {agencies.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="age">Longest pending</option>
        </select>
      </div>

      {rows.length === 0 ? <Empty>No cases match. Try clearing the search or filters.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Case no.</th><th>Complainant</th><th className="hide-sm">Agency</th><th className="hide-sm">Subject</th><th className="hide-sm">Received</th><th className="hide-sm">Next hearing</th><th>Age</th><th>Status</th></tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const overdue = isCaseOverdue(c, settings.targetDays);
                const nh = c.id ? nextHearing.get(c.id) : undefined;
                return (
                  <tr key={c.id} onClick={() => go(`/cases/${c.id}`)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && go(`/cases/${c.id}`)}>
                    <td className="mono nowrap">{c.caseNo}</td>
                    <td>{c.complainant}<span className="sub show-sm">{c.agency}</span></td>
                    <td className="hide-sm">{c.agency}</td>
                    <td className="hide-sm clip">{c.subject}</td>
                    <td className="hide-sm nowrap">{formatDate(c.received)}</td>
                    <td className="hide-sm nowrap">{nh ? formatDate(nh) : <span className="muted">—</span>}</td>
                    <td className={overdue ? 'danger' : ''}>{caseAge(c)}d</td>
                    <td><Badge status={c.status} overdue={overdue} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showNew && (
        <Modal title="New case" onClose={() => go('/cases')} wide>
          <CaseForm initial={{ ...EMPTY_CASE, received: today() }} data={data} onDone={(id) => go(id ? `/cases/${id}` : '/cases')} />
        </Modal>
      )}
    </div>
  );
}
