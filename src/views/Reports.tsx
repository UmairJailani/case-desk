import { useMemo, useState } from 'react';
import { caseAge, formatDate, today } from '../rules';
import { CASE_COLUMNS, download, toCSV } from '../io';
import { type AppData } from '../ui';

function monthEnd(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m, 0);
  return `${ym}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function Reports({ data }: { data: AppData }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const start = month + '-01';
  const end = monthEnd(month);
  const label = new Date(start + 'T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const r = useMemo(() => {
    const received = data.cases.filter((c) => c.received >= start && c.received <= end);
    const closed = data.cases.filter((c) => c.closed && c.closed >= start && c.closed <= end);
    const pendingStart = data.cases.filter((c) => c.received < start && (!c.closed || c.closed >= start));
    const pendingEnd = data.cases.filter((c) => c.received <= end && (!c.closed || c.closed > end));
    const held = data.hearings.filter((h) => h.date >= start && h.date <= end && h.status === 'Held');
    const adjourned = data.hearings.filter((h) => h.date >= start && h.date <= end && h.status === 'Adjourned');
    const avgClose = closed.length ? Math.round(closed.reduce((s, c) => s + caseAge(c), 0) / closed.length) : 0;
    const officers = [...new Set(data.cases.map((c) => c.officer).filter(Boolean))].sort();
    const byOfficer = officers.map((o) => ({
      officer: o,
      received: received.filter((c) => c.officer === o).length,
      closed: closed.filter((c) => c.officer === o).length,
      pending: pendingEnd.filter((c) => c.officer === o).length,
      hearings: held.filter((h) => data.caseById.get(h.caseId)?.officer === o).length,
    }));
    const agencies = [...new Set([...received, ...closed].map((c) => c.agency))].sort();
    const byAgency = agencies.map((a) => ({
      agency: a,
      received: received.filter((c) => c.agency === a).length,
      closed: closed.filter((c) => c.agency === a).length,
    })).sort((a, b) => b.received - a.received);
    return { received, closed, pendingStart, pendingEnd, held, adjourned, avgClose, byOfficer, byAgency };
  }, [data, start, end]);

  function exportMonth() {
    const rows = [...new Set([...r.received, ...r.closed])].map((c) => ({ ...c, ageDays: caseAge(c) }));
    download(`case-desk-${month}.csv`, toCSV(rows, [...CASE_COLUMNS, 'ageDays']));
  }

  return (
    <div className="page">
      <header className="page-head no-print">
        <div>
          <h1>Monthly report</h1>
          <p className="muted">Progress summary for officers, ready to print.</p>
        </div>
        <div className="actions">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Month" />
          <button className="btn" onClick={exportMonth}>Export CSV</button>
          <button className="btn primary" onClick={() => window.print()}>Print</button>
        </div>
      </header>

      <article className="report print-area">
        <header className="report-head">
          <strong>{data.settings.officeName}</strong>
          <h2>Monthly progress report: {label}</h2>
          <span className="muted">Generated {formatDate(today())}</span>
        </header>

        <table className="table summary">
          <tbody>
            <tr><th>Pending at start of month</th><td>{r.pendingStart.length}</td></tr>
            <tr><th>Received during month</th><td>{r.received.length}</td></tr>
            <tr><th>Disposed of (closed) during month</th><td>{r.closed.length}</td></tr>
            <tr><th>Pending at end of month</th><td><strong>{r.pendingEnd.length}</strong></td></tr>
            <tr><th>Hearings held</th><td>{r.held.length}</td></tr>
            <tr><th>Hearings adjourned</th><td>{r.adjourned.length}</td></tr>
            <tr><th>Average days to close (cases closed this month)</th><td>{r.avgClose}</td></tr>
          </tbody>
        </table>

        <h3>By officer</h3>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Officer</th><th>Received</th><th>Closed</th><th>Hearings held</th><th>Pending at month end</th></tr></thead>
            <tbody>
              {r.byOfficer.map((o) => <tr key={o.officer}><td>{o.officer}</td><td>{o.received}</td><td>{o.closed}</td><td>{o.hearings}</td><td>{o.pending}</td></tr>)}
            </tbody>
          </table>
        </div>

        <h3>By agency</h3>
        {r.byAgency.length === 0 ? <p className="muted">No cases received or closed this month.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Agency</th><th>Received</th><th>Closed</th></tr></thead>
              <tbody>{r.byAgency.map((a) => <tr key={a.agency}><td>{a.agency}</td><td>{a.received}</td><td>{a.closed}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
