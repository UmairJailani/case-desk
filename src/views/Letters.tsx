import { useMemo, useState } from 'react';
import { formatDate, today } from '../rules';
import { TEMPLATES, renderLetter } from '../templates';
import { Empty, Field, type AppData } from '../ui';

export default function Letters({ data, query }: { data: AppData; query: URLSearchParams }) {
  const sortedCases = useMemo(() => [...data.cases].sort((a, b) => b.received.localeCompare(a.received)), [data.cases]);
  const [caseId, setCaseId] = useState<number | undefined>(() => {
    const fromUrl = Number(query.get('case'));
    if (fromUrl) return fromUrl;
    // default to the case with the next scheduled hearing, so the notice is complete
    const now = today();
    const next = data.hearings.filter((h) => h.status === 'Scheduled' && h.date >= now).sort((a, b) => a.date.localeCompare(b.date))[0];
    return next?.caseId ?? sortedCases[0]?.id;
  });
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const c = caseId ? data.caseById.get(caseId) : undefined;
  const template = TEMPLATES.find((t) => t.id === templateId)!;
  const caseHearings = useMemo(
    () => data.hearings.filter((h) => h.caseId === caseId).sort((a, b) => b.date.localeCompare(a.date)),
    [data.hearings, caseId],
  );
  const defaultHearing = caseHearings.find((h) => h.status === 'Scheduled' && h.date >= today()) ?? caseHearings[0];
  const [hearingId, setHearingId] = useState<number | undefined>(undefined);
  const hearing = caseHearings.find((h) => h.id === hearingId) ?? defaultHearing;

  if (!data.cases.length) return <div className="page"><Empty>Add a case first, then come back to write letters.</Empty></div>;
  const letter = c ? renderLetter(template, c, data.settings, template.needsHearing ? hearing : undefined) : null;

  return (
    <div className="page">
      <header className="page-head no-print">
        <div>
          <h1>Letters</h1>
          <p className="muted">Pick a case and a template. The letter fills itself in; print it or save it as PDF.</p>
        </div>
        <button className="btn primary" onClick={() => window.print()} disabled={!letter}>Print / Save PDF</button>
      </header>

      <div className="letter-layout">
        <aside className="card no-print letter-controls">
          <Field label="Case">
            <select value={caseId ?? ''} onChange={(e) => { setCaseId(Number(e.target.value)); setHearingId(undefined); }}>
              {sortedCases.map((x) => <option key={x.id} value={x.id}>{x.caseNo} · {x.complainant}</option>)}
            </select>
          </Field>
          <Field label="Template">
            <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          {template.needsHearing && (
            <Field label="Hearing">
              {caseHearings.length ? (
                <select value={hearing?.id ?? ''} onChange={(e) => setHearingId(Number(e.target.value))}>
                  {caseHearings.map((h) => <option key={h.id} value={h.id}>{formatDate(h.date)} {h.time} · {h.status}</option>)}
                </select>
              ) : <p className="warn">This case has no hearing yet. Fix one on the case page first; the letter shows blanks until then.</p>}
            </Field>
          )}
          <p className="muted small">Office name, address and signatory come from <a href="#/data">Settings</a>.</p>
        </aside>

        {letter && (
          <article className="letter print-area">
            <header className="letter-head">
              <strong>{letter.office}</strong>
              <span>{letter.officeAddress}</span>
            </header>
            <div className="letter-ref"><span>{letter.ref}</span><span>Dated: {letter.date}</span></div>
            <div className="letter-to">To,{letter.toLines.map((l) => <div key={l}>{l}</div>)}</div>
            <p className="letter-subject"><strong>Subject:</strong> <u>{letter.subject}</u></p>
            {letter.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            <div className="letter-sign">
              <div className="sign-line" />
              <strong>({letter.signatory})</strong>
              <span>{letter.designation}</span>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
