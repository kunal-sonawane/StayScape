const mongoose = require("mongoose");
const { Schema } = mongoose;

const categories = ["Beach", "Mountain", "City", "Countryside", "Luxury", "Cabin", "Villa", "Unique"];

const imageSchema = new Schema({
  url: { type: String, required: true, trim: true },
  filename: { type: String, default: "listingimage" },
  publicId: { type: String, default: null },
}, { _id: false });

const listingSchema = new Schema({
  title: { type: String, required: [true, "Title is required"], trim: true, minlength: 3, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 1000, default: "A beautiful place to stay and make unforgettable memories." },
  images: { type: [imageSchema], default: [] },
  // Kept for backwards compatibility with older StayScape records.
  image: { filename: String, url: String, publicId: String },
  price: { type: Number, required: [true, "Price is required"], min: [0, "Price cannot be negative"] },
  location: { type: String, required: [true, "Location is required"], trim: true, maxlength: 120 },
  country: { type: String, required: [true, "Country is required"], trim: true, maxlength: 80 },
  category: { type: String, enum: categories, default: "Unique" },
  coordinates: {
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
  },
  owner: { type: Schema.Types.ObjectId, ref: "User" },
  reviews: [{ type: Schema.Types.ObjectId, ref: "Review" }],
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

listingSchema.virtual("primaryImage").get(function () {
  return this.images?.[0]?.url || this.image?.url || "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=85";
});

listingSchema.virtual("averageRating").get(function () {
  if (!this.reviews?.length) return null;
  const populated = this.reviews.filter((review) => review && typeof review.rating === "number");
  if (!populated.length) return null;
  const sum = populated.reduce((acc, review) => acc + review.rating, 0);
  return (sum / populated.length).toFixed(1);
});

listingSchema.statics.categories = categories;

module.exports = mongoose.model("Listing", listingSchema);
