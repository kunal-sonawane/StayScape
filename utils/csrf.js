const crypto = require("crypto");

function createCsrfToken(secret) {
  return crypto.createHmac("sha256", secret).update(crypto.randomBytes(32)).digest("hex");
}

function verifyCsrfToken(token, expected) {
  if (!token || !expected) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { createCsrfToken, verifyCsrfToken };
