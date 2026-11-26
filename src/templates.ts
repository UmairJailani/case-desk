import type { CaseFile, Hearing, Settings } from './db';
import { formatDate, today } from './rules';

export interface LetterTemplate {
  id: string;
  name: string;
  to: 'complainant' | 'agency';
  needsHearing: boolean;
  subject: string;
  body: string;
}

// DRAFT wording: to be replaced with Umair's own templates (he knows the official format).
// Placeholders: {{caseNo}} {{complainant}} {{address}} {{agency}} {{subject}} {{received}}
// {{hearingDate}} {{hearingTime}} {{officer}} {{office}} {{officeAddress}} {{signatory}} {{designation}} {{date}}
export const TEMPLATES: LetterTemplate[] = [
  {
    id: 'notice-complainant',
    name: 'Hearing notice to complainant',
    to: 'complainant',
    needsHearing: true,
    subject: 'Notice of hearing: Complaint No. {{caseNo}}',
    body: `Your complaint regarding "{{subject}}" against {{agency}} is fixed for hearing before {{officer}} on {{hearingDate}} at {{hearingTime}} at {{officeAddress}}.

You are requested to attend in person with your CNIC and copies of any documents that support your complaint. If you cannot attend, please inform this office in writing before the date of hearing.

Please note that if you do not attend, the complaint may be decided on the basis of the available record.`,
  },
  {
    id: 'notice-agency',
    name: 'Hearing notice to agency',
    to: 'agency',
    needsHearing: true,
    subject: 'Hearing of Complaint No. {{caseNo}}: {{complainant}}',
    body: `The above complaint, received in this office on {{received}}, concerns "{{subject}}".

The complaint is fixed for hearing before {{officer}} on {{hearingDate}} at {{hearingTime}}. You are requested to depute an officer, not below the rank of Assistant Director, fully conversant with the facts of the case, to attend the hearing along with the complete record and a written reply.`,
  },
  {
    id: 'reminder-agency',
    name: 'Reminder to agency for report',
    to: 'agency',
    needsHearing: false,
    subject: 'Reminder: report awaited in Complaint No. {{caseNo}}',
    body: `Please refer to this office's earlier correspondence on the complaint of {{complainant}} regarding "{{subject}}".

The report requested from your office has not been received so far. You are requested to send the report within seven days of receipt of this letter, so that the complaint can be disposed of without further delay.`,
  },
  {
    id: 'closure-complainant',
    name: 'Closure letter to complainant',
    to: 'complainant',
    needsHearing: false,
    subject: 'Disposal of Complaint No. {{caseNo}}',
    body: `This is to inform you that your complaint regarding "{{subject}}" against {{agency}} has been examined and disposed of.

A copy of the findings is enclosed for your information. If you are not satisfied with the decision, you may file a representation within thirty days of receipt of this letter.`,
  },
];

export interface RenderedLetter {
  ref: string;
  date: string;
  toLines: string[];
  subject: string;
  paragraphs: string[];
  signatory: string;
  designation: string;
  office: string;
  officeAddress: string;
}

export function renderLetter(t: LetterTemplate, c: CaseFile, s: Settings, h?: Hearing): RenderedLetter {
  const vars: Record<string, string> = {
    caseNo: c.caseNo,
    complainant: c.complainant,
    address: c.address,
    agency: c.agency,
    subject: c.subject,
    received: formatDate(c.received),
    hearingDate: h ? formatDate(h.date) : '[hearing date]',
    hearingTime: h ? h.time : '[time]',
    officer: c.officer,
    office: s.officeName,
    officeAddress: s.officeAddress,
    signatory: s.signatory,
    designation: s.designation,
    date: formatDate(today()),
  };
  const fill = (text: string) => text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? `{{${k}}}`);
  return {
    ref: `No. ${c.caseNo}`,
    date: vars.date,
    toLines: t.to === 'complainant' ? [c.complainant, c.address] : ['The Head of Office', c.agency],
    subject: fill(t.subject),
    paragraphs: fill(t.body).split(/\n\s*\n/),
    signatory: s.signatory,
    designation: s.designation,
    office: s.officeName,
    officeAddress: s.officeAddress,
  };
}
