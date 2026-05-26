import os
import io
from datetime import datetime
from flask import Flask, request, jsonify, render_template, redirect, url_for, session, send_file
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import qrcode
from flask_login import LoginManager, login_user, logout_user, login_required, current_user

# Import configurations, models and forms
from config import Config
from models import db, User, Volunteer, NGO, Donation, Event, EventParticipant, Notification
from forms import RegisterForm, LoginForm, DonationForm, NGOForm, EventForm

app = Flask(__name__)
app.config.from_object(Config)

# Ensure upload folders exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(app.config['QRCODE_FOLDER'], exist_ok=True)

# Initialize database and login manager
db.init_app(app)

login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login_page'

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

# Allowed files checker
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Custom Decorator for Role-based Access Control
def role_required(role):
    from functools import wraps
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if not current_user.is_authenticated or current_user.role != role:
                if request.is_json or request.path.startswith('/api/'):
                    return jsonify({'error': 'Unauthorized access'}), 403
                return render_template('errors/unauthorized.html'), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator

# Database Automatic Schema Creation and Seeding
def init_db():
    with app.app_context():
        db.create_all()
        # Seed data if user table is empty
        if User.query.count() == 0:
            admin_pass = generate_password_hash("admin123")
            donor_pass = generate_password_hash("donor123")
            vol_pass = generate_password_hash("volunteer123")
            
            # 1. Add Users
            admin = User(name="Admin Officer", email="admin@unityhelp.com", password=admin_pass, role="admin")
            donor = User(name="John Donor", email="donor@unityhelp.com", password=donor_pass, role="donor")
            vol1 = User(name="David Volunteer", email="volunteer@unityhelp.com", password=vol_pass, role="volunteer")
            vol2 = User(name="Sarah Helper", email="driver@test.com", password=vol_pass, role="volunteer")
            
            db.session.add_all([admin, donor, vol1, vol2])
            db.session.commit()
            
            # 2. Add Volunteer Profiles
            v_prof1 = Volunteer(user_id=vol1.id, availability=1, reward_points=150)
            v_prof2 = Volunteer(user_id=vol2.id, availability=1, reward_points=50)
            db.session.add_all([v_prof1, v_prof2])
            
            # 3. Add NGOs
            ngo1 = NGO(ngo_name="Save the Children", category="Food,Clothes,Books,Medicine,Other", address="12 Main St, Downtown", pincode="110001", contact="+1-555-0199")
            ngo2 = NGO(ngo_name="Hope Care Foundation", category="Medicine,Electronics,Furniture,Other", address="45 Park Avenue, Block C", pincode="110025", contact="+1-555-0144")
            ngo3 = NGO(ngo_name="Care & Share NGO", category="Food,Clothes,Furniture", address="88 Green Lane, Outer Ring", pincode="110001", contact="+1-555-0177")
            db.session.add_all([ngo1, ngo2, ngo3])
            db.session.commit()
            
            # 4. Add Events
            event1 = Event(title="Disaster Relief Drive", description="Urgent food and winter clothing drive for nearby affected areas.", date="2026-06-15", location="City Center Hall")
            event2 = Event(title="Community Book Fair & Collection", description="Sort and pack donated books for primary schools.", date="2026-07-02", location="Public Library Ground")
            db.session.add_all([event1, event2])
            db.session.commit()
            
            # 5. Add Event Participants
            ep = EventParticipant(event_id=event1.id, volunteer_id=vol1.id)
            db.session.add(ep)
            
            # 6. Add Donations
            donation1 = Donation(
                donor_id=donor.id,
                item_name="Warm Winter Jackets",
                category="Clothes",
                quantity="10 units",
                description="Heavy winter jackets in good condition",
                address="14 Oakwood Rd",
                pincode="110001",
                status="Delivered",
                ngo_id=ngo1.id,
                volunteer_id=vol1.id,
                emergency_flag=0
            )
            donation2 = Donation(
                donor_id=donor.id,
                item_name="Emergency First Aid Kits",
                category="Medicine",
                quantity="5 boxes",
                description="Bandages, antiseptics, and standard medical supplies",
                address="99 Willow Dr",
                pincode="110025",
                status="Accepted",
                ngo_id=ngo2.id,
                emergency_flag=1
            )
            donation3 = Donation(
                donor_id=donor.id,
                item_name="Textbooks for High School",
                category="Books",
                quantity="15 books",
                description="Mathematics and Science standard textbooks",
                address="14 Oakwood Rd",
                pincode="110001",
                status="Pending Review",
                emergency_flag=0
            )
            db.session.add_all([donation1, donation2, donation3])
            
            # 7. Add Notifications
            n1 = Notification(user_id=donor.id, message="Welcome to Community Help Platform! Your first donation is waiting for approval.", type="info")
            n2 = Notification(user_id=vol1.id, message="New delivery task available: Emergency First Aid Kits.", type="emergency")
            db.session.add_all([n1, n2])
            
            db.session.commit()

