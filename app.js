require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const crypto = require("crypto");
const methodOverride = require("method-override");
const helmet = require("helmet");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const Listing = require("./models/listing.js");
const Review = require("./models/review.js");
const User = require("./models/user.js");
const Session = require("./models/session.js");
const ExpressError = require("./utils/ExpressError.js");
const errorHandler = require("./middleware/error.js");
const cookieParser = require("./middleware/cookies.js");
const upload = require("./middleware/upload.js");
const { loadUser, requireAuth, hashToken } = require("./middleware/auth.js");
const {
  csrfToken,
  requireCsrf,
  requestId,
} = require("./middleware/security.js");
const { hashPassword, verifyPassword } = require("./utils/password.js");
const { sanitizeString, escapeRegex } = require("./utils/sanitize.js");
const {
  isConfigured: cloudinaryConfigured,
  uploadBuffer,
  deleteImage,
} = require("./utils/cloudinary.js");

const app = express();
const PORT = Number(process.env.PORT || 8080);
const MONGO_URL =
  process.env.MONGO_URL || "mongodb://127.0.0.1:27017/stayscape";
const SESSION_DAYS = 7;
const isProduction = process.env.NODE_ENV === "production";

if (
  isProduction &&
  (!process.env.MONGO_URL ||
    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32)
) {
  console.error(
    "Production startup blocked: MONGO_URL and a SESSION_SECRET of at least 32 characters are required.",
  );
  process.exit(1);
}

app.disable("x-powered-by");
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
if (isProduction) app.set("trust proxy", 1);

app.use(requestId);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:", "http:"],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://fonts.googleapis.com",
          "https://unpkg.com",
        ],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
        connectSrc: ["'self'", "https://nominatim.openstreetmap.org"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(compression());
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(express.json({ limit: "100kb" }));
app.use(methodOverride("_method"));
app.use(
  express.static(path.join(__dirname, "public"), {
    maxAge: isProduction ? "7d" : 0,
  }),
);
app.use(cookieParser);

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many requests. Please try again shortly.",
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many authentication attempts. Please try again later.",
});
const uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const geocodeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
app.use(generalLimiter);

app.use(loadUser);
app.use(csrfToken);
app.use((req, res, next) => {
  res.locals.currentUser = req.user;
  res.locals.flash = res.locals.flash || [];
  res.locals.categories = Listing.categories;
  res.locals.cloudinaryConfigured = cloudinaryConfigured();
  res.locals.developer = {
    name: "Kunal Sonawane",
    title: "Full Stack Developer",
    location: "Pune, Maharashtra, India",
    email: process.env.DEVELOPER_EMAIL || "kunalsonawane2002@gmail.com",
    phone: process.env.DEVELOPER_PHONE || "+91-8390622685",
    github: process.env.DEVELOPER_GITHUB || "https://github.com/kunal-sonawane",
    linkedin:
      process.env.DEVELOPER_LINKEDIN || "https://linkedin.com/in/kunalsonawane",
    photo: "/images/developer.jpg",
    summary:
      "I’m a Full Stack Developer who enjoys building clean, practical and user-friendly web applications. StayScape is one of my projects, built with Node.js, Express.js, MongoDB and EJS.",
  };
  res.locals.paginationUrl = (page) => {
    const q = new URLSearchParams();
    if (req.query.search) q.set("search", req.query.search);
    if (req.query.category) q.set("category", req.query.category);
    if (req.query.minPrice) q.set("minPrice", req.query.minPrice);
    if (req.query.maxPrice) q.set("maxPrice", req.query.maxPrice);
    if (req.query.sort) q.set("sort", req.query.sort);
    q.set("page", page);
    return `/listings?${q.toString()}`;
  };
  next();
});

