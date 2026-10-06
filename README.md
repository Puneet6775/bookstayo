# bookstayo

# StayFlow & BookStayo - Enterprise Multi-Tenant Hotel Booking CRM & PMS

Comprehensive Hotel Property Management System (PMS) and CRM built with React, Vite, Node.js, Express, MongoDB Atlas, and BookStayo API integration.

## 🏨 Key Features
- **Multi-Tenant & Multi-Property Architecture:** Hotel-specific scoping with a single global Superadmin Owner (👑) and dedicated Supreme Hotel Admins (🛡️).
- **Role-Based Access Control (RBAC):** Granular permission matrices for Management, Front Desk, Housekeeping, Accounts, and Maintenance.
- **Editable GST Invoices & Billing:** Hotel-wise tax invoices with SAC codes, CGST/SGST breakdown, Razorpay integration, and automated folio balancing.
- **Dynamic Dashboard & Operations:** Live occupancy metrics, arrivals/departures, room management, and maintenance dispatch.
- **Global Search Overlay:** Quick keyboard-accessible search across bookings, guests, rooms, and invoices.
- **Direct Profile Image Upload:** Drag-and-drop or browse image upload supporting JPG, PNG, WEBP up to 5MB stored directly in MongoDB Atlas.

## 🔑 Default Credentials

| Role Symbol | Role Title | Email | Password | Property Scope |
|---|---|---|---|---|
| **👑** | **Superadmin Owner** | `owner@stayflow.com`<br>*(alias: `admin@bookstayo.com`)* | `admin123` | Global Group Overview |
| **🛡️** | **Supreme Hotel Admin** *(Grand Horizon)* | `horizon.admin@stayflow.com` | `admin123` | Grand Horizon (Hotel #1) |
| **👤** | **Front Desk Staff** *(Grand Horizon)* | `staff.frontdesk@stayflow.com` | `staff123` | Grand Horizon (Hotel #1) |
| **🛡️** | **Supreme Hotel Admin** *(Oceanfront Bliss)* | `bliss.admin@stayflow.com` | `admin123` | Oceanfront Bliss (Hotel #2) |
| **👤** | **Front Desk Staff** *(Oceanfront Bliss)* | `bliss.staff@stayflow.com` | `staff123` | Oceanfront Bliss (Hotel #2) |

## 🚀 Getting Started

### 1. Install Dependencies
```bash
# Server dependencies
cd server && npm install

# Client dependencies
cd ../client && npm install
```

### 2. Run Locally
```bash
# Start backend API (http://localhost:5000)
cd server && npm run dev

# Start frontend client (http://localhost:5173)
cd client && npm run dev
```