# --- PAGE RENDERING ROUTES ---

@app.route('/')
def home():
    # Statistics
    stats = {}
    stats['total_donations'] = Donation.query.count()
    stats['completed_donations'] = Donation.query.filter_by(status='Delivered').count()
    stats['active_volunteers'] = Volunteer.query.filter_by(availability=1).count()
    stats['registered_ngos'] = NGO.query.count()
    
    # Emergency requests (Pending or Accepted but not completed)
    emergencies_list = Donation.query.filter_by(emergency_flag=1).filter(Donation.status.notin_(['Delivered', 'Rejected'])).order_by(Donation.created_at.desc()).limit(3).all()
    
    emergencies = []
    for d in emergencies_list:
        d_dict = d.to_dict()
        if d.donor:
            d_dict['donor_name'] = d.donor.name
        emergencies.append(d_dict)
        
    return render_template('index.html', stats=stats, emergencies=emergencies)

@app.route('/login')
def login_page():
    if current_user.is_authenticated:
        return redirect_dashboard(current_user.role)
    return render_template('login.html')

@app.route('/register')
def register_page():
    if current_user.is_authenticated:
        return redirect_dashboard(current_user.role)
    return render_template('register.html')

@app.route('/logout')
def logout():
    logout_user()
    session.clear()
    return redirect(url_for('login_page'))

def redirect_dashboard(role):
    if role == 'donor':
        return redirect(url_for('donor_dashboard'))
    elif role == 'volunteer':
        return redirect(url_for('volunteer_dashboard'))
    elif role == 'admin':
        return redirect(url_for('admin_dashboard'))
    return redirect(url_for('login_page'))

@app.route('/donor/dashboard')
@login_required
@role_required('donor')
def donor_dashboard():
    return render_template('donor.html')

@app.route('/volunteer/dashboard')
@login_required
@role_required('volunteer')
def volunteer_dashboard():
    return render_template('volunteer.html')

@app.route('/admin/dashboard')
@login_required
@role_required('admin')
def admin_dashboard():
    return render_template('admin.html')


# --- AUTHENTICATION JSON APIS ---

@app.route('/api/auth/register', methods=['POST'])
def api_register():
    data = request.get_json() if request.is_json else request.form
    if not data:
        return jsonify({'error': 'No data provided'}), 400
        
    # Validation using WTF Form
    form = RegisterForm(data=data)
    # Exclude CSRF since it's an AJAX JSON request
    form.csrf_token.errors = []
    
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    role = data.get('role')
    
    if not all([name, email, password, role]):
        return jsonify({'error': 'Missing required fields'}), 400
        
    if role not in ['donor', 'volunteer', 'admin']:
        return jsonify({'error': 'Invalid role'}), 400
        
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters long'}), 400

    existing_user = User.query.filter_by(email=email).first()
    if existing_user:
        return jsonify({'error': 'Email already exists'}), 400
        
    hashed_password = generate_password_hash(password)
    user = User(name=name, email=email, password=hashed_password, role=role)
    db.session.add(user)
    db.session.commit()
    
    # If volunteer, create profile
    if role == 'volunteer':
        v_prof = Volunteer(user_id=user.id, availability=1, reward_points=0)
        db.session.add(v_prof)
        
    # Welcome Notification
    n = Notification(user_id=user.id, message=f"Welcome to Community Help Platform, {name}! Start making an impact today.", type="success")
    db.session.add(n)
    db.session.commit()
        
    return jsonify({'success': True, 'message': 'Registration successful'}), 200