function setCookie(res, token) {
  const secure = isProduction ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `stayscape_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`,
  );
}
function clearCookie(res) {
  const secure = isProduction ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `stayscape_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`,
  );
}
async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const csrf = crypto.randomBytes(32).toString("hex");
  await Session.create({
    tokenHash: hashToken(token),
    user: userId,
    csrfToken: csrf,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000),
  });
  return token;
}
async function addFlash(req, message) {
  if (!req.session) return;
  await Session.updateOne(
    { _id: req.session._id },
    { $push: { flash: sanitizeString(message, 180) } },
  );
}
function canManage(req, listing) {
  return (
    req.user &&
    listing.owner &&
    String(listing.owner._id || listing.owner) === String(req.user._id)
  );
}
function cleanListingData(data) {
  const allowedCategories = Listing.categories;
  const category = allowedCategories.includes(sanitizeString(data.category, 30))
    ? sanitizeString(data.category, 30)
    : "Unique";
  const price = Number(data.price);
  if (!Number.isFinite(price) || price < 0)
    throw new ExpressError("Please enter a valid non-negative price.", 400);
  return {
    title: sanitizeString(data.title, 100),
    description: sanitizeString(data.description, 1000),
    price,
    location: sanitizeString(data.location, 120),
    country: sanitizeString(data.country, 80),
    category,
    coordinates: {
      lat: data.lat === "" || data.lat == null ? undefined : Number(data.lat),
      lng: data.lng === "" || data.lng == null ? undefined : Number(data.lng),
    },
  };
}
function validHttpUrl(value) {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
async function uploadImages(files = [], url = "") {
  const uploaded = [];
  if (files.length && !cloudinaryConfigured())
    throw new ExpressError(
      "Image uploads need Cloudinary configuration. You can still publish a stay with an image URL.",
      400,
    );
  for (const file of files)
    uploaded.push(await uploadBuffer(file.buffer, file.originalname));
  if (url) {
    const safeUrl = sanitizeString(url, 500);
    if (!validHttpUrl(safeUrl))
      throw new ExpressError("Please provide a valid image URL.", 400);
    uploaded.push({ url: safeUrl, filename: "external-image", publicId: null });
  }
  return uploaded;
}
async function deleteCloudinaryImages(images = []) {
  await Promise.all(
    images.map((img) =>
      img?.publicId ? deleteImage(img.publicId).catch(() => {}) : null,
    ),
  );
}

app.get("/health", async (req, res) => {
  const dbState =
    mongoose.connection.readyState === 1 ? "connected" : "disconnected";
  res.status(dbState === "connected" ? 200 : 503).json({
    status: dbState === "connected" ? "ok" : "degraded",
    service: "StayScape",
    database: dbState,
    uptime: Math.round(process.uptime()),
    requestId: req.requestId,
  });
});

app.get("/", (req, res) => res.redirect("/listings"));

// Authentication
app.get("/signup", (req, res) => res.render("auth/signup.ejs"));
app.post("/signup", authLimiter, requireCsrf, async (req, res, next) => {
  try {
    const username = sanitizeString(req.body.username, 30);
    const email = sanitizeString(req.body.email, 120).toLowerCase();
    const password = String(req.body.password || "");
    if (
      !/^[a-zA-Z0-9_ .-]{3,30}$/.test(username) ||
      !email ||
      !password ||
      password.length < 8
    )
      throw new ExpressError(
        "Use a valid username, email and password of at least 8 characters.",
        400,
      );
    const existing = await User.findOne({ $or: [{ username }, { email }] });
    if (existing)
      throw new ExpressError("Username or email is already registered.", 409);
    const user = await User.create({
      username,
      email,
      passwordHash: await hashPassword(password),
    });
    const token = await createSession(user._id);
    setCookie(res, token);
    res.redirect("/listings");
  } catch (err) {
    next(err);
  }
});
app.get("/login", (req, res) =>
  res.render("auth/login.ejs", { next: req.query.next || "/listings" }),
);
app.post("/login", authLimiter, requireCsrf, async (req, res, next) => {
  try {
    const email = sanitizeString(req.body.email, 120).toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email });
    if (!user || !(await verifyPassword(password, user.passwordHash)))
      throw new ExpressError("Invalid email or password.", 401);
    const token = await createSession(user._id);
    setCookie(res, token);
    const nextPath = String(req.body.next || "/listings");
    res.redirect(
      nextPath.startsWith("/") && !nextPath.startsWith("//")
        ? nextPath
        : "/listings",
    );
  } catch (err) {
    next(err);
  }
});
app.post("/logout", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const token = req.cookies?.stayscape_session;
    if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
    clearCookie(res);
    res.redirect("/listings");
  } catch (err) {
    next(err);
  }
});

// Geocoding / map helper (OpenStreetMap Nominatim)
app.get("/api/geocode", geocodeLimiter, requireAuth, async (req, res, next) => {
  try {
    const q = sanitizeString(req.query.q, 180);
    if (q.length < 2)
      return res.status(400).json({ error: "Search query is too short." });
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "StayScape/1.0 portfolio-app (local development)",
      },
    });
    if (!response.ok)
      throw new ExpressError("Map search is temporarily unavailable.", 502);
    const results = await response.json();
    res.json(
      results.map((item) => ({
        displayName: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
      })),
    );
  } catch (err) {
    next(err);
  }
});

