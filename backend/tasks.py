import csv
import logging
import os
import smtplib
from datetime import date, datetime, timedelta
from email.message import EmailMessage
from html import escape

from celery import Celery
from celery.schedules import crontab

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BROKER_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
EXPORT_DIR = os.path.abspath(os.environ.get("TMA_EXPORT_DIR", os.path.join(ROOT, "exports")))

celery_app = Celery("trekking_jobs", broker=BROKER_URL, backend=BROKER_URL)
celery_app.conf.timezone = os.environ.get("TZ", "Asia/Kolkata")
celery_app.conf.beat_schedule = {
    "daily-trek-reminders": {
        "task": "backend.tasks.send_daily_reminders",
        "schedule": crontab(hour=8, minute=0),
    },
    "monthly-admin-report": {
        "task": "backend.tasks.send_monthly_report",
        "schedule": crontab(day_of_month=1, hour=9, minute=0),
    },
}
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("celery_tasks")


def send_email(recipient, subject, body, html=None):
    host = os.environ.get("SMTP_HOST")
    if not host:
        logger.info("Email (dry run) to %s | Subject: %s | %s", recipient, subject, body[:80])
        return
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = os.environ.get("SMTP_FROM", "trekking@example.local")
    message["To"] = recipient
    message.set_content(body)
    if html:
        message.add_alternative(html, subtype="html")
    with smtplib.SMTP(host, int(os.environ.get("SMTP_PORT", "587")), timeout=20) as server:
        if os.environ.get("SMTP_STARTTLS", "1") == "1":
            server.starttls()
        username = os.environ.get("SMTP_USERNAME")
        if username:
            server.login(username, os.environ.get("SMTP_PASSWORD", ""))
        server.send_message(message)


@celery_app.task(name="backend.tasks.generate_booking_export")
def generate_booking_export(user_id, task_id):
    from backend.app import create_app
    from backend.models import db, User, Booking, Trek, Export

    app = create_app()
    with app.app_context():
        export = Export.query.get(task_id)
        if not export:
            export = Export(task_id=task_id, user_id=user_id, status="queued")
            db.session.add(export)
            db.session.commit()

        try:
            user = User.query.get(user_id)
            if not user or not user.is_active or user.is_blacklisted:
                raise ValueError("User account is inactive or blacklisted.")

            os.makedirs(EXPORT_DIR, exist_ok=True)
            filename = f"booking-history-{user_id}-{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}.csv"
            filepath = os.path.join(EXPORT_DIR, filename)

            bookings = (
                Booking.query.filter_by(user_id=user_id)
                .order_by(Booking.booking_date.desc())
                .all()
            )

            with open(filepath, "w", newline="", encoding="utf-8-sig") as f:
                writer = csv.writer(f)
                writer.writerow([
                    "User ID",
                    "User Name",
                    "Trek Name",
                    "Location",
                    "Booking Status",
                    "Booking Date",
                    "Start Date",
                    "End Date",
                ])
                for b in bookings:
                    t = b.trek
                    writer.writerow([
                        user.id,
                        user.full_name,
                        t.name if t else "Unknown",
                        t.location if t else "Unknown",
                        b.status,
                        b.booking_date.strftime("%Y-%m-%d %H:%M:%S") if b.booking_date else "",
                        t.start_date.isoformat() if t and t.start_date else "",
                        t.end_date.isoformat() if t and t.end_date else "",
                    ])

            export.status = "done"
            export.file_path = filepath
            export.error = None
            db.session.commit()

            send_email(
                user.email,
                "Your Trek Booking History is Ready",
                f"Hello {user.full_name},\n\nYour requested booking history CSV export has been generated and is ready for download in your dashboard.\n\nHappy trekking!",
            )
            return {"status": "done", "file_path": filepath}

        except Exception as exc:
            logger.exception("Export failed for task %s", task_id)
            export.status = "failed"
            export.error = str(exc)[:500]
            db.session.commit()
            raise