@app.route('/api/auth/login', methods=['POST'])
def api_login():
    data = request.get_json() if request.is_json else request.form
    if not data:
        return jsonify({'error': 'No data provided'}), 400
        
    email = data.get('email')
    password = data.get('password')
    
    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400
        
    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password, password):
        return jsonify({'error': 'Invalid email or password'}), 400
        
    login_user(user, remember=True)
    
    # Keep legacy session variables fully in sync for frontend
    session['user_id'] = user.id
    session['email'] = user.email
    session['role'] = user.role
    session['name'] = user.name
    
    redirect_url = ''
    if user.role == 'donor':
        redirect_url = url_for('donor_dashboard')
    elif user.role == 'volunteer':
        redirect_url = url_for('volunteer_dashboard')
    elif user.role == 'admin':
        redirect_url = url_for('admin_dashboard')
        
    return jsonify({
        'success': True,
        'role': user.role,
        'name': user.name,
        'redirect': redirect_url
    }), 200

@app.route('/api/auth/me')
def api_me():
    if not current_user.is_authenticated:
        return jsonify({'authenticated': False}), 401
    return jsonify({
        'authenticated': True,
        'id': current_user.id,
        'name': current_user.name,
        'email': current_user.email,
        'role': current_user.role
    })


# --- DONOR PORTAL APIS ---

@app.route('/api/donor/donations', methods=['POST', 'GET'])
@login_required
@role_required('donor')
def api_donor_donations():
    if request.method == 'GET':
        donor_id = current_user.id
        donations = Donation.query.filter_by(donor_id=donor_id).order_by(Donation.created_at.desc()).all()
        
        # Calculate stats
        total = Donation.query.filter_by(donor_id=donor_id).count()
        pending = Donation.query.filter_by(donor_id=donor_id, status='Pending Review').count()
        accepted = Donation.query.filter(Donation.donor_id == donor_id, Donation.status.in_(['Accepted', 'Volunteer Assigned', 'Picked Up'])).count()
        completed = Donation.query.filter_by(donor_id=donor_id, status='Delivered').count()
        
        # Badges
        badges = []
        if total >= 1:
            badges.append({'name': 'First Donor', 'desc': 'Completed your first donation registration!', 'icon': 'fa-award', 'color': 'from-blue-500 to-indigo-600'})
        if completed >= 5:
            badges.append({'name': 'Helping Hand', 'desc': 'Delivered 5+ items successfully!', 'icon': 'fa-ribbon', 'color': 'from-green-500 to-emerald-600'})
        if completed >= 10:
            badges.append({'name': 'Top Philanthropist', 'desc': 'Delivered 10+ items. You are an NGO hero!', 'icon': 'fa-crown', 'color': 'from-amber-500 to-orange-600'})
        
        donations_list = []
        for d in donations:
            d_dict = d.to_dict()
            if d.ngo:
                d_dict['ngo_name'] = d.ngo.ngo_name
            if d.volunteer_id:
                v_user = User.query.get(d.volunteer_id)
                if v_user:
                    d_dict['volunteer_name'] = v_user.name
                    if v_user.volunteer_profile:
                        d_dict['volunteer_points'] = v_user.volunteer_profile.reward_points
            donations_list.append(d_dict)
            
        return jsonify({
            'donations': donations_list,
            'stats': {
                'total': total,
                'pending': pending,
                'accepted': accepted,
                'completed': completed
            },
            'badges': badges
        })
        
    elif request.method == 'POST':
        donor_id = current_user.id
        item_name = request.form.get('item_name')
        category = request.form.get('category')
        quantity = request.form.get('quantity')
        description = request.form.get('description', '')
        address = request.form.get('address')
        pincode = request.form.get('pincode')
        emergency_flag = int(request.form.get('emergency_flag', 0))
        ngo_id_val = request.form.get('ngo_id')
        
        if not all([item_name, category, quantity, address, pincode]):
            return jsonify({'error': 'Missing required fields'}), 400
            
        # File Validation and Upload
        filename = None
        if 'image' in request.files:
            file = request.files['image']
            if file and allowed_file(file.filename):
                sec_filename = secure_filename(file.filename)
                filename = f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{sec_filename}"
                file.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))
                
        ngo_id = int(ngo_id_val) if ngo_id_val and ngo_id_val != 'null' else None
        
        donation = Donation(
            donor_id=donor_id,
            item_name=item_name,
            category=category,
            quantity=quantity,
            description=description,
            image=filename,
            address=address,
            pincode=pincode,
            emergency_flag=emergency_flag,
            ngo_id=ngo_id,
            status='Pending Review'
        )
        db.session.add(donation)
        db.session.commit()
        
        n = Notification(user_id=donor_id, message=f"Your donation request for '{item_name}' was submitted and is pending review.", type="info")
        db.session.add(n)
        
        if emergency_flag:
            admins = User.query.filter_by(role='admin').all()
            for admin in admins:
                adm_note = Notification(user_id=admin.id, message=f"EMERGENCY DONATION ALERT: '{item_name}' submitted in pincode {pincode}!", type="emergency")
                db.session.add(adm_note)
                
        db.session.commit()
        return jsonify({'success': True, 'message': 'Donation request created successfully', 'donation_id': donation.id})

