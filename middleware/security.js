const crypto = require("crypto");
const { createCsrfToken, verifyCsrfToken } = require("../utils/csrf");

const secret = process.env.SESSION_SECRET || "dev-only-stayscape-secret";

function csrfToken(req, res, next) {
  if (!req.session) return next();
  if (!req.session.csrfToken) {
    req.session.csrfToken = createCsrfToken(secret);
    req.session.save().catch(() => {});
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function requireCsrf(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (!req.user) return next();
  const supplied = req.body?._csrf || req.get("x-csrf-token");
  if (!verifyCsrfToken(supplied, req.session?.csrfToken)) {
    const err = new Error("Your session form token expired. Please refresh and try again.");
    err.statusCode = 403;
    return next(err);
  }
  next();
}

function requestId(req, res, next) {
  const id = crypto.randomUUID();
  res.setHeader("X-Request-ID", id);
  req.requestId = id;
  next();
}

module.exports = { csrfToken, requireCsrf, requestId };
