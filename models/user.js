const mongoose = require("mongoose");
const { Schema } = mongoose;

const userSchema = new Schema({
  username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  favoriteListings: [{ type: Schema.Types.ObjectId, ref: "Listing" }],
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
