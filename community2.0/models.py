from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin

db = SQLAlchemy()

class User(db.Model, UserMixin):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)  # Stores the hashed password
    role = db.Column(db.String(20), nullable=False)  # 'donor', 'volunteer', 'admin'
    
    # Relationships
    volunteer_profile = db.relationship('Volunteer', backref='user', uselist=False, cascade="all, delete-orphan")
    donations_created = db.relationship('Donation', foreign_keys='Donation.donor_id', backref='donor', lazy=True)
    donations_assigned = db.relationship('Donation', foreign_keys='Donation.volunteer_id', backref='volunteer', lazy=True)
    notifications = db.relationship('Notification', backref='user', lazy=True, cascade="all, delete-orphan")
    participations = db.relationship('EventParticipant', backref='volunteer', lazy=True, cascade="all, delete-orphan")

    def __repr__(self):
        return f"<User {self.email} ({self.role})>"

class Volunteer(db.Model):
    __tablename__ = 'volunteers'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    availability = db.Column(db.Integer, default=1, nullable=False)  # 0 or 1
    reward_points = db.Column(db.Integer, default=0, nullable=False)

    def __repr__(self):
        return f"<Volunteer user_id={self.user_id} points={self.reward_points}>"

class NGO(db.Model):
    __tablename__ = 'ngos'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    ngo_name = db.Column(db.String(150), nullable=False)
    category = db.Column(db.String(255), nullable=False)  # Comma-separated categories
    address = db.Column(db.String(255), nullable=False)
    pincode = db.Column(db.String(20), nullable=False)
    contact = db.Column(db.String(20), nullable=False)
    
    donations = db.relationship('Donation', backref='ngo', lazy=True)

    def __repr__(self):
        return f"<NGO {self.ngo_name}>"

class Donation(db.Model):
    __tablename__ = 'donations'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    donor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    item_name = db.Column(db.String(150), nullable=False)
    category = db.Column(db.String(50), nullable=False)  # Food, Clothes, etc.
    quantity = db.Column(db.String(50), nullable=False)
    description = db.Column(db.Text, nullable=True)
    image = db.Column(db.String(255), nullable=True)  # Filename
    address = db.Column(db.String(255), nullable=False)
    pincode = db.Column(db.String(20), nullable=False)
    status = db.Column(db.String(50), default='Pending Review', nullable=False)
    ngo_id = db.Column(db.Integer, db.ForeignKey('ngos.id', ondelete='SET NULL'), nullable=True)
    volunteer_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    emergency_flag = db.Column(db.Integer, default=0, nullable=False)  # 0 or 1
    rejection_reason = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'donor_id': self.donor_id,
            'item_name': self.item_name,
            'category': self.category,
            'quantity': self.quantity,
            'description': self.description or '',
            'image': self.image or '',
            'address': self.address,
            'pincode': self.pincode,
            'status': self.status,
            'ngo_id': self.ngo_id,
            'volunteer_id': self.volunteer_id,
            'emergency_flag': self.emergency_flag,
            'rejection_reason': self.rejection_reason or '',
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S') if self.created_at else ''
        }

    def __repr__(self):
        return f"<Donation {self.item_name} - {self.status}>"

class Event(db.Model):
    __tablename__ = 'events'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=False)
    date = db.Column(db.String(50), nullable=False)
    location = db.Column(db.String(150), nullable=False)
    
    participants = db.relationship('EventParticipant', backref='event', lazy=True, cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Event {self.title}>"

class EventParticipant(db.Model):
    __tablename__ = 'event_participants'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    event_id = db.Column(db.Integer, db.ForeignKey('events.id', ondelete='CASCADE'), nullable=False)
    volunteer_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    
    __table_args__ = (
        db.UniqueConstraint('event_id', 'volunteer_id', name='_event_volunteer_uc'),
    )

    def __repr__(self):
        return f"<EventParticipant event={self.event_id} volunteer={self.volunteer_id}>"

class Notification(db.Model):
    __tablename__ = 'notifications'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    message = db.Column(db.Text, nullable=False)
    type = db.Column(db.String(50), default='info', nullable=False)  # info, success, warning, emergency
    is_read = db.Column(db.Integer, default=0, nullable=False)  # 0 or 1
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'message': self.message,
            'type': self.type,
            'is_read': self.is_read,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S') if self.created_at else ''
        }

    def __repr__(self):
        return f"<Notification {self.type}: {self.message[:30]}...>"
