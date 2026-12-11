import os
import sys
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)
from flask import Flask, render_template, jsonify
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from redis import Redis
from sqlalchemy import inspect, text

from backend.config import Config
from backend.models import db, User, Booking, Export, Trek, BootstrapState

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_TEMPLATES = os.path.join(ROOT, "frontend", "templates")
FRONTEND_STATIC = os.path.join(ROOT, "frontend", "static")
DEMO_ACCOUNT_SEED_KEY = "replace_demo_accounts_v1"
DEMO_TREK_SEED_KEY = "replace_demo_treks_v1"
DEMO_ACCOUNTS = (
    {
        "username": "rahul",
        "email": "rahul@staff.local",
        "password": "staff123",
        "full_name": "Rahul Guide",
        "role": "staff",
    },
    {
        "username": "ashmit",
        "email": "ashmit@staff.local",
        "password": "staff123",
        "full_name": "Ashmit Guide",
        "role": "staff",
    },
    {
        "username": "sita",
        "email": "sita@trek.local",
        "password": "trek123",
        "full_name": "Sita Sharma",
        "role": "user",
    },
    {
        "username": "ankit",
        "email": "ankit@trek.local",
        "password": "trek123",
        "full_name": "Ankit Verma",
        "role": "user",
    },
)
DEMO_TREKS = (
    {
        "name": "Hampta Pass Trek",
        "location": "Himachal Pradesh",
        "difficulty": "Moderate",
        "duration_days": 5,
        "total_slots": 20,
        "start_date": "2027-06-15",
        "end_date": "2027-06-20",
        "status": "Open",
    },
    {
        "name": "Rupin Pass Trek",
        "location": "Uttarakhand",
        "difficulty": "Hard",
        "duration_days": 5,
        "total_slots": 20,
        "start_date": "2027-06-10",
        "end_date": "2027-06-15",
        "status": "Open",
    },
)


def _remove_export_files(exports, app):
    export_dir = os.path.abspath(
        os.environ.get(
            "TMA_EXPORT_DIR",
            app.config.get("EXPORT_DIR", os.path.join(ROOT, "exports")),
        )
    )
    for export in exports:
        if export.file_path:
            export_path = os.path.abspath(export.file_path)
            if os.path.dirname(export_path) != export_dir:
                raise ValueError(
                    "Refusing to delete export outside configured export directory: "
                    f"{export_path}"
                )
            if os.path.isfile(export_path):
                os.remove(export_path)


class SimpleRedisCache:
    """Wrapper that tries Redis, with in-memory fallback for local environments without Redis running."""
    def __init__(self, redis_url):
        self._memory = {}
        try:
            self._redis = Redis.from_url(redis_url, decode_responses=True, socket_timeout=2)
            self._redis.ping()
            self._available = True
        except Exception:
            self._redis = None
            self._available = False

    def get(self, key):
        if self._available:
            try:
                import json
                val = self._redis.get(key)
                return json.loads(val) if val else None
            except Exception:
                pass
        return self._memory.get(key)

    def set(self, key, value, timeout=60):
        if self._available:
            try:
                import json
                self._redis.setex(key, timeout, json.dumps(value))
                return True
            except Exception:
                pass
        self._memory[key] = value
        return True

    def delete(self, key):
        if self._available:
            try:
                self._redis.delete(key)
            except Exception:
                pass
        self._memory.pop(key, None)


