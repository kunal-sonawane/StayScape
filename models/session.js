const mongoose = require("mongoose");
const { Schema } = mongoose;

const sessionSchema = new Schema({
  tokenHash: { type: String, unique: true, required: true },
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  flash: { type: [{ type: String }], default: [] },
  csrfToken: { type: String, default: null },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true });

module.exports = mongoose.model("Session", sessionSchema);
