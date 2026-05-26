# Community Help & Donation Platform (UnityHelp)

UnityHelp is a full-stack, connected web application built for a real-world NGO donation ecosystem. It unites Donors, Volunteer Riders, and NGO Administrators under a centralized database system with real-time status syncing, dynamic local matching, and secure QR-code-verified deliveries.

This project has been refactored to use **production-grade Flask extensions** (`Flask-SQLAlchemy`, `Flask-Login`, `Flask-WTF`, `python-dotenv`) for modular configurations, session protection, secure password hashing, dynamic error handlers, and automated database seeding on first startup.

---

## 🌟 Features

*   **Donor Portal**: Log in, submit items for donation with quantity and address details, upload item photographs, receive live status timelines, view dynamically suggested matching NGOs by location (pincode) or category, and accumulate donor level badges (First Donor, Helping Hand, Top Philanthropist).
*   **Volunteer Portal**: Toggle online availability, accept pending delivery requests nearby, inspect pickup/dropoff points, confirm pickups with image upload, participate in charity drives, check reward balances, and verify drops securely via a scan verification engine.
*   **Admin/NGO Dashboard**: A powerful administrative tower to monitor all donations, audit uploaded images, approve or reject items with feedback notes, assign volunteers to deliveries, record new partnered NGOs, schedule charity drives, and check volunteer leaderboards.
*   **Centralized REST API Architecture**: Standardized endpoints grouped by namespace `/api/auth/`, `/api/donations/`, `/api/volunteers/`, `/api/ngos/`, `/api/events/`, and `/api/notifications/` with seamless backward-compatibility.
*   **QR Verification System**: Generates custom secure validation tokens mapped into QR graphics in `/static/qrcodes/` and checks scans dynamically using database verification, awarding volunteers `100 reward points` on success.
*   **Glassmorphic Design Aesthetics**: Sleek startup-grade responsive layout using custom HSL colors, beautiful gradients, sidebar dashboards, animated activity counters, interactive timeline milestones, and notifications alerts.
*   **Modern Error Handling**: Beautifully styled custom pages for `404 Not Found`, `500 Server Error`, and `403 Access Denied`.

---

## 📂 Project Structure

```text
/community2.0
  ├── .env                   <- Local configuration keys (loaded via python-dotenv)
  ├── .env.example           <- Example environment configuration template
  ├── app.py                 <- Entry point (starts server, registers error pages, auto-seeds database)
  ├── config.py              <- Application-level configuration loader
  ├── models.py              <- SQLAlchemy relational database models
  ├── forms.py               <- Flask-WTF secure validation forms
  ├── requirements.txt       <- Package dependencies list
  ├── database.db            <- SQLite database (generated and seeded automatically on first run)
  ├── static/
  │   ├── css/
  │   │   └── style.css      <- Glassmorphism visual rulesets and responsive grids
  │   ├── js/
  │   │   ├── main.js        <- Global counters and Toast notification trigger
  │   │   ├── donor.js       <- Donor requests and NGO match controllers
  │   │   ├── volunteer.js   <- Delivery updates, event participation and scanning logic
  │   │   └── admin.js       <- Approval pipelines and NGO/Event CRUD handlers
  │   ├── uploads/           <- Storage for donation pictures and pickup proof images
  │   └── qrcodes/           <- Storage for generated delivery verification QR codes
  └── templates/
      ├── base.html          <- Core page layout, nav headers, alerts, and script bindings
      ├── index.html         <- Platform homepage (features counters, contact forms, active campaigns)
      ├── login.html         <- Glassmorphic account login
      ├── register.html      <- Account sign-up (Donor or Volunteer)
      ├── donor.html         <- Donor Portal dashboard
      ├── volunteer.html     <- Volunteer Portal dashboard
      ├── admin.html         <- NGO Admin Portal dashboard
      └── errors/            <- Glassmorphic error pages
          ├── 404.html       <- Page Not Found
          ├── 500.html       <- Internal Server Error
          └── unauthorized.html <- Access Denied
```

---

## 🔑 Demo Credentials

On initial startup, UnityHelp automatically creates the database file (`database.db`) and seeds it with default users:

1.  **NGO Administrator Portal**:
    *   **Email**: `admin@unityhelp.com`
    *   **Password**: `admin123`
2.  **Volunteer Portal**:
    *   **Email**: `volunteer@unityhelp.com`
    *   **Password**: `volunteer123`
3.  **Donor Portal**:
    *   **Email**: `donor@unityhelp.com`
    *   **Password**: `donor123`

---

## 🛠️ Installation & Setup Guide

### 1. Prerequisites
Ensure you have **Python 3.8+** and **pip** installed on your system.

### 2. Copy the Configuration
Create a local configuration file from our example template:
*   On Windows (PowerShell):
    ```powershell
    Copy-Item .env.example .env
    ```
*   On macOS/Linux:
    ```bash
    cp .env.example .env
    ```

Open the newly created `.env` file to customize your `SECRET_KEY` if desired.

### 3. Install Package Dependencies
Navigate your command line terminal to the `/community2.0` project folder and run:
```bash
pip install -r requirements.txt
```

This installs the necessary frameworks:
*   `Flask` & `Flask-SQLAlchemy` (Server routing and ORM mapping)
*   `Flask-Login` (Session security and authorization tracking)
*   `Flask-WTF` (Form parsing and input validation helper)
*   `python-dotenv` (Variable loading from `.env`)
*   `qrcode` & `Pillow` (Verification QR code rendering engines)

---

## 🚀 Running the Server