def create_app(config_class=Config):
    app = Flask(
        __name__,
        template_folder=FRONTEND_TEMPLATES,
        static_folder=FRONTEND_STATIC,
        static_url_path="/static"
    )
    app.config.from_object(config_class)
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(seconds=app.config.get("JWT_ACCESS_TOKEN_EXPIRES", 86400))

    os.makedirs(os.path.join(ROOT, "instance"), exist_ok=True)
    os.makedirs(app.config.get("EXPORT_DIR", os.path.join(ROOT, "exports")), exist_ok=True)

    db.init_app(app)
    jwt = JWTManager(app)
    CORS(app)

    cache = SimpleRedisCache(app.config.get("REDIS_URL", "redis://localhost:6379/0"))
    app.extensions["cache"] = cache

    from backend.routes.auth import auth_bp
    from backend.routes.admin import admin_bp
    from backend.routes.staff import staff_bp
    from backend.routes.trekker import trekker_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(staff_bp)
    app.register_blueprint(trekker_bp)

    with app.app_context():
        db.create_all()
        user_columns = {column["name"] for column in inspect(db.engine).get_columns("users")}
        if "is_approved" not in user_columns:
            db.session.execute(
                text("ALTER TABLE users ADD COLUMN is_approved BOOLEAN NOT NULL DEFAULT 1")
            )
            db.session.commit()

        admin_email = os.environ.get("ADMIN_EMAIL", "admin@tma.local").strip().lower()
        admin_pass = os.environ.get("ADMIN_PASSWORD", "admin123")
        existing_admin = User.query.filter_by(role="admin").first()
        if not existing_admin:
            admin = User(
                username="admin",
                email=admin_email,
                full_name="System Administrator",
                phone="9999999999",
                role="admin",
                is_active=True,
                is_blacklisted=False,
            )
            admin.set_password(admin_pass)
            db.session.add(admin)
            db.session.commit()
        elif existing_admin.email.lower() != admin_email:
            existing_admin.email = admin_email
            db.session.commit()

        if not BootstrapState.query.filter_by(key=DEMO_ACCOUNT_SEED_KEY).first():
            account_ids = db.session.query(User.id).filter(User.role.in_(("staff", "user")))
            Booking.query.filter(Booking.user_id.in_(account_ids)).delete(synchronize_session=False)
            account_exports = Export.query.filter(Export.user_id.in_(account_ids)).all()
            _remove_export_files(account_exports, app)
            Export.query.filter(Export.user_id.in_(account_ids)).delete(synchronize_session=False)
            Trek.query.filter(Trek.assigned_staff_id.in_(account_ids)).update(
                {Trek.assigned_staff_id: None},
                synchronize_session=False,
            )
            User.query.filter(User.role.in_(("staff", "user"))).delete(synchronize_session=False)

            for account_data in DEMO_ACCOUNTS:
                password = account_data["password"]
                user = User(
                    username=account_data["username"],
                    email=account_data["email"],
                    full_name=account_data["full_name"],
                    role=account_data["role"],
                    is_active=True,
                    is_blacklisted=False,
                )
                user.set_password(password)
                db.session.add(user)

            db.session.add(BootstrapState(key=DEMO_ACCOUNT_SEED_KEY))
            db.session.commit()

        if not BootstrapState.query.filter_by(key=DEMO_TREK_SEED_KEY).first():
            trek_ids = db.session.query(Trek.id)
            affected_user_ids = [
                user_id
                for (user_id,) in db.session.query(Booking.user_id)
                .filter(Booking.trek_id.in_(trek_ids))
                .distinct()
                .all()
            ]
            Booking.query.filter(Booking.trek_id.in_(trek_ids)).delete(synchronize_session=False)
            trek_exports = Export.query.filter(Export.user_id.in_(affected_user_ids)).all()
            _remove_export_files(trek_exports, app)
            Export.query.filter(Export.user_id.in_(affected_user_ids)).delete(synchronize_session=False)
            Trek.query.delete(synchronize_session=False)

            for trek_data in DEMO_TREKS:
                trek = Trek(
                    name=trek_data["name"],
                    location=trek_data["location"],
                    difficulty=trek_data["difficulty"],
                    duration_days=trek_data["duration_days"],
                    total_slots=trek_data["total_slots"],
                    available_slots=trek_data["total_slots"],
                    start_date=date.fromisoformat(trek_data["start_date"]),
                    end_date=date.fromisoformat(trek_data["end_date"]),
                    status=trek_data["status"],
                    price=0,
                )
                db.session.add(trek)

            db.session.add(BootstrapState(key=DEMO_TREK_SEED_KEY))
            db.session.commit()
            app.extensions["cache"].delete("treks:open")

    @app.route("/")
    def index():
        return render_template("index.html")

    @app.errorhandler(404)
    def handle_404(e):
        from flask import request
        if request.path.startswith("/api/"):
            return jsonify({"error": "API route not found"}), 404
        return render_template("index.html")

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
