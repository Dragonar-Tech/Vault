// Checks and cleans the note data sent by the frontend.
function validateNote(req, res, next) {
  const { title, content = "", category = "", pinned = false } = req.body || {};

  if (typeof title !== "string" || title.trim() === "") {
    return res.status(400).json({ error: "Title is required" });
  }
  if (typeof content !== "string" || typeof category !== "string") {
    return res.status(400).json({ error: "Content and category must be text" });
  }
  if (typeof pinned !== "boolean") {
    return res.status(400).json({ error: "Pinned must be true or false" });
  }
  if (title.trim().length > 120 || category.trim().length > 40) {
    return res.status(400).json({ error: "Title or category is too long" });
  }

  req.note = {
    title: title.trim(),
    content,
    category: category.trim(),
    pinned,
  };
  next();
}

module.exports = validateNote;
