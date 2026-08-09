# StayScape Route & API Reference

StayScape is primarily a server-rendered EJS application. The routes below are the stable application interface used by the web UI.

## Health

`GET /health`

Returns JSON with service and database status. Used by deployment health checks.

## Authentication

- `GET /signup` — signup form
- `POST /signup` — create account
- `GET /login` — login form
- `POST /login` — create session
- `POST /logout` — destroy session

## Listings

- `GET /listings` — browse, search, filter, sort and paginate stays
- `GET /listings/new` — authenticated listing form
- `POST /listings` — create a listing; supports up to 8 image uploads
- `GET /listings/:id` — listing detail, gallery, map and reviews
- `GET /listings/:id/edit` — owner-only edit form
- `PUT /listings/:id` — owner-only update
- `DELETE /listings/:id` — owner-only delete

Query parameters for `/listings`:

- `search`
- `category`
- `minPrice`
- `maxPrice`
- `sort=price-asc|price-desc`
- `page`

## Favorites

- `POST /listings/:id/favorite` — authenticated toggle
- `GET /favorites` — authenticated saved-stays page

## Reviews

- `POST /listings/:id/reviews` — authenticated, one review per user per stay
- `DELETE /listings/:id/reviews/:reviewId` — review-owner only

## Map

`GET /api/geocode?q=<destination>`

Authenticated helper endpoint backed by OpenStreetMap Nominatim. It is rate-limited and returns a small list of latitude/longitude matches.

## Security expectations

State-changing authenticated forms include a CSRF token. Sessions use HttpOnly/SameSite cookies, and production cookies are marked Secure. Inputs are validated/sanitized before persistence.
