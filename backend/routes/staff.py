from functools import wraps
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, Trek, Booking

staff_bp = Blueprint('staff', __name__, url_prefix='/api/staff')


def staff_required(fn):
    """Decorator that requires JWT + staff role."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user_id = int(get_jwt_identity())
        user = User.query.get(user_id)
        if not user or user.role != 'staff':
            return jsonify({'error': 'Staff access required'}), 403
        if not user.is_approved:
            return jsonify({'error': 'Staff registration is awaiting admin approval.'}), 403
        if not user.is_active:
            return jsonify({'error': 'Staff account is deactivated.'}), 403
        if user.is_blacklisted:
            return jsonify({'error': 'Staff account is blacklisted.'}), 403
        return fn(*args, **kwargs)
    return wrapper


@staff_bp.route('/profile', methods=['GET'])
@staff_required
def get_profile():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    return jsonify({'user': user.to_dict()}), 200


@staff_bp.route('/profile', methods=['PUT'])
@staff_required
def update_profile():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    data = request.get_json() or {}

    if 'email' in data:
        return jsonify({'error': 'Email cannot be changed'}), 400
    if 'full_name' in data:
        user.full_name = data['full_name'].strip()
    if 'phone' in data:
        user.phone = data['phone'].strip()

    db.session.commit()
    return jsonify({'user': user.to_dict(), 'message': 'Profile updated successfully'}), 200


@staff_bp.route('/dashboard', methods=['GET'])
@staff_required
def dashboard():
    user_id = int(get_jwt_identity())
    treks = Trek.query.filter_by(assigned_staff_id=user_id).all()
    result = []
    for t in treks:
        d = t.to_dict()
        d['participant_count'] = Booking.query.filter_by(
            trek_id=t.id
        ).filter(Booking.status != 'Cancelled').count()
        result.append(d)
    return jsonify({'assigned_treks': result}), 200


@staff_bp.route('/treks', methods=['GET'])
@staff_required
def list_treks():
    user_id = int(get_jwt_identity())
    treks = Trek.query.filter_by(assigned_staff_id=user_id).order_by(Trek.start_date.desc()).all()
    result = []
    for t in treks:
        d = t.to_dict()
        d['participant_count'] = Booking.query.filter_by(
            trek_id=t.id
        ).filter(Booking.status != 'Cancelled').count()
        result.append(d)
    return jsonify({'treks': result}), 200


@staff_bp.route('/treks/<int:trek_id>', methods=['PUT'])
@staff_required
def update_trek(trek_id):
    user_id = int(get_jwt_identity())
    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404
    if trek.assigned_staff_id != user_id:
        return jsonify({'error': 'You are not assigned to this trek'}), 403

    data = request.get_json() or {}

    if 'available_slots' in data:
        new_slots = int(data['available_slots'])
        if new_slots < 0:
            return jsonify({'error': 'Available slots cannot be negative'}), 400
        if new_slots > trek.total_slots:
            return jsonify({'error': 'Available slots cannot exceed total slots'}), 400
        trek.available_slots = new_slots

    if 'status' in data:
        allowed = ('Open', 'Closed', 'In Progress', 'Completed')
        if data['status'] not in allowed:
            return jsonify({'error': f'Status must be one of: {", ".join(allowed)}'}), 400
        trek.status = data['status']

    db.session.commit()

    try:
        from flask import current_app
        cache = current_app.extensions.get('cache', {})
        if hasattr(cache, 'delete'):
            cache.delete('treks:open')
    except Exception:
        pass

    return jsonify({'trek': trek.to_dict(), 'message': 'Trek updated successfully'}), 200


@staff_bp.route('/treks/<int:trek_id>/participants', methods=['GET'])
@staff_required
def list_participants(trek_id):
    user_id = int(get_jwt_identity())
    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404
    if trek.assigned_staff_id != user_id:
        return jsonify({'error': 'You are not assigned to this trek'}), 403

    bookings = Booking.query.filter_by(trek_id=trek_id).filter(
        Booking.status != 'Cancelled'
    ).all()
    participants = []
    for b in bookings:
        participants.append({
            'booking_id': b.id,
            'user_id': b.user_id,
            'user_name': b.user.full_name if b.user else None,
            'email': b.user.email if b.user else None,
            'phone': b.user.phone if b.user else None,
            'booking_status': b.status,
            'booking_date': b.booking_date.isoformat() if b.booking_date else None,
        })
    return jsonify({'participants': participants, 'trek': trek.to_dict()}), 200


@staff_bp.route('/treks/<int:trek_id>/complete', methods=['PUT'])
@staff_required
def complete_trek(trek_id):
    user_id = int(get_jwt_identity())
    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404
    if trek.assigned_staff_id != user_id:
        return jsonify({'error': 'You are not assigned to this trek'}), 403

    bookings = Booking.query.filter_by(trek_id=trek_id, status='Booked').all()
    for b in bookings:
        b.status = 'Completed'

    trek.status = 'Completed'
    db.session.commit()

    try:
        from flask import current_app
        cache = current_app.extensions.get('cache', {})
        if hasattr(cache, 'delete'):
            cache.delete('treks:open')
    except Exception:
        pass

    return jsonify({'trek': trek.to_dict(), 'message': f'Trek completed. {len(bookings)} booking(s) marked as completed.'}), 200
