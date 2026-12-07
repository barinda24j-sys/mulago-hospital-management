# Mulago Hospital Management Platform

A Mulago-oriented hospital information management prototype with patient flow, clinical, diagnostics, pharmacy, inpatient, maternal, HIV/TB, referral and operational workflows. It now includes an authenticated Node.js API, SQLite persistence, role-based collection access, server-side sessions and audit events for development and evaluation.

## Run the application

Requirements: Node.js 22.13+ (uses the built-in `node:sqlite` module).

```bash
npm install
npm run user:create -- admin 'replace-this-with-a-long-password' administrator 'System Administrator'
SESSION_SECRET="$(node -e \"console.log(require('node:crypto').randomBytes(48).toString('hex'))\")" npm start
```

Open <http://localhost:4173>. The default SQLite database is `data/mulago-hms.sqlite`; set `DATABASE_PATH` to change it. Create individual accounts with least-privilege roles: `administrator`, `clinician`, `nurse`, `laboratory`, `pharmacist`, `records`, `manager`, or `programme-officer`.

For production, set `NODE_ENV=production`, use a long random `SESSION_SECRET`, serve only behind HTTPS, configure secure backups and disk protections, and apply an institution-approved deployment configuration. Production cookies require HTTPS.

## Functional modules

- Patient registry and unique MRN, triage and OPD/emergency queue
- Clinical encounters, notes, vitals and lab-order capture
- Lab worklists and result entry
- Pharmacy catalogue, stock updates and dispensing
- Ward capacity and inpatient discharge
- Appointments/check-in, maternal/newborn, HIV/TB and referrals
- Staff directory, dashboards, CSV reporting and audit events
- Server-side persistent collection storage, login and role checks

## Safety, privacy and limitations

This is a development prototype and not approved for real clinical use. Use fictional data only. It is not affiliated with, certified by, or interoperable with eAFYA. Browser sessions and SQLite are not a substitute for a reviewed hospital deployment. Before any real patient data is processed, Mulago and the Ministry of Health must validate workflows, privacy obligations, clinical safety, user permissions, infrastructure, backups, disaster recovery, security testing, and approved national integrations. The current API stores each workflow collection as a JSON document and is intended for demonstration/small-scale evaluation—not concurrent production clinical operations. It does not provide production-grade clinical terminology, prescribing safety, billing, imaging/LIS integration, offline synchronization, or regulatory certification.