@app.route('/api/donor/donations/<int:donation_id>/repost', methods=['POST'])
@login_required
@role_required('donor')
def api_donor_repost(donation_id):
    old = Donation.query.filter_by(id=donation_id, donor_id=current_user.id).first()
    if not old:
        return jsonify({'error': 'Donation not found'}), 404
        
    new_donation = Donation(
        donor_id=current_user.id,
        item_name=old.item_name,
        category=old.category,
        quantity=old.quantity,
        description=old.description,
        image=old.image,
        address=old.address,
        pincode=old.pincode,
        status='Pending Review',
        emergency_flag=old.emergency_flag
    )
    db.session.add(new_donation)
    
    n = Notification(user_id=current_user.id, message=f"Reposted donation for '{old.item_name}'. Status set to Pending Review.", type="info")
    db.session.add(n)
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'Donation reposted successfully', 'donation_id': new_donation.id})

@app.route('/api/donor/recommend-ngos')
@login_required
@role_required('donor')
def api_recommend_ngos():
    pincode = request.args.get('pincode')
    category = request.args.get('category')
    
    if not pincode or not category:
        return jsonify({'ngos': []})
        
    ngos = NGO.query.all()
    recommended = []
    
    for ngo in ngos:
        score = 0
        pincode_match = (ngo.pincode.strip() == pincode.strip())
        if pincode_match:
            score += 10
            
        supported_cats = [c.strip().lower() for c in ngo.category.split(',')]
        cat_match = (category.strip().lower() in supported_cats)
        if cat_match:
            score += 5
            
        if score > 0:
            ngo_dict = {
                'id': ngo.id,
                'ngo_name': ngo.ngo_name,
                'category': ngo.category,
                'address': ngo.address,
                'pincode': ngo.pincode,
                'contact': ngo.contact,
                'score': score,
                'pincode_match': pincode_match,
                'category_match': cat_match
            }
            recommended.append(ngo_dict)
            
    recommended.sort(key=lambda x: x['score'], reverse=True)
    return jsonify({'ngos': recommended})


# --- VOLUNTEER PORTAL APIS ---

@app.route('/api/volunteer/profile', methods=['GET'])
@login_required
@role_required('volunteer')
def api_volunteer_profile():
    vol = Volunteer.query.filter_by(user_id=current_user.id).first()
    if not vol:
        return jsonify({'error': 'Volunteer profile not found'}), 404
        
    completed = Donation.query.filter_by(volunteer_id=current_user.id, status='Delivered').count()
    active = Donation.query.filter(Donation.volunteer_id == current_user.id, Donation.status.in_(['Volunteer Assigned', 'Picked Up'])).count()
    events_joined = EventParticipant.query.filter_by(volunteer_id=current_user.id).count()
    
    return jsonify({
        'id': vol.id,
        'user_id': vol.user_id,
        'availability': vol.availability,
        'reward_points': vol.reward_points,
        'name': current_user.name,
        'email': current_user.email,
        'completed_deliveries': completed,
        'active_deliveries': active,
        'events_joined': events_joined
    })

@app.route('/api/volunteer/toggle-availability', methods=['POST'])
@login_required
@role_required('volunteer')
def api_toggle_availability():
    vol = Volunteer.query.filter_by(user_id=current_user.id).first()
    if not vol:
        return jsonify({'error': 'Profile not found'}), 404
        
    vol.availability = 0 if vol.availability == 1 else 1
    db.session.commit()
    return jsonify({'success': True, 'availability': vol.availability})