@celery_app.task(name="backend.tasks.send_daily_reminders")
def send_daily_reminders():
    from backend.app import create_app
    from backend.models import db, User, Booking, Trek

    app = create_app()
    with app.app_context():
        tomorrow = date.today() + timedelta(days=1)
        treks = Trek.query.filter_by(start_date=tomorrow).all()
        sent_count = 0

        for trek in treks:
            bookings = Booking.query.filter_by(trek_id=trek.id, status="Booked").all()
            for b in bookings:
                user = b.user
                if user and user.is_active and not user.is_blacklisted:
                    subject = f"Reminder: Your trek '{trek.name}' starts tomorrow!"
                    body = (
                        f"Hello {user.full_name},\n\n"
                        f"This is a reminder that your trek '{trek.name}' is scheduled to start tomorrow ({trek.start_date}).\n"
                        f"Location: {trek.location}\n"
                        f"Duration: {trek.duration_days} days\n"
                        f"Difficulty: {trek.difficulty}\n\n"
                        f"Trail Instructions: {trek.description or 'Please reach the basecamp on time.'}\n\n"
                        f"We wish you an extraordinary adventure!\n- TMA Team"
                    )
                    send_email(user.email, subject, body)
                    sent_count += 1

        logger.info("Sent %d daily reminders for %s", sent_count, tomorrow)
        return {"reminders_sent": sent_count, "date": tomorrow.isoformat()}


@celery_app.task(name="backend.tasks.send_monthly_report")
def send_monthly_report():
    from backend.app import create_app
    from backend.models import db, User, Booking, Trek

    app = create_app()
    with app.app_context():
        today = date.today()
        month_end = today.replace(day=1)
        month_start = (month_end - timedelta(days=1)).replace(day=1)

        conducted = Trek.query.filter(
            Trek.status == "Completed",
            Trek.start_date >= month_start,
            Trek.start_date < month_end,
        ).count()

        participants = (
            db.session.query(db.func.count(db.func.distinct(Booking.user_id)))
            .join(Trek, Trek.id == Booking.trek_id)
            .filter(
                Booking.status == "Completed",
                Trek.start_date >= month_start,
                Trek.start_date < month_end,
            )
            .scalar()
            or 0
        )

        popular = (
            db.session.query(Trek.name, db.func.count(Booking.id).label("cnt"))
            .join(Booking, Booking.trek_id == Trek.id)
            .filter(
                Trek.start_date >= month_start,
                Trek.start_date < month_end,
            )
            .group_by(Trek.id)
            .order_by(db.desc("cnt"))
            .limit(5)
            .all()
        )

        month_label = month_start.strftime("%B %Y")
        table_rows = "".join(
            f"<tr><td style='padding:8px;border:1px solid #ddd;'>{escape(name)}</td><td style='padding:8px;border:1px solid #ddd;'>{cnt}</td></tr>"
            for name, cnt in popular
        ) or "<tr><td colspan='2' style='padding:8px;border:1px solid #ddd;'>No bookings recorded</td></tr>"

        html = f"""
        <div style="font-family:sans-serif;max-width:600px;margin:auto;padding:20px;border:1px solid #ddd2be;border-radius:8px;background:#faf8f5;color:#141210;">
          <h2 style="color:#6b4423;">Monthly Trekking Activity Report</h2>
          <p><strong>Month:</strong> {escape(month_label)}</p>
          <div style="display:flex;gap:20px;margin:20px 0;">
            <div style="background:#f7fafc;padding:15px;border-radius:6px;flex:1;">
              <span style="font-size:12px;color:#718096;text-transform:uppercase;">Treks Conducted</span>
              <h3 style="margin:5px 0;color:#2d3748;">{conducted}</h3>
            </div>
            <div style="background:#f7fafc;padding:15px;border-radius:6px;flex:1;">
              <span style="font-size:12px;color:#718096;text-transform:uppercase;">Participants</span>
              <h3 style="margin:5px 0;color:#2d3748;">{participants}</h3>
            </div>
          </div>
          <h3>Popular Treks</h3>
          <table style="width:100%;border-collapse:collapse;">
            <thead>
              <tr style="background:#edf2f7;">
                <th style="padding:8px;border:1px solid #ddd;text-align:left;">Trek Name</th>
                <th style="padding:8px;border:1px solid #ddd;text-align:left;">Bookings</th>
              </tr>
            </thead>
            <tbody>
              {table_rows}
            </tbody>
          </table>
        </div>
        """

        admins = User.query.filter_by(role="admin", is_active=True).all()
        for a in admins:
            send_email(
                a.email,
                f"Monthly Trekking Activity Report — {month_label}",
                f"Monthly Report for {month_label}: {conducted} treks conducted, {participants} participants.",
                html=html,
            )

        return {"month": month_label, "treks": conducted, "participants": participants}
