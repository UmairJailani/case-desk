import { addDays, caseAge, formatDate, isActive, isCaseOverdue, isHearingOverdue, today } from '../rules';
import { Badge, Empty, go, type AppData } from '../ui';

export default function Dashboard({ data }: { data: AppData }) {
  const { cases, hearings, settings, caseById } = data;
  const now = today();
  const weekEnd = addDays(now, 7);
  const monthStart = now.slice(0, 8) + '01';

  const active = cases.filter(isActive);
  const overdueCases = active.filter((c) => isCaseOverdue(c, settings.targetDays, now));
  const overdueHearings = hearings.filter((h) => isHearingOverdue(h, now));
  const upcoming = hearings
    .filter((h) => h.status === 'Scheduled' && h.date >= now && h.date <= weekEnd)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const closedThisMonth = cases.filter((c) => c.closed && c.closed >= monthStart);
  const closedAll = cases.filter((c) => c.closed);
  const avgDays = closedAll.length ? Math.round(closedAll.reduce((s, c) => s + caseAge(c), 0) / closedAll.length) : 0;

  const byAgency = new Map<string, number>();
  active.forEach((c) => byAgency.set(c.agency, (byAgency.get(c.agency) ?? 0) + 1));
  const agencyRows = [...byAgency.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxAgency = Math.max(1, ...agencyRows.map((r) => r[1]));

  const stats = [
    { label: 'Active cases', value: active.length, hint: 'Open or at hearing stage', to: '/cases?filter=active' },
    { label: 'Overdue cases', value: overdueCases.length, hint: `Older than ${settings.targetDays} days`, to: '/cases?filter=overdue', alert: overdueCases.length > 0 },
    { label: 'Hearings this week', value: upcoming.length, hint: 'Next 7 days', to: '/hearings' },
    { label: 'Outcome missing', value: overdueHearings.length, hint: 'Past hearings still "Scheduled"', to: '/hearings?filter=overdue', alert: overdueHearings.length > 0 },
    { label: 'Closed this month', value: closedThisMonth.length, hint: formatDate(monthStart) + ' onwards', to: '/reports' },
    { label: 'Average days to close', value: avgDays, hint: `${closedAll.length} closed cases`, to: '/reports' },
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <button className="btn primary" onClick={() => go('/cases?new=1')}>+ New case</button>
      </header>

      <section className="stats">
        {stats.map((s) => (
          <button key={s.label} className={`stat ${s.alert ? 'alert' : ''}`} onClick={() => go(s.to)}>
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
            <span className="stat-hint">{s.hint}</span>
          </button>
        ))}
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>Hearings in the next 7 days</h2>
          {upcoming.length === 0 ? <Empty>No hearings scheduled this week.</Empty> : (
            <ul className="list">
              {upcoming.slice(0, 8).map((h) => {
                const c = caseById.get(h.caseId);
                return (
                  <li key={h.id} onClick={() => go(`/cases/${h.caseId}`)}>
                    <div className="when"><strong>{h.date === now ? 'Today' : formatDate(h.date)}</strong><span>{h.time}</span></div>
                    <div className="what"><strong>{c?.caseNo}</strong> {c?.complainant}<span className="muted">{c?.agency}</span></div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>Needs attention</h2>
          {overdueHearings.length + overdueCases.length === 0 ? <Empty>Nothing overdue. Well done.</Empty> : (
            <ul className="list">
              {overdueHearings.slice(0, 4).map((h) => {
                const c = caseById.get(h.caseId);
                return (
                  <li key={'h' + h.id} onClick={() => go(`/cases/${h.caseId}`)}>
                    <Badge status={h.status} overdue />
                    <div className="what"><strong>{c?.caseNo}</strong> hearing on {formatDate(h.date)} has no outcome</div>
                  </li>
                );
              })}
              {overdueCases.sort((a, b) => a.received.localeCompare(b.received)).slice(0, 5).map((c) => (
                <li key={'c' + c.id} onClick={() => go(`/cases/${c.id}`)}>
                  <Badge status={c.status} overdue />
                  <div className="what"><strong>{c.caseNo}</strong> {caseAge(c)} days old<span className="muted">{c.agency}</span></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Active cases by agency</h2>
        {agencyRows.length === 0 ? <Empty>No active cases.</Empty> : (
          <div className="bars">
            {agencyRows.map(([name, n]) => (
              <div className="bar-row" key={name}>
                <span className="bar-label">{name}</span>
                <span className="bar-track"><span className="bar-fill" style={{ width: `${(n / maxAgency) * 100}%` }} /></span>
                <span className="bar-value">{n}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
