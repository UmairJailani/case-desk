import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DEFAULT_SETTINGS, db, type Settings } from './db';
import { loadDemoData } from './demo';
import { isCaseOverdue, isHearingOverdue } from './rules';
import type { AppData } from './ui';
import Dashboard from './views/Dashboard';
import Cases from './views/Cases';
import CaseDetail from './views/CaseDetail';
import Hearings from './views/Hearings';
import Letters from './views/Letters';
import Reports from './views/Reports';
import DataPage from './views/DataPage';

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash || '#/');
  useEffect(() => {
    const on = () => { setHash(window.location.hash || '#/'); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

const NAV = [
  { path: '/', label: 'Dashboard', icon: '▦' },
  { path: '/cases', label: 'Cases', icon: '▤' },
  { path: '/hearings', label: 'Hearings', icon: '◷' },
  { path: '/letters', label: 'Letters', icon: '✉' },
  { path: '/reports', label: 'Reports', icon: '▥' },
  { path: '/data', label: 'Settings', icon: '⚙' },
];

export default function App() {
  const hash = useHash();
  const [seeded, setSeeded] = useState(false);

  // First visit: fill the app with demo data so it can be tried straight away.
  useEffect(() => {
    (async () => {
      const init = await db.meta.get('initialized');
      if (!init) {
        if ((await db.cases.count()) === 0) await loadDemoData();
        await db.meta.put({ key: 'initialized', value: new Date().toISOString() });
      }
      setSeeded(true);
    })();
  }, []);

  const cases = useLiveQuery(() => db.cases.toArray(), []);
  const hearings = useLiveQuery(() => db.hearings.toArray(), []);
  const settingsRow = useLiveQuery(() => db.meta.get('settings'), []);
  const settings: Settings = { ...DEFAULT_SETTINGS, ...((settingsRow?.value as Partial<Settings>) ?? {}) };
  const isDemo = useMemo(() => !!cases?.length && cases.every((c) => /^CD-\d{4}-\d{4}$/.test(c.caseNo)) && cases.length >= 60, [cases]);

  const data: AppData | null = useMemo(() => {
    if (!cases || !hearings) return null;
    return { cases, hearings, settings, caseById: new Map(cases.map((c) => [c.id!, c])) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases, hearings, settingsRow]);

  const [path, qs] = hash.slice(1).split('?');
  const query = new URLSearchParams(qs ?? '');
  const caseMatch = path.match(/^\/cases\/(\d+)$/);
  const section = caseMatch ? '/cases' : path === '' ? '/' : path;

  const alerts = data
    ? data.hearings.filter((h) => isHearingOverdue(h)).length + data.cases.filter((c) => isCaseOverdue(c, settings.targetDays)).length
    : 0;

  let view = null;
  if (data && seeded) {
    if (caseMatch) view = <CaseDetail key={path} id={Number(caseMatch[1])} data={data} />;
    else if (section === '/cases') view = <Cases key={hash} data={data} query={query} />;
    else if (section === '/hearings') view = <Hearings key={hash} data={data} query={query} />;
    else if (section === '/letters') view = <Letters key={hash} data={data} query={query} />;
    else if (section === '/reports') view = <Reports data={data} />;
    else if (section === '/data') view = <DataPage data={data} />;
    else view = <Dashboard data={data} />;
  }

  return (
    <div className="shell">
      <nav className="sidebar no-print" aria-label="Main">
        <a className="brand" href="#/">
          <span className="logo" aria-hidden>CD</span>
          <span>Case Desk</span>
        </a>
        {NAV.map((n) => (
          <a key={n.path} href={'#' + n.path} className={section === n.path ? 'active' : ''} aria-current={section === n.path ? 'page' : undefined}>
            <span className="nav-icon" aria-hidden>{n.icon}</span>
            <span className="nav-label">{n.label}</span>
            {n.path === '/' && alerts > 0 && <span className="nav-dot" title={`${alerts} items need attention`}>{alerts}</span>}
          </a>
        ))}
        <a className="gh hide-sm" href="https://github.com/UmairJailani/case-desk" target="_blank" rel="noreferrer">Source on GitHub ↗</a>
      </nav>
      <main className="main">
        {isDemo && (
          <div className="demo-banner no-print">
            Demo data: invented cases so you can try everything. <a href="#/data">Start empty or import your own</a>
          </div>
        )}
        {view ?? <div className="page"><p className="muted">Loading…</p></div>}
      </main>
    </div>
  );
}