Start the application using:
```bash
python app.py
```

The database `database.db` will initialize, seed tables automatically, and the dev server will boot:
*   Local Address: **`http://127.0.0.1:5000`**

---

## 🔁 Complete Walkthrough of the Ecosystem

1.  **Submit a Donation**:
    *   Log in as a **Donor** (`donor@unityhelp.com` / `donor123`).
    *   Open the dashboard and submit a new donation request.
    *   Type a target pincode (e.g. `110001` or `110025`). Watch the **NGO Recommendation System** match and sort nearby NGOs instantly! Choose a suggested NGO and submit.
2.  **NGO Admin Approval**:
    *   Log in as the **Admin** (`admin@unityhelp.com` / `admin123`).
    *   Observe the active dashboard update the totals.
    *   Find the new pending request in the donations list, review details, and click **Approve**. Select a nearby volunteer (e.g. **David Volunteer**) to assign pickup.
3.  **Volunteer Collection**:
    *   Log in as the **Volunteer** (`volunteer@unityhelp.com` / `volunteer123`).
    *   Ensure availability is switched to **Online**.
    *   Go to "Assigned tasks" to find the pickup. Click **Mark Picked Up** and upload a mockup confirmation photo.
4.  **Confirm Secure Delivery**:
    *   The donor will see the progress bar transition instantly to "Picked Up" on their panel. Click the progress card to download the unique delivery **verification QR code**.
    *   Return to the volunteer panel. Click **Complete Delivery** and upload the downloaded QR code image, or click **Simulate Scan** to confirm dropoff instantly.
    *   The system scans the code, updates the status to **Delivered**, and awards the volunteer **100 reward points**.

---

## 📑 Core API Endpoint Overview

All routes accept request payloads and communicate dynamically:

| Namespace | Endpoint | Method | Role Allowed | Description |
| :--- | :--- | :---: | :---: | :--- |
| **/api/auth/** | `/api/auth/register` | `POST` | Public | Register a new user |
| | `/api/auth/login` | `POST` | Public | Log in user and establish session |
| | `/api/auth/me` | `GET` | Authenticated | Inspect the currently active user profile |
| **/api/donations/** | `/api/donor/donations` | `GET`/`POST` | `donor` | View and create donation records |
| | `/api/donor/donations/<id>/repost` | `POST` | `donor` | Re-index previous items as new requests |
| | `/api/donor/recommend-ngos` | `GET` | `donor` | Fetch location-compatible NGOs |
| | `/api/admin/donations` | `GET` | `admin` | Fetch all historical donations |
| | `/api/admin/donations/<id>/approve` | `POST` | `admin` | Approve items and map partnered NGOs |
| | `/api/admin/donations/<id>/reject` | `POST` | `admin` | Reject donation with rejection reason |
| | `/api/donations/<id>/qr` | `GET` | Authenticated | Generate and return validation QR codes |
| | `/api/donations/<id>/verify-qr` | `POST` | `volunteer` | Verify QR token and mark dropoff complete |
| **/api/volunteers/** | `/api/volunteer/profile` | `GET` | `volunteer` | Get stats and online indicators |
| | `/api/volunteer/toggle-availability`| `POST` | `volunteer` | Toggle availability status (Active/Offline) |
| | `/api/volunteer/tasks` | `GET` | `volunteer` | Fetch assigned tasks and unclaimed pools |
| | `/api/volunteer/tasks/<id>/accept`| `POST` | `volunteer` | Accept a donation pickup assignment |
| | `/api/volunteer/tasks/<id>/update-status`| `POST` | `volunteer` | Set status to 'Picked Up' with photo uploads |
| | `/api/admin/volunteers` | `GET` | `admin` | View all registered volunteers |
| **/api/ngos/** | `/api/admin/ngos` | `GET`/`POST` | `admin` | Fetch/Register partnered NGOs |
| | `/api/admin/ngos/<id>` | `PUT`/`DELETE`| `admin` | Modify or remove NGO listings |
| **/api/events/** | `/api/admin/events` | `GET`/`POST` | `admin` | View/Create charity drive events |
| | `/api/admin/events/<id>` | `PUT`/`DELETE`| `admin` | Modify or cancel drive details |
| | `/api/volunteer/events` | `GET` | `volunteer` | Inspect events lists and registration status |
| | `/api/volunteer/events/<id>/join`| `POST` | `volunteer` | Join an event and accumulate 50 reward points |
| **/api/notifications/**| `/api/notifications` | `GET` | Authenticated | View the 10 most recent dashboard alerts |
| | `/api/notifications/read` | `POST` | Authenticated | Dismiss all active notifications |

---

## 🛠️ Troubleshooting & Debugging

1.  **Database Connection Issues**:
    *   Verify the `DATABASE_URL` format inside `.env`. The default SQLite connection format is `sqlite:///database.db`.
2.  **Upload Permissions or Errors**:
    *   If you see errors about directories, ensure `static/uploads` and `static/qrcodes` are present. On startup, Flask creates them automatically.
3.  **Authentication Redirect Loops**:
    *   If redirected repeatedly to the login screen, clear browser cookies to reset old or conflict sessions.

---

## 🔮 Future Enhancements

*   **Live Map Tracking**: Integrate Google Maps or Leaflet API to trace real-world coordinates and route routes for volunteers.
*   **Push Notifications**: Introduce WebSockets (Flask-SocketIO) for immediate chat communication and live notification alerts across dashboards.
*   **Third-Party Payments**: Incorporate Stripe or PayPal portals to accept direct financial donations for NGOs.
