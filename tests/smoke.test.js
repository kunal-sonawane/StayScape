const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("production project essentials exist", () => {
  const root = path.join(__dirname, "..");
  for (const file of ["app.js", "README.md", ".env.example", "models/listing.js", "middleware/upload.js", "utils/cloudinary.js", "views/listings/show.ejs", "public/js/map-picker.js"]) {
    assert.equal(fs.existsSync(path.join(root, file)), true, `${file} should exist`);
  }
});
