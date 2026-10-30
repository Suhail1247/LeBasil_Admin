# PERFUMERY OS — Full MERN Starter ERP

A production-oriented MERN starter for a perfume manufacturing / R&D operation.

## Stack
- Frontend: React 19, Vite, Material UI, React Router, Axios
- Backend: Node.js, Express, MongoDB, Mongoose
- Authentication: JWT + bcrypt
- Role-based Accounts: admin, manager, staff, viewer
- Responsive dashboard + sidebar
- Generic CRUD APIs for core ERP modules
- Formula versioning, production batches, evaluations, finance, documents and experiments

## Run

### Backend
```bash
cd server
cp .env.example .env
npm install
npm run dev
```

### Frontend
```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173

MongoDB default:
mongodb://127.0.0.1:27017/perfumery_os

The first registered user becomes `admin`. Later registrations become `staff`.

## Important
This is a complete working foundation, not merely a UI mockup. The database entities and CRUD routes are included so the system can be extended into a full ERP.

For production:
- use MongoDB Atlas
- set a strong JWT_SECRET
- add object storage for documents
- add audit logging
- add backups
- add server-side validation for every business workflow
- configure HTTPS and secure cookies/token storage
