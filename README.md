# CivicEye — AI-Powered Smart City Issue Management Platform

CivicEye is a modern civic issue reporting and municipal management web application designed to empower citizens and civic authorities to detect, prioritize, and resolve urban infrastructure issues.

---

## 🏙️ Key Features Built

### 1. Landing Page (`/`)
- **Brand Navigation**: Responsive navbar with CivicEye logo, quick links, and dynamic auth state.
- **Hero Section**: "Building Safer, Cleaner, Smarter Cities." with primary CTA (*Report an Issue*), secondary CTA (*Explore Issues*), and a smart city interactive radar & GIS visualization.
- **Features Section**: Explaining AI-Powered Detection, Smart Severity Assessment, GPS-Based Mapping, Duplicate Complaint Detection, Transparent Resolution Tracking, and Civic Analytics.
- **How It Works**: Visual 4-step process (*Capture -> Upload -> AI Analyzes -> Track Resolution*).
- **Statistics Section**: Live demo platform counters (14,820+ reported, 12,450 resolved, 36hr avg resolution).
- **Issue Showcase**: Real-time sample incident cards with interactive click-to-modal inspection.
- **Municipal Footer**: Civic links, authorities directory, system status indicators, and open data notices.

### 2. Citizen Authentication
- **Login Page (`/login`)**: Email and password fields, show/hide password toggle, remember-me checkbox, portfolio 1-click demo autofill, and input validation.
- **Registration Page (`/register`)**: Full name, email, password, confirm password, citizen charter commitment, and automatic account registration.

### 3. Citizen Dashboard (`/dashboard`)
- **Responsive Sidebar Layout**: Dashboard, Report an Issue, My Complaints, Explore Issues, Profile, and Logout.
- **Personalized Banner**: Time-of-day greeting, citizen ward information, and quick report button.
- **Summary Metrics**: Real-time count of Total, Pending, In Progress, and Resolved issues.
- **Recent Complaints Table**: Clean table with ID, issue title, category, date, priority badge, status badge, and inspection button.
- **Live Activity Feed**: Real-time feed of AI triage classifications, repair squad dispatch alerts, and site restoration milestones.

### 4. Report an Issue (`/report`)
- **Evidence Photograph**: Drag-and-drop file upload, file validation, instant preview, remove option, and **1-click realistic demo presets** (*Pothole, Waste, Water Leak, Streetlamp*).
- **Smart Category Selection**: Road Damage, Garbage / Waste, Water Leakage, Broken Streetlight, Open Manhole, Damaged Footpath, Other.
- **AI Triage Integration**: Simulates instant computer vision classification and department routing.
- **Geolocation & GPS**: Location address input with automatic **"Use Current GPS"** coordinate generator.
- **Form Validation & Reset**: Clean field validations, error messaging, and form clearing.

### 5. My Complaints (`/my-complaints`)
- **Dual View Modes**: Switch seamlessly between **Card Grid View** and **Data Table View**.
- **Search & Filters**: Instant search by ID, keyword, or street; filter by Category and Status.
- **Sort Options**: Sort by Latest Report or Oldest Report.
- **Complaint Details Modal**: Full ticket inspection with photo lightbox, coordinates copy, AI assessment card, and an **interactive stage simulator** to test moving complaints between *Submitted*, *Under Review*, *Assigned*, *In Progress*, and *Resolved*.

### 6. Explore Citywide Issues (`/explore`)
- **Smart GIS Spatial Map View**: Cartographic city map interface with interactive geolocated incident pins.
- **Map Controls**: Layer switcher (*Standard, Satellite, Heatmap*), zoom controls, and active pin preview flyouts.
- **Category & Priority Filters**: Search and filter public tickets across municipal wards.