// Listings
app.get("/listings", async (req, res, next) => {
  try {
    const search = sanitizeString(req.query.search, 100);
    const category = sanitizeString(req.query.category, 30);
    const minPriceRaw = req.query.minPrice;
    const maxPriceRaw = req.query.maxPrice;
    const minPrice = Number(minPriceRaw);
    const maxPrice = Number(maxPriceRaw);
    const sort =
      req.query.sort === "price-asc"
        ? { price: 1 }
        : req.query.sort === "price-desc"
          ? { price: -1 }
          : { createdAt: -1 };
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = 9;
    const filter = {};
    if (search) {
      const safe = escapeRegex(search);
      filter.$or = [
        { title: { $regex: safe, $options: "i" } },
        { location: { $regex: safe, $options: "i" } },
        { country: { $regex: safe, $options: "i" } },
      ];
    }
    if (category && Listing.categories.includes(category))
      filter.category = category;
    if (minPriceRaw !== undefined || maxPriceRaw !== undefined) {
      filter.price = {};
      if (Number.isFinite(minPrice) && minPrice >= 0)
        filter.price.$gte = minPrice;
      if (Number.isFinite(maxPrice) && maxPrice >= 0)
        filter.price.$lte = maxPrice;
      if (!Object.keys(filter.price).length) delete filter.price;
    }
    const total = await Listing.countDocuments(filter);
    const totalPages = Math.max(Math.ceil(total / limit), 1);
    const safePage = Math.min(page, totalPages);
    const listings = await Listing.find(filter)
      .sort(sort)
      .skip((safePage - 1) * limit)
      .limit(limit)
      .lean();

    const allListings = listings.map((listing) => {
      const primaryImage =
        listing.images?.[0]?.url || listing.image?.url || listing.image || "";

      return {
        ...listing,
        primaryImage,
      };
    });

    const favoriteIds = new Set(
      (req.user?.favoriteListings || []).map((id) => String(id)),
    );
    res.render("listings/index.ejs", {
      allListings,
      search,
      category,
      minPrice: minPriceRaw || "",
      maxPrice: maxPriceRaw || "",
      sort: req.query.sort || "",
      page: safePage,
      totalPages,
      total,
      favoriteIds,
    });
  } catch (err) {
    next(err);
  }
});

app.get("/listings/new", requireAuth, (req, res) =>
  res.render("listings/new.ejs"),
);
app.post(
  "/listings",
  requireAuth,
  uploadLimiter,
  upload.array("listing[images]", 8),
  requireCsrf,
  async (req, res, next) => {
    try {
      const data = cleanListingData(req.body.listing || {});
      if (!data.title || !data.location || !data.country)
        throw new ExpressError(
          "Title, location and country are required.",
          400,
        );
      const images = await uploadImages(req.files, req.body.listing?.imageUrl);
      if (!images.length)
        throw new ExpressError(
          "Add at least one image by uploading a photo or providing an image URL.",
          400,
        );
      const listing = await Listing.create({
        ...data,
        images,
        owner: req.user._id,
      });
      await addFlash(req, "Your stay is live on StayScape.");
      res.redirect(`/listings/${listing._id}`);
    } catch (err) {
      next(err);
    }
  },
);

async function findListing(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      throw new ExpressError("Listing not found.", 404);
    const listing = await Listing.findById(req.params.id)
      .populate({
        path: "reviews",
        populate: { path: "author", select: "username" },
      })
      .populate("owner", "username");
    if (!listing) throw new ExpressError("Listing not found.", 404);
    res.locals.resource = listing;
    req.listing = listing;
    next();
  } catch (err) {
    next(err);
  }
}