@app.route('/api/volunteer/tasks')
@login_required
@role_required('volunteer')
def api_volunteer_tasks():
    # Active deliveries assigned
    assigned = Donation.query.filter_by(volunteer_id=current_user.id).filter(Donation.status.notin_(['Delivered', 'Rejected'])).order_by(Donation.created_at.desc()).all()
    
    # Available pool (Accepted and no volunteer)
    available = Donation.query.filter_by(status='Accepted', volunteer_id=None).order_by(Donation.created_at.desc()).all()
    
    assigned_list = []
    for d in assigned:
        d_dict = d.to_dict()
        if d.ngo:
            d_dict['ngo_name'] = d.ngo.ngo_name
            d_dict['ngo_address'] = d.ngo.address
            d_dict['ngo_pincode'] = d.ngo.pincode
            d_dict['ngo_contact'] = d.ngo.contact
        if d.donor:
            d_dict['donor_name'] = d.donor.name
            d_dict['donor_email'] = d.donor.email
        assigned_list.append(d_dict)
        
    available_list = []
    for d in available:
        d_dict = d.to_dict()
        if d.ngo:
            d_dict['ngo_name'] = d.ngo.ngo_name
            d_dict['ngo_address'] = d.ngo.address
            d_dict['ngo_pincode'] = d.ngo.pincode
            d_dict['ngo_contact'] = d.ngo.contact
        if d.donor:
            d_dict['donor_name'] = d.donor.name
        available_list.append(d_dict)
        
    return jsonify({
        'assigned': assigned_list,
        'available': available_list
    })

@app.route('/api/volunteer/tasks/<int:donation_id>/accept', methods=['POST'])
@login_required
@role_required('volunteer')
def api_volunteer_accept_task(donation_id):
    task = Donation.query.filter_by(id=donation_id, status='Accepted', volunteer_id=None).first()
    if not task:
        return jsonify({'error': 'Task not available or already assigned'}), 400
        
    task.volunteer_id = current_user.id
    task.status = 'Volunteer Assigned'
    
    n = Notification(user_id=task.donor_id, message=f"Volunteer '{current_user.name}' has been assigned to pick up your donation '{task.item_name}'.", type="success")
    db.session.add(n)
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'Task accepted successfully'})

@app.route('/api/volunteer/tasks/<int:donation_id>/update-status', methods=['POST'])
@login_required
@role_required('volunteer')
def api_volunteer_update_status(donation_id):
    task = Donation.query.filter_by(id=donation_id, volunteer_id=current_user.id).first()
    if not task:
        return jsonify({'error': 'Task not found or not assigned to you'}), 404
        
    new_status = request.form.get('status')
    if new_status not in ['Picked Up', 'Delivered']:
        return jsonify({'error': 'Invalid status progression'}), 400
        
    if new_status == 'Picked Up':
        if task.status != 'Volunteer Assigned':
            return jsonify({'error': 'Must be in Volunteer Assigned state to pick up'}), 400
            
        proof_filename = None
        if 'proof_image' in request.files:
            file = request.files['proof_image']
            if file and allowed_file(file.filename):
                sec_filename = secure_filename(file.filename)
                proof_filename = f"proof_{donation_id}_{datetime.now().strftime('%M%S')}_{sec_filename}"
                file.save(os.path.join(app.config['UPLOAD_FOLDER'], proof_filename))
                
        task.status = 'Picked Up'
        if proof_filename:
            task.image = proof_filename
            
        n = Notification(user_id=task.donor_id, message=f"Your donation '{task.item_name}' has been picked up by the volunteer.", type="success")
        db.session.add(n)
        db.session.commit()
        return jsonify({'success': True, 'message': f'Status updated to {new_status}'})
        
    elif new_status == 'Delivered':
        return jsonify({'error': 'Delivery completion must go through QR verification API'}), 400

@app.route('/api/volunteer/events')
@login_required
@role_required('volunteer')
def api_volunteer_events():
    events = Event.query.order_by(Event.date.asc()).all()
    joined_rows = EventParticipant.query.filter_by(volunteer_id=current_user.id).all()
    joined_ids = [r.event_id for r in joined_rows]
    
    events_list = []
    for e in events:
        ed = {
            'id': e.id,
            'title': e.title,
            'description': e.description,
            'date': e.date,
            'location': e.location,
            'joined': (e.id in joined_ids)
        }
        events_list.append(ed)
        
    return jsonify({'events': events_list})

