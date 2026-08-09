# StayScape

**Discover places worth staying.**

StayScape is a full-stack travel and accommodation discovery platform built with Node.js, Express, MongoDB/Mongoose and EJS. It started as a CRUD listing project and has been upgraded into a portfolio-ready application with authentication, authorization, reviews, favorites, search, filtering, pagination, image galleries, maps and production hardening.

## Highlights

- Responsive editorial-style travel UI
- User signup/login/logout with secure password hashing
- Database-backed sessions with HttpOnly cookies
- Owner-only listing management
- Search, category filters, price filters, sorting and pagination
- Saved stays / favorites
- Reviews with 1–5 star ratings and ownership controls
- Multiple listing images via Cloudinary, with URL-image fallback
- Listing image gallery
- Interactive Leaflet + OpenStreetMap maps
- Destination geocoding through Nominatim
- Helmet security headers, rate limiting, request IDs and compression
- CSRF protection for authenticated state-changing requests
- Production-safe error responses
- `/health` deployment endpoint
- Automated Node.js test suite and project smoke tests
- Render deployment blueprint and Dockerfile
- Simple developer profile for Kunal Sonawane

## Tech stack

**Frontend:** EJS, HTML5, CSS3, Leaflet

**Backend:** Node.js, Express.js

**Database:** MongoDB, Mongoose

**Authentication:** custom database-backed sessions, Node.js crypto/scrypt

**Storage:** Cloudinary for direct image uploads; remote image URLs are also supported

**Security:** Helmet, rate limiting, CSRF tokens, secure cookies, input validation/sanitization

## Local setup

1. Clone or extract the project.
2. Copy `.env.example` to `.env`.
3. Add your MongoDB Atlas connection string and a strong `SESSION_SECRET`.
4. Optional: add Cloudinary credentials for direct image uploads.
5. Install dependencies:

```bash
npm install
```

6. Seed the sample stays:

```bash
npm run seed
```

7. Start the application:

```bash
npm start
```

Open `http://localhost:8080`.

## Cloudinary setup

Direct file uploads require these environment variables:

```env
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
CLOUDINARY_FOLDER=stayscape/listings
```

If these are not configured, users can still publish a listing using a normal HTTPS image URL.

## MongoDB Atlas

Use a database name such as `stayscape` in your Atlas connection string:

```env
MONGO_URL=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/stayscape?retryWrites=true&w=majority
```

Never commit `.env` or database credentials.

## Testing

Run syntax checks:

```bash
npm run check
```

Run tests:

```bash
npm test
```

## Production deployment

The repository includes `render.yaml` for Render and a production `Dockerfile`.

For Render, configure `MONGO_URL`, `SESSION_SECRET` and the optional Cloudinary credentials as environment variables. The platform can use `/health` as the health check.

## Architecture and routes

See:

- `docs/ARCHITECTURE.md`
- `docs/API.md`

## Developer

Built by **Kunal Sonawane**, Full Stack Developer, Pune, Maharashtra, India.

- GitHub: https://github.com/kunal-sonawane
- LinkedIn: https://linkedin.com/in/kunalsonawane
- Email: kunalsonawane2002@gmail.com
