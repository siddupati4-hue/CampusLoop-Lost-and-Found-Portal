# CampusLoop — Campus Lost and Found Portal

An individual full-stack Web Technology project built with HTML5, CSS3, JavaScript ES6+, Node.js, Express.js and MongoDB.

## Features

- Student registration, login and logout using JWT authentication.
- Public lost/found listings with keyword, category, campus-location and listing-type filters.
- **Additional feature: date sorting** (newest first / oldest first).
- Create, view, update and delete item reports.
- Submit claims with an explanation and contact details.
- Listing owners and administrators can approve or reject claims.
- Student dashboard for personal listings, submitted claims and received claims.
- Admin dashboard with counts for users, listings, lost/found reports, pending claims and recovered items.
- Responsive interface for desktop and mobile.
- Seed script inserts 10 sample item records and creates an administrator account.
- Postman collection included in `postman/CampusLoop-API.postman_collection.json`.

## Requirements

- Node.js 20 or later
- npm
- MongoDB local server or MongoDB Atlas database

## Run locally

1. Open this folder in VS Code.
2. Open a terminal in the project folder and install packages:

   ```bash
   npm install
   ```

3. Copy `.env.example` to a new file named `.env`.
4. Update `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. Use a long, private JWT secret and a strong administrator password. Never upload `.env` to GitHub.
5. Start MongoDB locally, or create a MongoDB Atlas database and paste its connection string into `MONGODB_URI`.
6. Insert the administrator account and 10 sample listings:

   ```bash
   npm run seed
   ```

7. Start the app:

   ```bash
   npm run dev
   ```

8. Open `http://localhost:3000` in your browser.

For a normal start without auto-reload, run `npm start`.

## Administrator login

The administrator email and password are the values you set as `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your local `.env` file. The seed script creates/updates that account with the `admin` role. Do not share the password or commit the `.env` file.

## API overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Register a student |
| POST | `/api/auth/login` | Public | Log in |
| GET | `/api/auth/me` | Login | Current user |
| GET | `/api/items` | Public | List/search/filter/sort items |
| POST | `/api/items` | Login | Create an item report |
| GET | `/api/items/:id` | Public | Get one item |
| PUT | `/api/items/:id` | Owner/Admin | Update a listing |
| DELETE | `/api/items/:id` | Owner/Admin | Delete a listing |
| POST | `/api/claims` | Login | Submit a claim |
| GET | `/api/claims/mine` | Login | Claims submitted by you |
| GET | `/api/claims/received` | Login | Claims on your listings (all claims for admin) |
| PATCH | `/api/claims/:id/review` | Owner/Admin | Approve or reject a claim |
| GET | `/api/admin/stats` | Admin | Dashboard statistics |
| GET | `/api/admin/users` | Admin | List users |

For protected endpoints, send `Authorization: Bearer YOUR_JWT_TOKEN`.

## Postman testing

1. Import `postman/CampusLoop-API.postman_collection.json` into Postman.
2. Set the collection variables `baseUrl` (default `http://localhost:3000`), `studentEmail`, `studentPassword`, `studentName`, `adminEmail` and `adminPassword`.
3. Run requests in order. Register/login requests save the student/admin token. The item list request saves a sample item ID; the create item request saves your own item ID; the claim request saves the claim ID.
4. In the collection, use the **Student Token** requests for student routes and **Admin Token** requests for administrator routes.
5. Save screenshots of successful responses and the negative unauthorized/invalid-input tests for the project report.

The Postman collection contains more than the required eight scenarios. Run them against your own database and record the actual result; do not claim a test passed unless you executed it.

## Deployment outline

The Express server also serves the frontend from `public/`, so one Node.js web service can host the complete app.

1. Push this folder to your own GitHub repository.
2. Create a managed MongoDB database and configure its network access and database user.
3. Create a Node.js web service on a cloud host approved by your instructor, connected to your GitHub repository.
4. Set the start command to `npm start` and add environment variables from `.env.example` in the hosting dashboard. Set `MONGODB_URI` to your hosted database URI and use a new strong `JWT_SECRET`.
5. Run `npm run seed` once against the hosted database (or run it from a trusted local terminal with the production `MONGODB_URI`) to create admin/sample data.
6. Open the deployed URL and verify registration, login, listings, claims and admin functions. Keep the final URL for Google Classroom.

Check your instructor's approved hosting list before choosing a provider. Some free hosting plans may sleep when idle, and local filesystem storage may be temporary; this project stores optional images as public URLs rather than local uploads.

## Security and academic notes

- Passwords are hashed with bcrypt; raw passwords are not stored.
- JWTs protect private API routes; listing ownership and admin role are checked on updates and claim reviews.
- `helmet` adds HTTP security headers and authentication routes are rate-limited.
- Keep secrets in environment variables. Do not publish `.env` or real student contact data.
- This is a starter implementation. Review, run and understand every module, personalise the UI and report, and disclose AI assistance as required by your course. The project is individual; do not submit work you cannot explain.