@app.route('/api/volunteer/events/<int:event_id>/join', methods=['POST'])
@login_required
@role_required('volunteer')
def api_volunteer_join_event(event_id):
    event = Event.query.get(event_id)
    if not event:
        return jsonify({'error': 'Event not found'}), 404
        
    existing = EventParticipant.query.filter_by(event_id=event_id, volunteer_id=current_user.id).first()
    if existing:
        return jsonify({'error': 'Already registered for this event'}), 400
        
    ep = EventParticipant(event_id=event_id, volunteer_id=current_user.id)
    db.session.add(ep)
    
    vol = Volunteer.query.filter_by(user_id=current_user.id).first()
    if vol:
        vol.reward_points += 50
        
    n = Notification(user_id=current_user.id, message=f"Thank you for joining the event '{event.title}'! Earned 50 points.", type="success")
    db.session.add(n)
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'Registered for event successfully. 50 reward points added!'})


# --- ADMIN PORTAL APIS ---

@app.route('/api/admin/donations')
@login_required
@role_required('admin')
def api_admin_donations():
    donations = Donation.query.order_by(Donation.created_at.desc()).all()
    donations_list = []
    
    for d in donations:
        d_dict = d.to_dict()
        if d.donor:
            d_dict['donor_name'] = d.donor.name
            d_dict['donor_email'] = d.donor.email
        if d.ngo:
            d_dict['ngo_name'] = d.ngo.ngo_name
        if d.volunteer_id:
            v_user = User.query.get(d.volunteer_id)
            if v_user:
                d_dict['volunteer_name'] = v_user.name
        donations_list.append(d_dict)
        
    return jsonify({'donations': donations_list})

@app.route('/api/admin/donations/<int:donation_id>/approve', methods=['POST'])
@login_required
@role_required('admin')
def api_admin_approve(donation_id):
    data = request.get_json() if request.is_json else request.form
    ngo_id = data.get('ngo_id')
    
    if not ngo_id:
        return jsonify({'error': 'Must select an NGO to receive the donation'}), 400
        
    donation = Donation.query.get(donation_id)
    if not donation:
        return jsonify({'error': 'Donation not found'}), 404
        
    donation.status = 'Accepted'
    donation.ngo_id = int(ngo_id)
    
    n = Notification(user_id=donation.donor_id, message=f"Your donation request for '{donation.item_name}' has been Approved and assigned to an NGO.", type="success")
    db.session.add(n)
    
    # Notify active volunteers
    volunteers = Volunteer.query.filter_by(availability=1).all()
    for vol in volunteers:
        v_note = Notification(user_id=vol.user_id, message=f"New Donation '{donation.item_name}' is ready for pickup in Pincode {donation.pincode}.", type="info")
        db.session.add(v_note)
        
    db.session.commit()
    return jsonify({'success': True, 'message': 'Donation approved successfully'})

@app.route('/api/admin/donations/<int:donation_id>/reject', methods=['POST'])
@login_required
@role_required('admin')
def api_admin_reject(donation_id):
    data = request.get_json() if request.is_json else request.form
    reason = data.get('reason', 'Does not meet donation criteria.')
    
    donation = Donation.query.get(donation_id)
    if not donation:
        return jsonify({'error': 'Donation not found'}), 404
        
    donation.status = 'Rejected'
    donation.rejection_reason = reason
    
    n = Notification(user_id=donation.donor_id, message=f"Your donation request for '{donation.item_name}' was rejected. Reason: {reason}", type="warning")
    db.session.add(n)
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'Donation rejected'})

@app.route('/api/admin/donations/<int:donation_id>/assign-volunteer', methods=['POST'])
@login_required
@role_required('admin')
def api_admin_assign_volunteer(donation_id):
    data = request.get_json() if request.is_json else request.form
    volunteer_id = data.get('volunteer_id')
    
    if not volunteer_id:
        return jsonify({'error': 'Must select a volunteer'}), 400
        
    donation = Donation.query.get(donation_id)
    if not donation:
        return jsonify({'error': 'Donation not found'}), 404
        
    donation.volunteer_id = int(volunteer_id)
    donation.status = 'Volunteer Assigned'
    
    n1 = Notification(user_id=donation.donor_id, message=f"Volunteer assigned for '{donation.item_name}'. Pickup scheduled soon.", type="info")
    n2 = Notification(user_id=volunteer_id, message=f"You have been assigned a pickup task: '{donation.item_name}' in Pincode {donation.pincode}.", type="success")
    
    db.session.add_all([n1, n2])
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'Volunteer assigned successfully'})

