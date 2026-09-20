# Bevarah Solutions Website & Admin Portal - Complete Guide

This document provides a comprehensive walkthrough of the **Bevarah Solutions Private Limited** web application: how to run it, how to build it for production, its architecture, database setup, and how each feature operates.

---

## 1. Quick Start Guide (How to Start Locally)

The project is configured as a modern TypeScript + React + Vite single-page application within a pnpm workspace.

### Prerequisites
- **Node.js**: v18 or higher (v20+ recommended)
- **pnpm**: v9+ (or `npm` / `npx`)

### Option A: Running from the Root Workspace
```bash
# 1. Install dependencies
pnpm install

# 2. Start development server
pnpm run dev
```

### Option B: Running Directly inside the App Directory
```bash
cd artifacts/bevarah-solutions

# 1. Install dependencies
npm install

# 2. Start Vite development server
npm run dev
```

The application will be served locally at:
👉 **`http://localhost:5173`** (or `http://0.0.0.0:5173`)

---

## 2. Production Build (How to Build & Preview)

### Building the Project
To compile TypeScript, optimize CSS, and bundle assets with Rollup/Vite:

```bash
# Run from root
pnpm run build

# Or directly in artifacts/bevarah-solutions
cd artifacts/bevarah-solutions
npm run build
```

- Output directory: `artifacts/bevarah-solutions/dist/public/`
- Contains: minified HTML, optimized CSS chunks, bundled JS chunks, and compressed brand assets.

### Previewing the Production Build
To test the built production bundle locally with a static server:
```bash
cd artifacts/bevarah-solutions
npm run serve
# Or
npx vite preview --host 0.0.0.0
```

---

## 3. Architecture & Project Structure

```
Bevarah-Solutions-Website/
├── artifacts/
│   └── bevarah-solutions/
│       ├── dist/                       # Production build output
│       ├── src/
│       │   ├── assets/                 # Company logo and static media
│       │   ├── components/             # Reusable UI components
│       │   │   ├── LiveMousePointer.tsx # Smooth glowing interactive cursor halo
│       │   │   ├── ui/                 # Radix-based UI primitives
│       │   │   └── error-boundary.tsx  # React runtime error catcher
│       │   ├── data/
│       │   │   └── certificates.ts     # Verified certificates repository & mock records
│       │   ├── lib/
│       │   │   ├── supabase.ts         # Supabase client credentials & connection
│       │   │   ├── internshipsStorage.ts# Internship tracks state & DB management
│       │   │   ├── idbStorage.ts       # IndexedDB storage for offline & large file caching
│       │   │   ├── recycleBinStorage.ts# Soft-delete, archive & restore service
│       │   │   └── utils.ts            # Classnames and formatting helpers
│       │   ├── pages/
│       │   │   ├── admin.tsx           # Complete Admin Panel (Applications, Tracks, Docs, Users, Bin)
│       │   │   ├── verify.tsx          # Public Certificate & Credential Verification Portal
│       │   │   └── not-found.tsx       # 404 error page
│       │   ├── App.tsx                 # Public corporate website & routing (Home, About, Tracks, Courses, Contact)
│       │   ├── main.tsx                # React DOM entry point
│       │   └── index.css               # Global theme tokens, typography, and animations
│       ├── package.json
│       ├── tsconfig.json
│       └── vite.config.ts
├── supabase_schema.sql                 # Complete Supabase PostgreSQL schema script
└── package.json
```

---

## 4. Application Routes & How Each Part Works

