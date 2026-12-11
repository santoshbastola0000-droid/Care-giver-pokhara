# Caregiver Institute Management System

A responsive institute administration UI for a caregiver training institute in Pokhara.

## Features
- Dashboard overview and quick actions
- Student directory, profiles, add/edit forms and search
- Batch management and batch-wise student lists
- Attendance register
- Income and expense tracking with separate Caregiver, Kitchen, Practical, Office and Other categories
- Transaction filters, category summaries and printable receipt view
- Reports and settings

## Run locally
This is a zero-dependency static app. Open `index.html` in a browser, or run:

```bash
python3 -m http.server 4173
```

Then visit http://localhost:4173.

## Notes
The current version is a front-end prototype. Records are saved in browser localStorage; connect a secure API/database before using it for real student or financial records.

## Design system
- Royal Blue: `#0E4EA8`
- Medical Green: `#16A34A`
- White: `#FFFFFF`
- Light Grey: `#F3F4F6`
- Currency: Nepali Rupees (रु.)