app.get("/listings/:id", findListing, (req, res) => {
  const favorite = Boolean(
    req.user?.favoriteListings?.some(
      (id) => String(id) === String(req.listing._id),
    ),
  );
  res.render("listings/show.ejs", { listing: req.listing, favorite });
});
app.get("/listings/:id/edit", findListing, requireAuth, (req, res, next) => {
  if (!canManage(req, req.listing))
    return next(
      new ExpressError("Only the listing owner can edit this stay.", 403),
    );
  res.render("listings/edit.ejs", { listing: req.listing });
});
app.put(
  "/listings/:id",
  findListing,
  requireAuth,
  uploadLimiter,
  upload.array("listing[images]", 8),
  requireCsrf,
  async (req, res, next) => {
    try {
      if (!canManage(req, req.listing))
        throw new ExpressError(
          "Only the listing owner can edit this stay.",
          403,
        );
      const data = cleanListingData(req.body.listing || {});
      const newImages = await uploadImages(
        req.files,
        req.body.listing?.imageUrl,
      );
      const update = { ...data };
      if (newImages.length) {
        await deleteCloudinaryImages(req.listing.images || []);
        update.images = newImages;
        update.image = undefined;
      }
      const listing = await Listing.findByIdAndUpdate(req.params.id, update, {
        new: true,
        runValidators: true,
      });
      await addFlash(req, "Your stay has been updated.");
      res.redirect(`/listings/${listing._id}`);
    } catch (err) {
      next(err);
    }
  },
);
app.delete(
  "/listings/:id",
  findListing,
  requireAuth,
  requireCsrf,
  async (req, res, next) => {
    try {
      if (!canManage(req, req.listing))
        throw new ExpressError(
          "Only the listing owner can delete this stay.",
          403,
        );
      await deleteCloudinaryImages(req.listing.images || []);
      await Review.deleteMany({ _id: { $in: req.listing.reviews } });
      await Listing.findByIdAndDelete(req.params.id);
      await addFlash(req, "Listing deleted.");
      res.redirect("/listings");
    } catch (err) {
      next(err);
    }
  },
);

// Favorites
app.post(
  "/listings/:id/favorite",
  requireAuth,
  findListing,
  requireCsrf,
  async (req, res, next) => {
    try {
      const id = req.listing._id;
      const exists = req.user.favoriteListings.some(
        (item) => String(item) === String(id),
      );
      if (exists) req.user.favoriteListings.pull(id);
      else req.user.favoriteListings.push(id);
      await req.user.save();
      res.redirect(req.get("referer") || `/listings/${id}`);
    } catch (err) {
      next(err);
    }
  },
);
app.get("/favorites", requireAuth, async (req, res, next) => {
  try {
    const listings = await Listing.find({
      _id: { $in: req.user.favoriteListings },
    });
    res.render("listings/favorites.ejs", { listings });
  } catch (err) {
    next(err);
  }
});

// Reviews
app.post(
  "/listings/:id/reviews",
  requireAuth,
  findListing,
  requireCsrf,
  async (req, res, next) => {
    try {
      const { rating, comment } = req.body.review || {};
      const numericRating = Number(rating);
      const safeComment = sanitizeString(comment, 500);
      if (
        !Number.isInteger(numericRating) ||
        numericRating < 1 ||
        numericRating > 5 ||
        safeComment.length < 3
      )
        throw new ExpressError(
          "Choose a rating and write at least 3 characters.",
          400,
        );
      const alreadyReviewed = req.listing.reviews.some(
        (review) =>
          String(review.author?._id || review.author) === String(req.user._id),
      );
      if (alreadyReviewed)
        throw new ExpressError("You have already reviewed this stay.", 409);
      const review = await Review.create({
        rating: numericRating,
        comment: safeComment,
        author: req.user._id,
        listing: req.listing._id,
      });
      req.listing.reviews.push(review._id);
      await req.listing.save();
      await addFlash(req, "Thanks for sharing your experience.");
      res.redirect(`/listings/${req.listing._id}#reviews`);
    } catch (err) {
      next(err);
    }
  },
);
app.delete(
  "/listings/:id/reviews/:reviewId",
  requireAuth,
  findListing,
  requireCsrf,
  async (req, res, next) => {
    try {
      const review = await Review.findById(req.params.reviewId);
      if (!review) throw new ExpressError("Review not found.", 404);
      if (String(review.author) !== String(req.user._id))
        throw new ExpressError("You can only delete your own review.", 403);
      await Review.findByIdAndDelete(review._id);
      req.listing.reviews.pull(review._id);
      await req.listing.save();
      res.redirect(`/listings/${req.listing._id}#reviews`);
    } catch (err) {
      next(err);
    }
  },
);

app.get("/about", (req, res) => res.render("about.ejs"));

app.use((req, res, next) => next(new ExpressError("Page not found.", 404)));
app.use((err, req, res, next) => {
  if (err?.code === "LIMIT_FILE_SIZE")
    return next(new ExpressError("Each image must be 5 MB or smaller.", 400));
  if (err?.name === "MulterError")
    return next(new ExpressError(err.message, 400));
  next(err);
});
app.use(errorHandler);

async function main() {
  await mongoose.connect(MONGO_URL, { serverSelectionTimeoutMS: 10000 });
  console.log("✓ Connected to MongoDB");
  const server = app.listen(PORT, () =>
    console.log(`✓ StayScape running on http://localhost:${PORT}`),
  );
  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await mongoose.connection.close(false);
      process.exit(0);
    });
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

if (require.main === module)
  main().catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });

module.exports = app;
