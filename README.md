# MIET College ERP (Enterprise Resource Planning)

A professional, feature-rich Enterprise Resource Planning (ERP) system tailored for MIET Engineering College. This system manages students, faculty, academic departments, examinations, and official documentation with high precision.

---

## 🚀 Key Features

- **Admin & Faculty Portals:** Comprehensive dashboards for managing academic performance and records.
- **Advanced Grade Sheets:** Generation of pixel-perfect, data-only PDF overlays for pre-printed physical certificates.
- **Automated Attendance:** Daily attendance tracking with automated HOD notifications for non-submission.
- **Examination Management:** Hall allocations, seat mapping, and marks entry (CIA & End Semester).
- **Professional PDF Generation:** Dynamic generation of Hall Tickets, Grade Sheets, and various academic reports.
- **PostgreSQL Database:** Scalable and robust data storage with Prisma ORM.

---

## 🛠️ Technology Stack

- **Frontend:** React.js, Vite, TailwindCSS (Modern, Responsive UI)
- **Backend:** Node.js, Express.js (High-performance API)
- **Database:** PostgreSQL (using Prisma ORM for robust migrations)
- **Reporting:** PDFKit (Absolute positioning for certificate printing)

---

## 📋 Installation & Setup

### Prerequisites
- Node.js (v18+)
- PostgreSQL (v16+)
- Git

### 1. Database Setup
1. Create a database in PostgreSQL (e.g., `miet_erp`).
2. Update the `server/.env` file with your connection string.

### 2. Server Setup
```bash
cd server
npm install
npx prisma db push
npm run dev
```

### 3. Client Setup
```bash
cd client
npm install
npm run dev
```

---

## 🐳 Deployment & Database
This system was recently migrated from **SQLite** to **PostgreSQL** to support high-concurrent academic operations and larger data volumes.

**Created by Antigravity AI for MIET Engineering College.**
