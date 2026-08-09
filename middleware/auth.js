const crypto = require("crypto");
const Session = require("../models/session");

function hashToken(token) {
  const secret = process.env.SESSION_SECRET || "dev-only-stayscape-secret";
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

async function loadUser(req, res, next) {
  try {
    req.user = null;
    req.session = null;
    const token = req.cookies?.stayscape_session;
    if (!token) return next();
    const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).populate("user");
    if (session) {
      req.user = session.user;
      req.session = session;
      res.locals.flash = session.flash || [];
      if (session.flash?.length) { session.flash = []; await session.save(); }
    }
    next();
  } catch (err) { next(err); }
}

function requireAuth(req, res, next) {
  if (!req.user) return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
  next();
}

module.exports = { hashToken, loadUser, requireAuth };