@app.route('/api/admin/volunteers')
@login_required
@role_required('admin')
def api_admin_volunteers():
    vols = Volunteer.query.all()
    vols_list = []
    
    for v in vols:
        v_user = User.query.get(v.user_id)
        if v_user:
            completed = Donation.query.filter_by(volunteer_id=v.user_id, status='Delivered').count()
            active = Donation.query.filter(Donation.volunteer_id == v.user_id, Donation.status.in_(['Volunteer Assigned', 'Picked Up'])).count()
            
            vols_list.append({
                'id': v.id,
                'user_id': v.user_id,
                'availability': v.availability,
                'reward_points': v.reward_points,
                'name': v_user.name,
                'email': v_user.email,
                'completed_tasks': completed,
                'active_tasks': active
            })
            
    return jsonify({'volunteers': vols_list})


# --- NGO CRUD APIS ---

@app.route('/api/admin/ngos', methods=['GET', 'POST'])
@app.route('/api/ngos', methods=['GET', 'POST'])
@login_required
def api_admin_ngos():
    if request.method == 'GET':
        ngos = NGO.query.order_by(NGO.ngo_name.asc()).all()
        ngos_list = []
        for n in ngos:
            ngos_list.append({
                'id': n.id,
                'ngo_name': n.ngo_name,
                'category': n.category,
                'address': n.address,
                'pincode': n.pincode,
                'contact': n.contact
            })
        return jsonify({'ngos': ngos_list})
        
    elif request.method == 'POST':
        if current_user.role != 'admin':
            return jsonify({'error': 'Unauthorized access'}), 403
            
        data = request.get_json() if request.is_json else request.form
        if not data:
            return jsonify({'error': 'No data provided'}), 400
            
        name = data.get('ngo_name')
        category = data.get('category')
        address = data.get('address')
        pincode = data.get('pincode')
        contact = data.get('contact')
        
        if not all([name, category, address, pincode, contact]):
            return jsonify({'error': 'Missing required fields'}), 400
            
        ngo = NGO(ngo_name=name, category=category, address=address, pincode=pincode, contact=contact)
        db.session.add(ngo)
        db.session.commit()
        return jsonify({'success': True, 'ngo_id': ngo.id})

@app.route('/api/admin/ngos/<int:ngo_id>', methods=['PUT', 'DELETE'])
@app.route('/api/ngos/<int:ngo_id>', methods=['PUT', 'DELETE'])
@login_required
@role_required('admin')
def api_admin_ngo_detail(ngo_id):
    ngo = NGO.query.get(ngo_id)
    if not ngo:
        return jsonify({'error': 'NGO not found'}), 404
        
    if request.method == 'PUT':
        data = request.get_json() if request.is_json else request.form
        name = data.get('ngo_name')
        category = data.get('category')
        address = data.get('address')
        pincode = data.get('pincode')
        contact = data.get('contact')
        
        if not all([name, category, address, pincode, contact]):
            return jsonify({'error': 'Missing required fields'}), 400
            
        ngo.ngo_name = name
        ngo.category = category
        ngo.address = address
        ngo.pincode = pincode
        ngo.contact = contact
        db.session.commit()
        return jsonify({'success': True})
        
    elif request.method == 'DELETE':
        db.session.delete(ngo)
        db.session.commit()
        return jsonify({'success': True})


# --- EVENT CRUD APIS ---

@app.route('/api/admin/events', methods=['GET', 'POST'])
@app.route('/api/events', methods=['GET', 'POST'])
@login_required
def api_admin_events():
    if request.method == 'GET':
        events = Event.query.order_by(Event.date.asc()).all()
        events_list = []
        for e in events:
            events_list.append({
                'id': e.id,
                'title': e.title,
                'description': e.description,
                'date': e.date,
                'location': e.location
            })
        return jsonify({'events': events_list})
        
    elif request.method == 'POST':
        if current_user.role != 'admin':
            return jsonify({'error': 'Unauthorized access'}), 403
            
        data = request.get_json() if request.is_json else request.form
        if not data:
            return jsonify({'error': 'No data provided'}), 400
            
        title = data.get('title')
        description = data.get('description')
        date = data.get('date')
        location = data.get('location')
        
        if not all([title, description, date, location]):
            return jsonify({'error': 'Missing required fields'}), 400
            
        event = Event(title=title, description=description, date=date, location=location)
        db.session.add(event)
        db.session.commit()
        return jsonify({'success': True, 'event_id': event.id})

