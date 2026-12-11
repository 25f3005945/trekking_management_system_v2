import uuid
import os
from functools import wraps
from flask import Blueprint, request, jsonify, send_file, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, Trek, Booking, Export

trekker_bp = Blueprint('trekker', __name__, url_prefix='/api')


def user_required(fn):
    """Decorator that requires JWT + user role."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user_id = int(get_jwt_identity())
        user = User.query.get(user_id)
        if not user or user.role != 'user':
            return jsonify({'error': 'User access required'}), 403
        if not user.is_active:
            return jsonify({'error': 'Account is deactivated. Contact admin.'}), 403
        if user.is_blacklisted:
            return jsonify({'error': 'Account is blacklisted. Contact admin.'}), 403
        return fn(*args, **kwargs)
    return wrapper


@trekker_bp.route('/treks', methods=['GET'])
@jwt_required(optional=True)
def list_treks():
    cache = current_app.extensions.get('cache')

    q = request.args.get('q', '').strip()
    difficulty = request.args.get('difficulty', '').strip()
    location = request.args.get('location', '').strip()
    min_duration = request.args.get('min_duration', type=int)
    max_duration = request.args.get('max_duration', type=int)

    has_filters = q or difficulty or location or min_duration or max_duration

    if not has_filters and cache:
        cached = cache.get('treks:open')
        if cached is not None:
            return jsonify({'treks': cached}), 200

    query = Trek.query.filter(Trek.status.in_(['Open', 'Approved']))

    if q:
        query = query.filter(
            db.or_(
                Trek.name.ilike(f'%{q}%'),
                Trek.location.ilike(f'%{q}%'),
            )
        )
    if difficulty:
        query = query.filter(Trek.difficulty == difficulty)
    if location:
        query = query.filter(Trek.location.ilike(f'%{location}%'))
    if min_duration:
        query = query.filter(Trek.duration_days >= min_duration)
    if max_duration:
        query = query.filter(Trek.duration_days <= max_duration)

    treks = query.order_by(Trek.start_date.asc()).all()
    result = [t.to_dict() for t in treks]

    if not has_filters and cache:
        cache.set('treks:open', result, timeout=60)

    return jsonify({'treks': result}), 200


@trekker_bp.route('/treks/<int:trek_id>', methods=['GET'])
@jwt_required(optional=True)
def trek_detail(trek_id):
    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404
    return jsonify({'trek': trek.to_dict()}), 200


@trekker_bp.route('/bookings', methods=['POST'])
@user_required
def create_booking():
    user_id = int(get_jwt_identity())
    data = request.get_json() or {}
    trek_id = data.get('trek_id')

    if not trek_id:
        return jsonify({'error': 'trek_id is required'}), 400

    trek = Trek.query.get(trek_id)
    if not trek:
        return jsonify({'error': 'Trek not found'}), 404
    if trek.status != 'Open':
        return jsonify({'error': 'Trek is not open for booking'}), 400
    if trek.available_slots <= 0:
        return jsonify({'error': 'No available slots'}), 400

    existing = Booking.query.filter_by(
        user_id=user_id, trek_id=trek_id
    ).filter(Booking.status != 'Cancelled').first()
    if existing:
        return jsonify({'error': 'You already have an active booking for this trek'}), 409

    booking = Booking(user_id=user_id, trek_id=trek_id, status='Booked')
    trek.available_slots -= 1

    db.session.add(booking)
    db.session.commit()

    cache = current_app.extensions.get('cache')
    if cache:
        cache.delete('treks:open')

    return jsonify({'booking': booking.to_dict(), 'message': 'Booking created successfully'}), 201


@trekker_bp.route('/bookings', methods=['GET'])
@user_required
def list_bookings():
    user_id = int(get_jwt_identity())
    bookings = Booking.query.filter_by(user_id=user_id).order_by(Booking.created_at.desc()).all()
    return jsonify({'bookings': [b.to_dict() for b in bookings]}), 200


@trekker_bp.route('/bookings/<int:booking_id>/cancel', methods=['PUT'])
@user_required
def cancel_booking(booking_id):
    user_id = int(get_jwt_identity())
    booking = Booking.query.get(booking_id)

    if not booking:
        return jsonify({'error': 'Booking not found'}), 404
    if booking.user_id != user_id:
        return jsonify({'error': 'You can only cancel your own bookings'}), 403
    if booking.status != 'Booked':
        return jsonify({'error': 'Only active Booked reservations can be cancelled'}), 400

    booking.status = 'Cancelled'

    trek = Trek.query.get(booking.trek_id)
    if trek:
        trek.available_slots = min(trek.total_slots, trek.available_slots + 1)

    db.session.commit()

    cache = current_app.extensions.get('cache')
    if cache:
        cache.delete('treks:open')

    return jsonify({'booking': booking.to_dict(), 'message': 'Booking cancelled successfully'}), 200


@trekker_bp.route('/profile', methods=['GET'])
@user_required
def get_profile():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    return jsonify({'user': user.to_dict()}), 200


@trekker_bp.route('/profile', methods=['PUT'])
@user_required
def update_profile():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    data = request.get_json() or {}

    if 'full_name' in data:
        full_name = data['full_name'].strip()
        if not full_name:
            return jsonify({'error': 'Full name cannot be empty'}), 400
        user.full_name = full_name
    if 'phone' in data:
        user.phone = data['phone'].strip()
    if 'email' in data:
        return jsonify({'error': 'Email cannot be changed'}), 400

    db.session.commit()
    return jsonify({'user': user.to_dict(), 'message': 'Profile updated successfully'}), 200


@trekker_bp.route('/history', methods=['GET'])
@user_required
def booking_history():
    user_id = int(get_jwt_identity())
    bookings = Booking.query.filter_by(
        user_id=user_id, status='Completed'
    ).order_by(Booking.created_at.desc()).all()
    return jsonify({'bookings': [b.to_dict() for b in bookings]}), 200


@trekker_bp.route('/export', methods=['POST'])
@user_required
def trigger_export():
    user_id = int(get_jwt_identity())
    task_id = str(uuid.uuid4())

    export = Export(task_id=task_id, user_id=user_id, status='queued')
    db.session.add(export)
    db.session.commit()

    try:
        from backend.tasks import generate_booking_export
        generate_booking_export.delay(user_id, task_id)
    except Exception as e:
        try:
            from backend.tasks import generate_booking_export
            generate_booking_export(user_id, task_id)
        except Exception as inner_e:
            export.status = 'failed'
            export.error = str(inner_e)
            db.session.commit()

    return jsonify({'task_id': task_id, 'status': 'queued', 'message': 'Export queued'}), 202


@trekker_bp.route('/export/<task_id>', methods=['GET'])
@user_required
def export_status(task_id):
    user_id = int(get_jwt_identity())
    export = Export.query.get(task_id)
    if not export or export.user_id != user_id:
        return jsonify({'error': 'Export not found'}), 404

    return jsonify({
        'task_id': export.task_id,
        'status': export.status,
        'error': export.error,
        'created_at': export.created_at.isoformat() if export.created_at else None,
    }), 200


@trekker_bp.route('/export/<task_id>/download', methods=['GET'])
@user_required
def download_export(task_id):
    user_id = int(get_jwt_identity())
    export = Export.query.get(task_id)
    if not export or export.user_id != user_id:
        return jsonify({'error': 'Export not found'}), 404

    if export.status not in ('done', 'completed'):
        return jsonify({'error': 'Export is not ready yet'}), 400

    if not export.file_path or not os.path.exists(export.file_path):
        return jsonify({'error': 'Export file not found'}), 404

    return send_file(
        export.file_path,
        mimetype='text/csv',
        as_attachment=True,
        download_name=f'bookings_{task_id}.csv',
    )
