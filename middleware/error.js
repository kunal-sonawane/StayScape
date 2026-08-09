module.exports = (err, req, res, next) => {
  const statusCode = Number(err.statusCode || 500);
  const safeStatus = statusCode >= 400 && statusCode <= 599 ? statusCode : 500;
  console.error(`[${req.requestId || "no-request-id"}] ${err.stack || err.message || err}`);
  const message = safeStatus >= 500 && process.env.NODE_ENV === "production"
    ? "Something went wrong on our side. Please try again."
    : (err.message || "Something went wrong.");
  if (req.path.startsWith("/api/")) return res.status(safeStatus).json({ error: message, requestId: req.requestId });
  res.status(safeStatus).render("error.ejs", { message, statusCode: safeStatus, requestId: req.requestId });
};
