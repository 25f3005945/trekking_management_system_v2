from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from backend.models import db, User

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}

    required = ['username', 'email', 'password', 'full_name']
    missing = [f for f in required if not data.get(f, '').strip()]
    if missing:
        return jsonify({'error': f'Missing required fields: {", ".join(missing)}'}), 400

    username = data['username'].strip()
    email = data['email'].strip().lower()
    password = data['password']
    full_name = data['full_name'].strip()
    phone = data.get('phone', '').strip()
    role = data.get('role', 'user')

    if role != 'user':
        return jsonify({'error': 'Only trekkers can self-register. Staff accounts are created by Admin.'}), 403
    if len(username) < 3:
        return jsonify({'error': 'Username must be at least 3 characters'}), 400
    if len(password) < 4:
        return jsonify({'error': 'Password must be at least 4 characters'}), 400
    if '@' not in email:
        return jsonify({'error': 'Invalid email address'}), 400

    if User.query.filter(db.func.lower(User.email) == email).first():
        return jsonify({'error': 'Email already registered'}), 409
    if User.query.filter(db.func.lower(User.username) == username.lower()).first():
        return jsonify({'error': 'Username already taken'}), 409

    user = User(
        username=username,
        email=email,
        full_name=full_name,
        phone=phone,
        role='user',
        is_approved=True,
        is_active=True,
        is_blacklisted=False,
    )
    user.set_password(password)

    db.session.add(user)
    db.session.commit()

    token = create_access_token(identity=str(user.id))
    return jsonify({'token': token, 'user': user.to_dict()}), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}

    identifier = data.get('email', data.get('username', '')).strip()
    password = data.get('password', '')

    if not identifier or not password:
        return jsonify({'error': 'Email/username and password are required'}), 400

    user = User.query.filter(db.func.lower(User.email) == identifier.lower()).first()
    if not user:
        user = User.query.filter(db.func.lower(User.username) == identifier.lower()).first()

    if not user or not user.check_password(password):
        return jsonify({'error': 'Invalid credentials'}), 401

    if user.role == 'staff' and not user.is_approved:
        return jsonify({'error': 'Staff registration is awaiting admin approval.'}), 403

    if not user.is_active:
        return jsonify({'error': 'Account is deactivated. Contact admin.'}), 403

    if user.is_blacklisted:
        return jsonify({'error': 'Account is blacklisted. Contact admin.'}), 403

    token = create_access_token(identity=str(user.id))
    return jsonify({'token': token, 'user': user.to_dict()}), 200


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user.to_dict()}), 200
