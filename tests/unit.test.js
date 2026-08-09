const test = require("node:test");
const assert = require("node:assert/strict");
const { hashPassword, verifyPassword } = require("../utils/password");
const { sanitizeString, escapeRegex } = require("../utils/sanitize");
const { createCsrfToken, verifyCsrfToken } = require("../utils/csrf");
const ExpressError = require("../utils/ExpressError");

test("password hashing never stores the raw password and verifies correctly", async () => {
  const password = "StayScape!2026";
  const hash = await hashPassword(password);
  assert.notEqual(hash, password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});

test("sanitizeString removes HTML brackets and trims input", () => {
  assert.equal(sanitizeString("  <script>alert(1)</script>  "), "scriptalert(1)/script");
});

test("escapeRegex makes user search text safe for regex queries", () => {
  const pattern = new RegExp(escapeRegex("goa.*"), "i");
  assert.equal(pattern.test("goa.*"), true);
  assert.equal(pattern.test("goaaaaaaaa"), false);
});

test("CSRF tokens validate with timing-safe comparison", () => {
  const token = createCsrfToken("test-secret");
  assert.equal(verifyCsrfToken(token, token), true);
  assert.equal(verifyCsrfToken(token, createCsrfToken("test-secret")), false);
});

test("ExpressError carries an HTTP status", () => {
  const error = new ExpressError("Not found", 404);
  assert.equal(error.statusCode, 404);
  assert.equal(error.message, "Not found");
});
