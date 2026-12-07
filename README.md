# Mulago Hospital Management Platform

A responsive prototype for patient flow and ward operations at Mulago Specialized National Referral Hospital. It draws on common eAFYA-style facility workflows—registration, triage, queues, clinical encounters, diagnostics, pharmacy, referrals, and reporting—while using Mulago-oriented service areas and demo records.

## Included workflows

- Patient registration with a locally generated MRN and patient search
- Triage, acuity, vitals, and service-point queue tracking
- Clinical encounter notes, assessment, plan, and lab-order capture
- Lab worklist and result entry
- Pharmacy catalogue, stock levels, and dispensing workflow
- Inpatient admissions, ward capacity, bed counts, and discharge
- Appointments, maternal/newborn register, HIV/TB programme register, and referrals
- Operational dashboard, CSV report export, and a local activity log
- Responsive layout and browser-local demo persistence

## Run locally

Open `index.html` in a browser, or run:

```bash
python3 -m http.server 4173
```

Then visit `http://localhost:4173`.

## Important

This is a front-end demonstration, not a clinical system. All records are fictional demo data and browser `localStorage` is not secure or shared between users. Do not enter real patient information. Before any real-world use, Mulago and the Ministry of Health must validate workflows and applicable standards, and the system needs authenticated role-based access, secure server-side storage, encryption, consent/privacy controls, audit trails, backups, clinical safety review, and tested integrations with approved national systems. It does not claim to be affiliated with, certified by, or interoperable with eAFYA.
