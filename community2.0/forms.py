from flask_wtf import FlaskForm
from wtforms import StringField, PasswordField, SelectField, TextAreaField, IntegerField, FileField
from wtforms.validators import DataRequired, Email, Length, Optional, EqualTo, Regexp

class LoginForm(FlaskForm):
    email = StringField('Email Address', validators=[
        DataRequired(message="Email is required."),
        Email(message="Invalid email address format.")
    ])
    password = PasswordField('Password', validators=[
        DataRequired(message="Password is required.")
    ])

class RegisterForm(FlaskForm):
    name = StringField('Full Name', validators=[
        DataRequired(message="Name is required."),
        Length(min=2, max=100, message="Name must be between 2 and 100 characters.")
    ])
    email = StringField('Email Address', validators=[
        DataRequired(message="Email is required."),
        Email(message="Invalid email address format.")
    ])
    role = SelectField('Role', choices=[('donor', 'Donor'), ('volunteer', 'Volunteer')], validators=[
        DataRequired(message="Role is required.")
    ])
    password = PasswordField('Password', validators=[
        DataRequired(message="Password is required."),
        Length(min=6, message="Password must be at least 6 characters long.")
    ])

class DonationForm(FlaskForm):
    item_name = StringField('Item Name', validators=[
        DataRequired(message="Item name is required."),
        Length(max=150, message="Item name is too long.")
    ])
    category = SelectField('Category', choices=[
        ('Food', 'Food'),
        ('Clothes', 'Clothes'),
        ('Books', 'Books'),
        ('Medicine', 'Medicine'),
        ('Electronics', 'Electronics'),
        ('Furniture', 'Furniture'),
        ('Other', 'Other')
    ], validators=[DataRequired(message="Category is required.")])
    quantity = StringField('Quantity', validators=[
        DataRequired(message="Quantity description is required."),
        Length(max=50)
    ])
    description = TextAreaField('Description', validators=[Optional()])
    address = StringField('Pickup Address', validators=[
        DataRequired(message="Pickup address is required."),
        Length(max=255)
    ])
    pincode = StringField('Pincode', validators=[
        DataRequired(message="Pincode is required."),
        Length(min=5, max=10, message="Pincode must be between 5 and 10 characters."),
        Regexp(r'^\d+$', message="Pincode must contain numbers only.")
    ])
    emergency_flag = IntegerField('Emergency Flag', default=0, validators=[Optional()])
    ngo_id = IntegerField('NGO ID', validators=[Optional()])

class NGOForm(FlaskForm):
    ngo_name = StringField('NGO Name', validators=[
        DataRequired(message="NGO name is required."),
        Length(max=150)
    ])
    category = StringField('Supported Categories', validators=[
        DataRequired(message="Categories are required. Enter as comma-separated values.")
    ])
    address = StringField('Address', validators=[
        DataRequired(message="Address is required."),
        Length(max=255)
    ])
    pincode = StringField('Pincode', validators=[
        DataRequired(message="Pincode is required."),
        Length(min=5, max=10),
        Regexp(r'^\d+$', message="Pincode must contain numbers only.")
    ])
    contact = StringField('Contact Number', validators=[
        DataRequired(message="Contact number is required."),
        Length(max=20)
    ])

class EventForm(FlaskForm):
    title = StringField('Event Title', validators=[
        DataRequired(message="Event title is required."),
        Length(max=150)
    ])
    description = TextAreaField('Description', validators=[
        DataRequired(message="Description is required.")
    ])
    date = StringField('Date', validators=[
        DataRequired(message="Date is required (YYYY-MM-DD format)."),
        Regexp(r'^\d{4}-\d{2}-\d{2}$', message="Date must be in YYYY-MM-DD format.")
    ])
    location = StringField('Location', validators=[
        DataRequired(message="Location is required."),
        Length(max=150)
    ])
