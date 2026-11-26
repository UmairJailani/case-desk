import { db, type CaseFile, type Hearing } from './db';
import { addDays, today } from './rules';

// All names, numbers and addresses below are invented for the demo.
const FIRST = ['Ahmed', 'Ayesha', 'Bilal', 'Fatima', 'Hamza', 'Hina', 'Imran', 'Khadija', 'Usman', 'Maryam', 'Naveed', 'Rabia', 'Saad', 'Sana', 'Tariq', 'Zainab', 'Waqas', 'Nadia', 'Farhan', 'Amna'];
const LAST = ['Khan', 'Malik', 'Qureshi', 'Siddiqui', 'Butt', 'Chaudhry', 'Hussain', 'Raza', 'Sheikh', 'Abbasi', 'Mirza', 'Javed'];
const CITIES = ['G-9/2, Islamabad', 'Satellite Town, Rawalpindi', 'I-10/1, Islamabad', 'Saddar, Rawalpindi', 'F-11/3, Islamabad', 'Bahria Town, Rawalpindi', 'Chaklala, Rawalpindi', 'G-13/4, Islamabad'];
const AGENCIES = [
  { name: 'Electricity Distribution Co.', subjects: ['Excess billing for three months', 'Meter not replaced after complaint', 'Delay in new connection', 'Detection bill without inspection'] },
  { name: 'Gas Utility Co.', subjects: ['Gas connection pending for a year', 'Wrong meter reading', 'Disconnection without notice'] },
  { name: 'Passport & Immigration Office', subjects: ['Passport not issued after fee paid', 'Delay in renewal', 'Name spelling not corrected'] },
  { name: 'National Pension Office', subjects: ['Pension not paid for four months', 'Family pension not started', 'Commutation amount withheld'] },
  { name: 'Postal Services', subjects: ['Money order not delivered', 'Registered parcel lost'] },
  { name: 'Federal Education Board', subjects: ['Result card not issued', 'Degree verification pending', 'Wrong date of birth on certificate'] },
  { name: 'Railways Department', subjects: ['Refund of cancelled ticket not paid', 'Pension dues of retired employee'] },
  { name: 'State Life Insurance', subjects: ['Claim not settled after maturity', 'Death claim pending'] },
];
const OFFICERS = ['Advisor (A)', 'Advisor (B)', 'Consultant (C)', 'Director (D)'];
const OUTCOMES = ['Agency to submit report in 15 days', 'Complainant satisfied; matter resolved', 'Agency directed to refund the amount', 'Adjourned on request of agency', 'Record called from agency'];

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export async function loadDemoData(): Promise<number> {
  const r = rng(20261126);
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  const now = today();
  const cases: CaseFile[] = [];
  const total = 64;
  for (let i = 0; i < total; i++) {
    const ageDays = Math.floor(((total - i) / total) * 230 + r() * 10);
    const received = addDays(now, -ageDays);
    const agency = pick(AGENCIES);
    let status: CaseFile['status'] = 'Open';
    let closed = '';
    const roll = r();
    const closeChance = ageDays > 75 ? 0.92 : ageDays > 40 ? 0.6 : 0;
    if (roll < closeChance) {
      status = 'Closed';
      closed = addDays(received, 18 + Math.floor(r() * Math.min(ageDays - 18, 50)));
      if (closed > now) closed = now;
    } else if (ageDays > 30 && roll < closeChance + 0.12) status = 'Decided';
    else if (ageDays > 7 && roll < 0.9) status = 'Hearing';
    const first = pick(FIRST);
    cases.push({
      caseNo: `CD-${received.slice(0, 4)}-${String(i + 1).padStart(4, '0')}`,
      complainant: `${first} ${pick(LAST)}`,
      contact: `03${Math.floor(r() * 5)}${Math.floor(r() * 10)}-${String(Math.floor(r() * 10_000_000)).padStart(7, '0')}`,
      address: `House ${1 + Math.floor(r() * 400)}, Street ${1 + Math.floor(r() * 60)}, ${pick(CITIES)}`,
      agency: agency.name,
      subject: pick(agency.subjects),
      received,
      officer: pick(OFFICERS),
      status,
      closed,
      notes: '',
    });
  }
  await db.transaction('rw', db.cases, db.hearings, async () => {
    await db.hearings.clear();
    await db.cases.clear();
    const ids = (await db.cases.bulkAdd(cases, { allKeys: true })) as number[];
    const hearings: Hearing[] = [];
    cases.forEach((c, idx) => {
      const id = ids[idx];
      if (c.status === 'Open' && r() < 0.5) {
        // first hearing coming up
        hearings.push({ caseId: id, date: addDays(now, Math.floor(r() * 21)), time: pick(['10:00', '11:00', '12:00', '14:00']), purpose: 'First hearing', status: 'Scheduled', outcome: '' });
        return;
      }
      if (c.status === 'Open') return;
      const n = 1 + Math.floor(r() * 3);
      let d = addDays(c.received, 10 + Math.floor(r() * 10));
      for (let k = 0; k < n; k++) {
        const last = k === n - 1;
        const past = d < now;
        let status: Hearing['status'] = past ? 'Held' : 'Scheduled';
        if (past && !last && r() < 0.3) status = 'Adjourned';
        // a few past hearings left without an outcome, so "overdue" shows up in the demo
        if (past && last && c.status === 'Hearing' && d > addDays(now, -20) && r() < 0.5) status = 'Scheduled';
        hearings.push({
          caseId: id,
          date: d,
          time: pick(['10:00', '10:30', '11:00', '12:00', '14:00']),
          purpose: k === 0 ? 'First hearing' : 'Further hearing',
          status,
          outcome: status === 'Held' ? pick(OUTCOMES) : status === 'Adjourned' ? 'Adjourned on request of agency' : '',
        });
        d = addDays(d, 14 + Math.floor(r() * 14));
        if (c.closed && d > c.closed) break;
      }
      if (c.status === 'Hearing' && r() < 0.6) {
        hearings.push({ caseId: id, date: addDays(now, 1 + Math.floor(r() * 14)), time: pick(['10:00', '11:00', '14:00']), purpose: 'Further hearing', status: 'Scheduled', outcome: '' });
      }
    });
    await db.hearings.bulkAdd(hearings);
  });
  return total;
}
