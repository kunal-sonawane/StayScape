# StayScape Architecture

```mermaid
flowchart LR
    Browser[Browser / EJS UI] --> Express[Express App]
    Express --> Auth[Auth + Session Middleware]
    Express --> Security[Security Middleware]
    Express --> Controllers[Route Handlers]
    Controllers --> Models[Mongoose Models]
    Models --> Mongo[(MongoDB Atlas)]
    Controllers --> Cloud[Cloudinary Image Storage]
    Browser --> Leaflet[Leaflet Map]
    Leaflet --> OSM[OpenStreetMap]
    Controllers --> Geo[Nominatim Geocoding]
```

## Request flow

1. Express receives the request.
2. Security middleware adds request IDs, headers, rate limits and authentication context.
3. Authenticated state-changing requests are checked for CSRF tokens.
4. Route handlers validate and sanitize input.
5. Mongoose validates persisted data.
6. MongoDB stores users, listings, reviews and sessions.
7. Cloudinary stores listing images when configured.
8. EJS renders the response.

## Main models

- `User` — credentials and saved listings
- `Session` — hashed session token, flash messages and CSRF token
- `Listing` — stay metadata, gallery, coordinates, owner and reviews
- `Review` — rating, comment and author
