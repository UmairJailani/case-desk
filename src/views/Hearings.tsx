import { useMemo, useState } from 'react';
import { formatDate, isHearingOverdue, today } from '../rules';
import { Badge, Empty, go, type AppData } from '../ui';

type Tab = 'upcoming' | 'overdue' | 'past';

export default function Hearings({ data, query }: { data: AppData; query: URLSearchParams }) {
  const [tab, setTab] = useState<Tab>(query.get('filter') === 'overdue' ? 'overdue' : 'upcoming');
  const now = today();

  const lists = useMemo(() => {
    const upcoming = data.hearings.filter((h) => h.status === 'Scheduled' && h.date >= now).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const overdue = data.hearings.filter((h) => isHearingOverdue(h, now)).sort((a, b) => a.date.localeCompare(b.date));
    const past = data.hearings.filter((h) => h.status !== 'Scheduled').sort((a, b) => b.date.localeCompare(a.date));
    return { upcoming, overdue, past };
  }, [data.hearings, now]);

  const rows = lists[tab];
  // group by date for a diary-style view
  const groups: [string, typeof rows][] = [];
  rows.forEach((h) => {
    const last = groups[groups.length - 1];
    if (last && last[0] === h.date) last[1].push(h);
    else groups.push([h.date, [h]]);
  });

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Hearings</h1>
          <p className="muted">Cause list by date</p>
        </div>
        <button className="btn" onClick={() => window.print()}>Print list</button>
      </header>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'upcoming'} onClick={() => setTab('upcoming')}>Upcoming <span className="count">{lists.upcoming.length}</span></button>
        <button role="tab" aria-selected={tab === 'overdue'} onClick={() => setTab('overdue')} className={lists.overdue.length ? 'has-alert' : ''}>Outcome missing <span className="count">{lists.overdue.length}</span></button>
        <button role="tab" aria-selected={tab === 'past'} onClick={() => setTab('past')}>Past <span className="count">{lists.past.length}</span></button>
      </div>

      {groups.length === 0 ? <Empty>{tab === 'overdue' ? 'Every past hearing has an outcome recorded.' : 'No hearings here.'}</Empty> : (
        <div className="day-groups print-area">
          <h2 className="print-only">Hearings: {tab === 'upcoming' ? 'upcoming' : tab === 'overdue' ? 'outcome missing' : 'past'} (printed {formatDate(now)})</h2>
          {groups.slice(0, 60).map(([date, hs]) => (
            <section className="card day" key={date}>
              <h2>{date === now ? 'Today · ' : ''}{new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
              <table className="table compact">
                <tbody>
                  {hs.map((h) => {
                    const c = data.caseById.get(h.caseId);
                    return (
                      <tr key={h.id} onClick={() => go(`/cases/${h.caseId}`)}>
                        <td className="nowrap">{h.time}</td>
                        <td className="mono nowrap">{c?.caseNo}</td>
                        <td>{c?.complainant}<span className="sub">vs {c?.agency}</span></td>
                        <td className="hide-sm">{c?.officer}</td>
                        <td className="hide-sm">{h.outcome || h.purpose}</td>
                        <td><Badge status={h.status} overdue={isHearingOverdue(h, now)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
