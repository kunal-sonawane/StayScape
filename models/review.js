const mongoose = require("mongoose");
const { Schema } = mongoose;

const reviewSchema = new Schema({
  comment: { type: String, required: true, trim: true, minlength: 3, maxlength: 500 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  author: { type: Schema.Types.ObjectId, ref: "User", required: true },
  listing: { type: Schema.Types.ObjectId, ref: "Listing", required: true },
}, { timestamps: true });

reviewSchema.index({ listing: 1, author: 1 }, { unique: true });

module.exports = mongoose.model("Review", reviewSchema);
