# Case Desk

**A case register, hearing diary, letter generator and monthly report for offices that handle public complaints.**

**[Try the live demo →](https://umairjailani.github.io/case-desk/)** (it opens with invented demo cases, so you can click around straight away)

![Case Desk dashboard](docs/dashboard.png)

## Why I built this

For more than seven years I worked in a complaints and hearings section at the Federal Ombudsman of Pakistan. I drafted findings, fixed hearings, sent notices and kept the case records. A lot of the day went on things a small tool could do:

- **Hearing dates were kept in registers and in people's heads**, so a missed or unrecorded hearing was only noticed late.
- **Every notice was retyped** from an old letter, and each copy brought new typing mistakes.
- **Monthly progress reports were counted by hand**: pending at the start, received, disposed of, pending at the end.
- **Nobody could see at a glance** which cases were getting old.

Case Desk is the tool I wanted at that desk. I designed what it does from that experience and built it with AI coding tools.

## What it does

| | |
|---|---|
| **Dashboard**: active and overdue cases, hearings this week, hearings with no recorded outcome, average days to close | **Case register**: search and filter by status, agency or text; sort by age; overdue cases flagged against a target (60 days by default) |
| ![Cases](docs/cases.png) | ![Case detail](docs/case.png) |
| **Hearing diary**: a cause list by date, plus a "Outcome missing" list for past hearings nobody updated. Prints as a clean list. | **Letters**: hearing notices to the complainant and the agency, reminders and closure letters, filled from the case and printed on A4 or saved as PDF |
| ![Hearings](docs/hearings.png) | ![Letter](docs/letter.png) |

**Monthly report**: pending at the start of the month, received, disposed of, pending at the end, hearings held and adjourned, broken down by officer and agency. Print it, or export it to Excel (CSV).

![Monthly report](docs/report.png)

**Also:**
- Import existing cases from Excel/CSV (dates as `DD/MM/YYYY` or `YYYY-MM-DD`; duplicates skipped).
- One-file backup and restore.
- Office name, address and signatory used on every letter.
- Works on a phone, with a bottom navigation bar.
- Dark mode by default, light mode if your system uses it, and white A4 pages when printing.

<img src="docs/mobile.png" alt="Case Desk on a phone" width="300">

## Privacy

Everything stays **in your browser** (IndexedDB). There's no server, no account and no tracking. Nothing you type is sent anywhere. The demo cases are invented. Use the backup button to move data between computers.

## How it's built

- React 19 + TypeScript + Vite
- Dexie (IndexedDB) for local storage, with live queries so every screen updates instantly
- Plain CSS, no UI library; separate print styles produce A4 letters and reports
- Deployed to GitHub Pages by GitHub Actions on every push

```text
src/
  db.ts         data model (cases, hearings, settings)
  rules.ts      dates, case age, and the "overdue" rules
  templates.ts  letter templates and placeholder filling
  io.ts         CSV import/export, backup/restore
  demo.ts       invented demo data
  views/        Dashboard, Cases, CaseDetail, Hearings, Letters, Reports, Settings
```

### Run it locally

```bash
npm install
npm run dev
```

## How I made it

I planned the features from my own experience of case work: what a clerk needs to see first, how official letters are laid out, and how a monthly report is counted. I built it with AI coding assistants (Claude Code) and tested it as a clerk would use it. I'm an operations professional who builds practical tools with AI, not a senior developer, and I'd rather say that plainly.

## Roadmap

- Letter templates in my own official wording, plus Urdu/bilingual letters
- Optional sync between computers, so a whole section can share one register
- Attachments (scanned complaint, agency reply) per case

## Licence

MIT. Made by [Umair Jailani](https://umairjailani.github.io) · [LinkedIn](https://www.linkedin.com/in/umairjailani/)
