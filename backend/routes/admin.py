from functools import wraps
from flask import Blueprint, current_app, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, Trek, Booking

def _clear_account_resources(user):
    if user.role == 'staff':
        return Trek.query.filter_by(assigned_staff_id=user.id).update(
            {Trek.assigned_staff_id: None},
            synchronize_session=False,
        ) > 0

    if user.role == 'user':
        bookings = Booking.query.filter_by(user_id=user.id, status='Booked').all()
        for booking in bookings:
            booking.status = 'Cancelled'
            if booking.trek:
                booking.trek.available_slots += 1
        return bool(bookings)

    return False


def _save_account_status(user):
    resources_changed = False
    if not user.is_active or user.is_blacklisted:
        resources_changed = _clear_account_resources(user)

    db.session.commit()

    if resources_changed:
        cache = current_app.extensions.get('cache')
        if cache:
            cache.delete('treks:open')


def _find_assignable_staff(staff_id):
    staff = User.query.get(staff_id)
    if not staff or staff.role != 'staff':
        return None, (jsonify({'error': 'Staff user not found'}), 404)
    if not staff.is_active or staff.is_blacklisted:
        return None, (jsonify({'error': 'Staff user is not active'}), 400)
    return staff, None


admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


def admin_required(fn):
    """Decorator that requires JWT + admin role."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user_id = int(get_jwt_identity())
        user = User.query.get(user_id)
        if not user or user.role != 'admin':
            return jsonify({'error': 'Admin access required'}), 403
        return fn(*args, **kwargs)
    return wrapper


@admin_bp.route('/dashboard', methods=['GET'])
@admin_required
def dashboard():
    total_treks = Trek.query.count()
    total_users = User.query.filter_by(role='user').count()
    total_staff = User.query.filter_by(role='staff').count()
    total_bookings = Booking.query.count()
    total_participants = Booking.query.filter(Booking.status != 'Cancelled').count()

    popular = (
        db.session.query(Trek, db.func.count(Booking.id).label('cnt'))
        .outerjoin(Booking, (Booking.trek_id == Trek.id) & (Booking.status != 'Cancelled'))
        .group_by(Trek.id)
        .order_by(db.desc('cnt'))
        .limit(5)
        .all()
    )
    popular_treks = []
    for trek, cnt in popular:
        d = trek.to_dict()
        d['booked_count'] = cnt
        popular_treks.append(d)

    return jsonify({
        'total_treks': total_treks,
        'total_users': total_users,
        'total_staff': total_staff,
        'total_bookings': total_bookings,
        'total_participants': total_participants,
        'popular_treks': popular_treks,
    }), 200


@admin_bp.route('/treks', methods=['GET'])
@admin_required
def list_treks():
    q = request.args.get('q', '').strip()
    query = Trek.query
    if q:
        query = query.filter(
            db.or_(
                Trek.name.ilike(f'%{q}%'),
                Trek.location.ilike(f'%{q}%'),
            )
        )
    treks = query.order_by(Trek.created_at.desc()).all()
    result = []
    for t in treks:
        d = t.to_dict()
        d['booked_count'] = Booking.query.filter_by(trek_id=t.id).filter(Booking.status != 'Cancelled').count()
        result.append(d)
    return jsonify({'treks': result}), 200


@admin_bp.route('/treks', methods=['POST'])
@admin_required
def create_trek():
    data = request.get_json() or {}
    required = ['name', 'location', 'difficulty', 'duration_days', 'total_slots', 'start_date', 'end_date']
    missing = [f for f in required if not data.get(f)]
    if missing:
        return jsonify({'error': f'Missing required fields: {", ".join(missing)}'}), 400

    if data['difficulty'] not in ('Easy', 'Moderate', 'Hard'):
        return jsonify({'error': 'Difficulty must be Easy, Moderate, or Hard'}), 400

    try:
        from datetime import date as dt_date
        start = dt_date.fromisoformat(str(data['start_date']))
        end = dt_date.fromisoformat(str(data['end_date']))
    except (ValueError, TypeError):
        return jsonify({'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

    if end < start:
        return jsonify({'error': 'End date must be on or after start date'}), 400

    duration_days = int(data['duration_days'])
    if duration_days < 1:
        return jsonify({'error': 'Duration must be at least 1 day'}), 400

    total_slots = int(data['total_slots'])
    if total_slots < 1:
        return jsonify({'error': 'Total slots must be at least 1'}), 400

    allowed_statuses = ('Pending', 'Approved', 'Open', 'Closed', 'In Progress', 'Completed')
    status = data.get('status', 'Pending')
    if status not in allowed_statuses:
        return jsonify({'error': f'Status must be one of: {", ".join(allowed_statuses)}'}), 400

    assigned_staff_id = data.get('assigned_staff_id') or None
    if assigned_staff_id:
        staff, error = _find_assignable_staff(assigned_staff_id)
        if error:
            return error
        assigned_staff_id = staff.id

    trek = Trek(
        name=data['name'].strip(),
        location=data['location'].strip(),
        difficulty=data['difficulty'],
        duration_days=duration_days,
        total_slots=total_slots,
        available_slots=total_slots,
        start_date=start,
        end_date=end,
        description=data.get('description', ''),
        price=float(data.get('price', 0)),
        status=status,
        assigned_staff_id=assigned_staff_id,
    )

    db.session.add(trek)
    db.session.commit()

    try:
        from flask import current_app
        cache = current_app.extensions.get('cache', {})
        if hasattr(cache, 'delete'):
            cache.delete('treks:open')
    except Exception:
        pass

    return jsonify({'trek': trek.to_dict(), 'message': 'Trek created successfully'}), 201


@admin_bp.route('/treks/<int:trek_id>', methods=['PUT'])
@admin_required
def update_trek(trek_id):
    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404

    data = request.get_json() or {}

    if 'name' in data:
        trek.name = data['name'].strip()
    if 'location' in data:
        trek.location = data['location'].strip()
    if 'difficulty' in data:
        if data['difficulty'] not in ('Easy', 'Moderate', 'Hard'):
            return jsonify({'error': 'Difficulty must be Easy, Moderate, or Hard'}), 400
        trek.difficulty = data['difficulty']
    if 'duration_days' in data:
        duration_days = int(data['duration_days'])
        if duration_days < 1:
            return jsonify({'error': 'Duration must be at least 1 day'}), 400
        trek.duration_days = duration_days
    if 'total_slots' in data:
        new_total = int(data['total_slots'])
        booked = Booking.query.filter_by(trek_id=trek.id).filter(Booking.status != 'Cancelled').count()
        if new_total < booked:
            return jsonify({'error': f'Cannot set total_slots below current bookings ({booked})'}), 400
        diff = new_total - trek.total_slots
        trek.total_slots = new_total
        trek.available_slots = max(0, trek.available_slots + diff)
    if 'start_date' in data:
        from datetime import date as dt_date
        trek.start_date = dt_date.fromisoformat(str(data['start_date']))
    if 'end_date' in data:
        from datetime import date as dt_date
        trek.end_date = dt_date.fromisoformat(str(data['end_date']))
    if trek.end_date < trek.start_date:
        return jsonify({'error': 'End date must be on or after start date'}), 400
    if 'description' in data:
        trek.description = data['description']
    if 'price' in data:
        trek.price = float(data['price'])
    if 'status' in data:
        allowed_statuses = ('Pending', 'Approved', 'Open', 'Closed', 'In Progress', 'Completed')
        if data['status'] not in allowed_statuses:
            return jsonify({'error': f'Status must be one of: {", ".join(allowed_statuses)}'}), 400
        trek.status = data['status']
    if 'assigned_staff_id' in data:
        staff_id = data['assigned_staff_id'] or None
        if staff_id:
            staff, error = _find_assignable_staff(staff_id)
            if error:
                return error
            staff_id = staff.id
        trek.assigned_staff_id = staff_id

    db.session.commit()

    try:
        from flask import current_app
        cache = current_app.extensions.get('cache', {})
        if hasattr(cache, 'delete'):
            cache.delete('treks:open')
    except Exception:
        pass

    return jsonify({'trek': trek.to_dict(), 'message': 'Trek updated successfully'}), 200


@admin_bp.route('/treks/<int:trek_id>', methods=['DELETE'])
@admin_required
def delete_trek(trek_id):
    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404

    booking_count = Booking.query.filter_by(trek_id=trek.id).filter(Booking.status != 'Cancelled').count()
    if booking_count > 0:
        return jsonify({'error': f'Cannot delete trek with {booking_count} active booking(s)'}), 400

    db.session.delete(trek)
    db.session.commit()

    try:
        from flask import current_app
        cache = current_app.extensions.get('cache', {})
        if hasattr(cache, 'delete'):
            cache.delete('treks:open')
    except Exception:
        pass

    return jsonify({'message': 'Trek deleted successfully'}), 200


@admin_bp.route('/treks/<int:trek_id>/assign', methods=['PUT'])
@admin_required
def assign_staff(trek_id):
    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404

    data = request.get_json() or {}
    staff_id = data.get('staff_id')
    if not staff_id:
        return jsonify({'error': 'staff_id is required'}), 400

    staff, error = _find_assignable_staff(staff_id)
    if error:
        return error

    trek.assigned_staff_id = staff.id
    db.session.commit()

    try:
        from flask import current_app
        cache = current_app.extensions.get('cache', {})
        if hasattr(cache, 'delete'):
            cache.delete('treks:open')
    except Exception:
        pass

    return jsonify({'trek': trek.to_dict(), 'message': 'Staff assigned successfully'}), 200


@admin_bp.route('/staff', methods=['GET'])
@admin_required
def list_staff():
    q = request.args.get('q', '').strip()
    query = User.query.filter_by(role='staff')
    if q:
        query = query.filter(
            db.or_(
                User.username.ilike(f'%{q}%'),
                User.full_name.ilike(f'%{q}%'),
                User.email.ilike(f'%{q}%'),
            )
        )
    staff_list = query.order_by(User.created_at.desc()).all()
    return jsonify({'staff': [s.to_dict() for s in staff_list]}), 200


@admin_bp.route('/staff', methods=['POST'])
@admin_required
def create_staff():
    data = request.get_json() or {}
    required = ['username', 'email', 'password', 'full_name']
    missing = [f for f in required if not data.get(f, '').strip()]
    if missing:
        return jsonify({'error': f'Missing required fields: {", ".join(missing)}'}), 400

    email = data['email'].strip().lower()
    username = data['username'].strip()

    if User.query.filter(db.func.lower(User.email) == email).first():
        return jsonify({'error': 'Email already registered'}), 409
    if User.query.filter(db.func.lower(User.username) == username.lower()).first():
        return jsonify({'error': 'Username already taken'}), 409

    user = User(
        username=username,
        email=email,
        full_name=data['full_name'].strip(),
        phone=data.get('phone', '').strip(),
        role='staff',
        is_approved=True,
        is_active=True,
        is_blacklisted=False,
    )
    user.set_password(data['password'])

    db.session.add(user)
    db.session.commit()

    return jsonify({'staff': user.to_dict(), 'message': 'Staff created successfully'}), 201


@admin_bp.route('/staff/<int:staff_id>', methods=['PUT'])
@admin_required
def update_staff(staff_id):
    user = User.query.get(staff_id)
    if not user or user.role != 'staff':
        return jsonify({'error': 'Staff user not found'}), 404

    data = request.get_json() or {}
    if 'full_name' in data:
        user.full_name = data['full_name'].strip()
    if 'phone' in data:
        user.phone = data['phone'].strip()
    if 'email' in data:
        new_email = data['email'].strip().lower()
        existing = User.query.filter(db.func.lower(User.email) == new_email).first()
        if existing and existing.id != user.id:
            return jsonify({'error': 'Email already in use'}), 409
        user.email = new_email
    if 'password' in data and data['password'].strip():
        user.set_password(data['password'])

    db.session.commit()
    return jsonify({'staff': user.to_dict(), 'message': 'Staff updated successfully'}), 200


@admin_bp.route('/staff/<int:staff_id>', methods=['DELETE'])
@admin_required
def deactivate_staff(staff_id):
    user = User.query.get(staff_id)
    if not user or user.role != 'staff':
        return jsonify({'error': 'Staff user not found'}), 404

    user.is_active = False
    _save_account_status(user)
    return jsonify({'message': 'Staff deactivated successfully'}), 200


@admin_bp.route('/users', methods=['GET'])
@admin_required
def list_users():
    q = request.args.get('q', '').strip()
    query = User.query.filter(User.role != 'admin')
    if q:
        query = query.filter(
            db.or_(
                User.username.ilike(f'%{q}%'),
                User.full_name.ilike(f'%{q}%'),
                User.email.ilike(f'%{q}%'),
            )
        )
    users = query.order_by(User.created_at.desc()).all()
    return jsonify({'users': [u.to_dict() for u in users]}), 200


@admin_bp.route('/users/<int:user_id>/toggle-active', methods=['PUT'])
@admin_required
def toggle_active(user_id):
    user = User.query.get(user_id)
    if not user or user.role == 'admin':
        return jsonify({'error': 'User not found'}), 404

    user.is_active = not user.is_active
    if user.role == 'staff' and user.is_active:
        user.is_approved = True
    _save_account_status(user)
    return jsonify({'user': user.to_dict(), 'message': f'User {"activated" if user.is_active else "deactivated"}'}), 200


@admin_bp.route('/users/<int:user_id>/blacklist', methods=['PUT'])
@admin_required
def toggle_blacklist(user_id):
    user = User.query.get(user_id)
    if not user or user.role == 'admin':
        return jsonify({'error': 'User not found'}), 404

    user.is_blacklisted = not user.is_blacklisted
    _save_account_status(user)
    return jsonify({'user': user.to_dict(), 'message': f'User {"blacklisted" if user.is_blacklisted else "un-blacklisted"}'}), 200


@admin_bp.route('/bookings', methods=['GET'])
@admin_required
def list_bookings():
    q = request.args.get('q', '').strip()
    status = request.args.get('status', '').strip()
    query = Booking.query
    if status:
        query = query.filter(Booking.status == status)
    if q:
        query = query.join(User, User.id == Booking.user_id).join(Trek, Trek.id == Booking.trek_id).filter(
            db.or_(
                User.full_name.ilike(f'%{q}%'),
                User.email.ilike(f'%{q}%'),
                Trek.name.ilike(f'%{q}%'),
                Trek.location.ilike(f'%{q}%'),
            )
        )
    bookings = query.order_by(Booking.created_at.desc()).all()
    return jsonify({'bookings': [b.to_dict() for b in bookings]}), 200


@admin_bp.route('/search', methods=['GET'])
@admin_required
def search():
    q = request.args.get('q', '').strip()
    search_type = request.args.get('type', '').strip()

    if not q:
        return jsonify({'error': 'Search query is required'}), 400

    results = {}

    if search_type in ('users', ''):
        users = User.query.filter(
            User.role == 'user',
            db.or_(
                User.username.ilike(f'%{q}%'),
                User.full_name.ilike(f'%{q}%'),
                User.email.ilike(f'%{q}%'),
            )
        ).all()
        results['users'] = [u.to_dict() for u in users]

    if search_type in ('staff', ''):
        staff = User.query.filter(
            User.role == 'staff',
            db.or_(
                User.username.ilike(f'%{q}%'),
                User.full_name.ilike(f'%{q}%'),
                User.email.ilike(f'%{q}%'),
            )
        ).all()
        results['staff'] = [s.to_dict() for s in staff]

    if search_type in ('treks', ''):
        treks = Trek.query.filter(
            db.or_(
                Trek.name.ilike(f'%{q}%'),
                Trek.location.ilike(f'%{q}%'),
            )
        ).all()
        results['treks'] = [t.to_dict() for t in treks]

    return jsonify(results), 200