### 7. Profile & Civic Settings (`/profile`)
- **Citizen Credentials**: Government citizen ID (`CIV-8921-OK`), KYC verification status, and registered ward.
- **Editable Information**: Edit name, email, contact phone, ward, and address with toast confirmation.
- **Notification Preferences**: Toggles for Email alerts, SMS dispatches, and AI triage notifications.

---

## 🛠️ Technology Stack

- **React 18** (Functional components, Hooks, Context API)
- **Vite** (Next-generation lightning-fast build tool)
- **React Router v6** (Client-side routing with nested layouts)
- **Tailwind CSS** (Custom palette with deep navy `#0B192C`, soft slate `#F8FAFC`, and vibrant teal/cyan accents)
- **Lucide React** (Modern, clean icon set)

---

## 🚀 Getting Started

Install the frontend dependencies from the repository root and start the
frontend and authentication API together:

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The `dev` command starts
the Node API on port 3001, waits for its health check, and then starts Vite on
port 3000. Vite proxies API requests, including authentication and health
checks, to the Node API. The API stores accounts and complaints in the
git-ignored `.data/civiceye.json` file and adds the demo account if it is
missing without replacing existing accounts.

If the default ports are already in use, set `API_PORT` and `VITE_PORT` before
running `npm run dev`; the proxy follows `API_PORT`.

The separate FastAPI backend is optional for the frontend and authentication
flow. Its Swagger documentation is available at
[http://localhost:8000/docs](http://localhost:8000/docs); its PostgreSQL health
check requires a configured database in `backend/.env`.

The demo account is ensured on startup:

- **Email**: `alex.morgan@civicmail.org`
- **Password**: `CitySafe2024!`

New citizen registrations, profile updates, issue reports, and status changes are stored by the backend. Passwords are stored as salted scrypt hashes.

## Duplicate complaint review

When a citizen submits a complaint, the Node API checks unresolved complaints in
the same category within 100 metres. It compares normalized description words
and persists every possible match in the existing `.data/civiceye.json`
database. Matching reports are never automatically rejected, deleted, or merged.
The submitting citizen sees a comparison warning and can still continue.

Administrators can confirm or reject a match, optionally add a note, and view
prior decisions from **Duplicate Review** in the signed-in portal. Configure an
administrator email and password and, optionally, a different matching radius
before starting the app in PowerShell:

```powershell
$env:CIVICEYE_ADMIN_EMAIL = "moderator@example.org"
$env:CIVICEYE_ADMIN_PASSWORD = "choose-a-unique-password-of-12+-chars"
$env:CIVICEYE_DUPLICATE_RADIUS_METERS = "100"
npm run dev
```

Sign in with the configured admin email and password to access the review page.
The API provisions this admin account on startup and hashes the password in the
existing database. Choose an email not already used by a citizen account, and
keep the password private. The radius defaults to 100 metres; invalid
non-positive values prevent the API from starting.

## After-repair verification

Administrators can upload a repair photo from complaint details and request a
Gemini comparison with the citizen's original photo. The result is stored with
the complaint and is advisory; an administrator must review it and explicitly
approve resolution. The API rejects attempts to mark a complaint resolved
without both photos, a saved verification result, and explicit approval.

Set `GEMINI_API_KEY` in `backend/.env` (copy `backend/.env.example` as a starting
point) and restart `npm run dev`. The key stays on the server and is never sent
to the frontend. The Gemini model can return **Verified**, **Needs Attention**,
or **Unable to Verify**; missing configuration, connectivity errors, and quota
limits are reported to the administrator without generating a fallback result.
Repair photos use the existing data-URL storage in `.data/civiceye.json` and are
limited to JPG, PNG, or WebP files up to 10 MB.

Run the automated duplicate detection and API persistence tests with:

```powershell
npm test
```

To create a production build:

```bash
npm run build
```

---

## 👤 Demo Citizen Credentials

- **Email**: `alex.morgan@civicmail.org`
- **Password**: `CitySafe2024!`
- *(A 1-click "Auto-fill Demo" button is available on the Login screen)*