### 1. Main Corporate Website (`/`)
- **File**: [`src/App.tsx`](file:///c:/Uday/Bevarah-Solutions-Website/artifacts/bevarah-solutions/src/App.tsx)
- **Sections**:
  1. **Header / Navbar**: Smooth sticky header with responsive mobile drawer and live navigation links.
  2. **Hero Section**: High-impact branding for *Bevarah Solutions Private Limited*, highlighting Technology, Training, and Industry Internships.
  3. **About Section**: Company background, mission, practical learning approach, and industry alignment.
  4. **Internship Programs**: Dynamically rendered internship cards loaded from Supabase/Storage. Users can view full curriculums and submit applications.
  5. **Courses & Skill Training**: Structured modules for Full Stack, Cloud/DevOps, AI/Data Science, and Cybersecurity.
  6. **Application Modal**: Candidates apply with contact details, college information, domain selection, and resume uploads (saved to Supabase storage bucket `resumes`).
  7. **Contact Section**: Inquiries, official addresses, Google Map embeds, and corporate email links.
  8. **Live Mouse Pointer**: An interactive gradient cursor halo that responds dynamically to mouse movement.

### 2. Public Certificate Verification Portal (`/verify`)
- **File**: [`src/pages/verify.tsx`](file:///c:/Uday/Bevarah-Solutions-Website/artifacts/bevarah-solutions/src/pages/verify.tsx)
- **Features**:
  - Allows employers, students, and institutions to verify credentials using a unique Certificate ID (e.g., `BSPL-2025-FS01`).
  - Fetches credentials directly from the `certificates` table in Supabase.
  - Displays tamper-proof details: Candidate Name, Program, Track, Issue Date, Grade, Verification Hash, and Status.
  - Transparent official logo with print-friendly layout.

### 3. Super Admin Portal (`/admin`)
- **File**: [`src/pages/admin.tsx`](file:///c:/Uday/Bevarah-Solutions-Website/artifacts/bevarah-solutions/src/pages/admin.tsx)
- **Authentication**:
  - Requires sign-in with administrative credentials.
  - Default credentials (set via `supabase_password_migration.sql` — no passwords stored in code):
    - **Username**: `admin` (Super Admin)
    - **Username**: `bevarah` (Admin)
    - Passwords are stored as PBKDF2-SHA256 hashes in Supabase only. Contact your system administrator to obtain initial credentials or reset via the Supabase SQL editor using `supabase_password_migration.sql`.
- **Tabs & Capabilities**:
  1. **Internship Applications**: View candidate submissions, search/filter by track, view uploaded resumes, or delete records to the Recycle Bin.
  2. **Manage Internships**: Create, edit, pause, activate, or remove internship offerings shown on the live website.
  3. **Verified Certificates**: Inspect and verify active digital credentials.
  4. **Admin Users**: Manage administrative staff, create new users, modify access roles (`super_admin` vs `admin`), or update passwords.
  5. **Uploaded Documents**: Single PDF/Word upload or bulk Excel/CSV import with automatic unique `BHS` ID generation (e.g. `BHS20260918123000`). Features an in-browser PDF/image preview modal and direct downloads.
  6. **Recycle Bin**: Unified archive for all soft-deleted items (applications, documents, tracks, admin users) with 1-click **Restore** or **Permanent Deletion**.

---

## 5. Database Schema & Supabase Setup

The website connects to Supabase PostgreSQL using the client initialized in [`src/lib/supabase.ts`](file:///c:/Uday/Bevarah-Solutions-Website/artifacts/bevarah-solutions/src/lib/supabase.ts).

### The 6 Database Tables
| Table | Description |
| :--- | :--- |
| **`certificates`** | Verified student credentials with verification hashes. |
| **`internship_applications`** | Candidate application forms with attached resume references. |
| **`uploaded_documents`** | Documents, offer letters, and bulk Excel imported records with `BHS` IDs. |
| **`internships`** | Dynamic internship catalog displayed on the corporate website. |
| **`admin_users`** | Authorized admin logins with roles and bcrypt/hashed credentials. |
| **`recycle_bin`** | Complete JSON snapshots of deleted records with restore capability. |

### Supabase Storage Buckets
- **`resumes`**: Public bucket for candidate uploaded resumes.
- **`documents`**: Public bucket for administrator uploaded PDFs, Word, and Excel files.

### 1-Time Setup in Supabase
1. Open the [Supabase SQL Editor](https://supabase.com/dashboard/project/xvkxieibogajqfkiqfnz/sql/new).
2. Copy the full script from [`supabase_schema.sql`](file:///c:/Uday/Bevarah-Solutions-Website/supabase_schema.sql) (or click **"View SQL Script"** in the Admin Panel).
3. Paste and click **"Run"**.
4. In the Admin Panel, click **"Sync to Supabase"** to sync any local records into the cloud database.

---

## 6. How Data Persistence Works (Dual-Storage Engine)

To guarantee 100% uptime and prevent data loss:
1. **Primary**: Data is written directly to Supabase PostgreSQL via the `@supabase/supabase-js` client.
2. **Fallback / Local Offline Cache**: If network connectivity drops or tables have not yet been migrated in Supabase:
   - Applications and admin users fall back to `localStorage`.
   - Large files and document buffers fall back to `IndexedDB` via `idbStorage.ts`.
   - Recycle Bin items fall back to `localStorage` (`bevarah_recycle_bin`).
3. **Auto-Recovery**: As soon as Supabase connects, the Admin Panel detects the connection and syncs data to the cloud.
