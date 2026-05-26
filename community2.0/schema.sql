-- SQLite Database Schema

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('donor', 'volunteer', 'admin'))
);

CREATE TABLE IF NOT EXISTS ngos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ngo_name TEXT NOT NULL,
    category TEXT NOT NULL, -- Comma-separated list of supported categories (e.g. "Food,Clothes,Medicine")
    address TEXT NOT NULL,
    pincode TEXT NOT NULL,
    contact TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL,
    availability INTEGER DEFAULT 1 CHECK(availability IN (0, 1)),
    reward_points INTEGER DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS donations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donor_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('Food', 'Clothes', 'Books', 'Medicine', 'Electronics', 'Furniture', 'Other')),
    quantity TEXT NOT NULL,
    description TEXT,
    image TEXT, -- Filename of uploaded image
    address TEXT NOT NULL,
    pincode TEXT NOT NULL,
    status TEXT DEFAULT 'Pending Review' CHECK(status IN ('Pending Review', 'Accepted', 'Volunteer Assigned', 'Picked Up', 'Delivered', 'Rejected')),
    ngo_id INTEGER,
    volunteer_id INTEGER, -- User ID of assigned volunteer
    emergency_flag INTEGER DEFAULT 0 CHECK(emergency_flag IN (0, 1)),
    rejection_reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(donor_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(ngo_id) REFERENCES ngos(id) ON DELETE SET NULL,
    FOREIGN KEY(volunteer_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    location TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    volunteer_id INTEGER NOT NULL, -- User ID of volunteer
    FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY(volunteer_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(event_id, volunteer_id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info' CHECK(type IN ('info', 'success', 'warning', 'emergency')),
    is_read INTEGER DEFAULT 0 CHECK(is_read IN (0, 1)),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
