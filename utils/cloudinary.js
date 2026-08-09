const { v2: cloudinary } = require("cloudinary");

const configured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (configured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function isConfigured() { return configured; }

function uploadBuffer(buffer, originalName) {
  if (!configured) return Promise.reject(new Error("Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to .env, or use image URLs."));
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder: process.env.CLOUDINARY_FOLDER || "stayscape/listings",
      resource_type: "image",
      use_filename: true,
      unique_filename: true,
      filename_override: originalName,
    }, (error, result) => error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id, filename: result.original_filename || originalName }));
    stream.end(buffer);
  });
}

async function deleteImage(publicId) {
  if (!configured || !publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
}

module.exports = { isConfigured, uploadBuffer, deleteImage };
