# Trailhead — Trekking Management

Trailhead is a trekking management app with a Flask API, Vue 3 single-page frontend, SQLite database, and optional Redis/Celery background jobs.

## Run locally

Install dependencies and start the web app:

```powershell
pip install -r requirements.txt
python app.py
```

Open <http://127.0.0.1:5000>. The frontend is served by Flask and uses Vue, Vue Router, Bootstrap, Axios, and Chart.js from CDNs.

Redis is optional for basic use; the app falls back to an in-memory cache. For Celery reminders, monthly reports, and asynchronous exports, start Redis and run this in another terminal:

```powershell
celery -A tasks.celery_app worker --beat --pool=solo --loglevel=INFO
```

When Celery is unavailable, booking-history exports fall back to synchronous generation.

## Demo accounts

Sign in using either the username or email shown below.

| Role | Name | Username | Email | Password |
|---|---|---|---|---|
| Staff | Rahul Guide | `rahul` | `rahul@staff.local` | `staff123` |
| Staff | Ashmit Guide | `ashmit` | `ashmit@staff.local` | `staff123` |
| Trekker | Sita Sharma | `sita` | `sita@trek.local` | `trek123` |
| Trekker | Ankit Verma | `ankit` | `ankit@trek.local` | `trek123` |

Staff demo accounts are pre-approved. New registrations can choose Trekker or Staff; trekker accounts are active immediately, while staff accounts must be approved by an admin in **Manage Staff** before they can sign in.

The admin account is created only when the database has no admin:

- Fresh-database defaults: `admin@tma.com` / `admin123`
- Override with `ADMIN_EMAIL` and `ADMIN_PASSWORD`
- The existing workspace database has `admin@tma.local`; startup does not replace an existing admin or reset its password.

These are development/demo credentials. Use strong, private values and secret keys outside local development.

## Pre-seeded treks

| Trek | Location | Difficulty | Dates | Duration | Capacity | Status |
|---|---|---|---|---:|---:|---|
| Hampta Pass Trek | Himachal Pradesh | Moderate | June 15–20, 2027 | 5 days | 20 | Open |
| Rupin Pass Trek | Uttarakhand | Hard | June 10–15, 2027 | 5 days | 20 | Open |

On first initialization, the backend replaces existing non-admin accounts and existing treks with these demo records. It also removes associated bookings and exports. This reset is recorded in the database and does not repeat on normal restarts; accounts and treks added later are preserved. Removing the SQLite database resets the bootstrap markers, so the demo data will be created again.

## Data and configuration

- SQLite database: `instance/trekking.db`
- Generated booking-history CSVs: `exports/` by default; set `TMA_EXPORT_DIR` to use another directory.
- `REDIS_URL`: Redis connection (default `redis://localhost:6379/0`).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`: optional email delivery configuration. Without `SMTP_HOST`, emails are logged as dry runs.
- `FLASK_SECRET_KEY`, `JWT_SECRET_KEY`: set secure values outside local development.

## Main project paths

- `backend/`: Flask app, SQLAlchemy models, API routes, and Celery tasks.
- `frontend/`: SPA template, JavaScript components, and CSS.
- `app.py`: web-server entry point.
- `tasks.py`: Celery entry point.
- `requirements.txt`: Python dependencies.
