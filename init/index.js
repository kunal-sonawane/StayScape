require("dotenv").config();
const mongoose = require("mongoose");
const initData = require("./data.js");
const Listing = require("../models/listing.js");
const Review = require("../models/review.js");

const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/stayscape";

async function initDB() {
  try {
    await mongoose.connect(MONGO_URL);
    await Listing.deleteMany({});
    await Review.deleteMany({});
    const categoryFor = (item) => {
      const text = `${item.title} ${item.description}`.toLowerCase();
      if (text.includes("beach") || text.includes("island") || text.includes("bali") || text.includes("phuket") || text.includes("greece")) return "Beach";
      if (text.includes("mountain") || text.includes("ski") || text.includes("alps") || text.includes("banff") || text.includes("lake")) return "Mountain";
      if (text.includes("city") || text.includes("apartment") || text.includes("brownstone") || text.includes("amsterdam") || text.includes("miami")) return "City";
      if (text.includes("cabin") || text.includes("treehouse") || text.includes("safari") || text.includes("log cabin")) return "Cabin";
      if (text.includes("villa") || text.includes("penthouse") || text.includes("castle") || text.includes("luxury")) return "Luxury";
      return "Unique";
    };
    const normalized = initData.data.map((item) => ({
      ...item,
      category: item.category || categoryFor(item),
      images: item.images || (typeof item.image === "string" ? [{ url: item.image, filename: "seed-image" }] : item.image?.url ? [{ ...item.image }] : []),
    }));
    await Listing.insertMany(normalized);
    console.log(`✓ StayScape seeded with ${normalized.length} listings`);
  } catch (err) {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

initDB();