@app.route('/api/admin/events/<int:event_id>', methods=['PUT', 'DELETE'])
@app.route('/api/events/<int:event_id>', methods=['PUT', 'DELETE'])
@login_required
@role_required('admin')
def api_admin_event_detail(event_id):
    event = Event.query.get(event_id)
    if not event:
        return jsonify({'error': 'Event not found'}), 404
        
    if request.method == 'PUT':
        data = request.get_json() if request.is_json else request.form
        title = data.get('title')
        description = data.get('description')
        date = data.get('date')
        location = data.get('location')
        
        if not all([title, description, date, location]):
            return jsonify({'error': 'Missing fields'}), 400
            
        event.title = title
        event.description = description
        event.date = date
        event.location = location
        db.session.commit()
        return jsonify({'success': True})
        
    elif request.method == 'DELETE':
        db.session.delete(event)
        db.session.commit()
        return jsonify({'success': True})


# --- NOTIFICATIONS CENTER ---

@app.route('/api/notifications', methods=['GET'])
@login_required
def api_get_notifications():
    notes = Notification.query.filter_by(user_id=current_user.id).order_by(Notification.created_at.desc()).limit(10).all()
    notes_list = [n.to_dict() for n in notes]
    return jsonify({'notifications': notes_list})

@app.route('/api/notifications/read', methods=['POST'])
@login_required
def api_mark_notifications_read():
    db.session.query(Notification).filter_by(user_id=current_user.id).update({'is_read': 1})
    db.session.commit()
    return jsonify({'success': True})


# --- QR SYSTEM APIS ---

@app.route('/api/donations/<int:donation_id>/qr')
@login_required
def api_donation_qr(donation_id):
    donation = Donation.query.get(donation_id)
    if not donation:
        return "Donation not found", 404
        
    qr_content = f"VERIFY_DONATION_DELIVERY:{donation_id}"
    
    # Save the QR code locally inside static/qrcodes/
    qr_filename = f"qr_{donation_id}.png"
    qr_filepath = os.path.join(app.config['QRCODE_FOLDER'], qr_filename)
    
    qr = qrcode.QRCode(version=1, box_size=8, border=3)
    qr.add_data(qr_content)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#10b981", back_color="white")
    img.save(qr_filepath)
    
    # Send it to user
    img_buffer = io.BytesIO()
    img.save(img_buffer, format="PNG")
    img_buffer.seek(0)
    return send_file(img_buffer, mimetype='image/png')

@app.route('/api/donations/<int:donation_id>/verify-qr', methods=['POST'])
@login_required
@role_required('volunteer')
def api_verify_qr(donation_id):
    data = request.get_json() if request.is_json else request.form
    token = data.get('token')
    
    if not token or token != f"VERIFY_DONATION_DELIVERY:{donation_id}":
        return jsonify({'error': 'Invalid QR code token'}), 400
        
    donation = Donation.query.filter_by(id=donation_id, volunteer_id=current_user.id).first()
    if not donation:
        return jsonify({'error': 'Donation task not assigned to you or not found'}), 404
        
    if donation.status != 'Picked Up':
        return jsonify({'error': 'Item must be Picked Up first before final delivery.'}), 400
        
    donation.status = 'Delivered'
    
    vol = Volunteer.query.filter_by(user_id=current_user.id).first()
    if vol:
        vol.reward_points += 100
        
    n1 = Notification(user_id=donation.donor_id, message=f"Your donation of '{donation.item_name}' has been successfully delivered to the NGO. Thank you!", type='success')
    n2 = Notification(user_id=current_user.id, message=f"Delivery confirmed! Earned 100 reward points for delivering '{donation.item_name}'.", type='success')
    
    db.session.add_all([n1, n2])
    db.session.commit()
    
    return jsonify({'success': True, 'message': 'QR Code verified! Delivery marked as completed.'})


# --- ERROR HANDLERS ---

@app.errorhandler(404)
def page_not_found(e):
    if request.path.startswith('/api/'):
        return jsonify({'error': 'Endpoint not found'}), 404
    return render_template('errors/404.html'), 404

@app.errorhandler(500)
def internal_server_error(e):
    if request.path.startswith('/api/'):
        return jsonify({'error': 'Internal server error'}), 500
    return render_template('errors/500.html'), 500

@app.route('/unauthorized')
def unauthorized_page():
    return render_template('errors/unauthorized.html'), 403


# Initialize database schemas and seed default users
init_db()

if __name__ == '__main__':
    app.run(debug=True, port=5000)
