
function cleanTags(value) {
  const tags = value
    .split(/[,\s]+/)
    .map((tag) => tag.replace(/^#/, "").trim().toLowerCase().slice(0, 30))
    .filter(Boolean);
  return [...new Set(tags)].slice(0, 10).join(",");
}

function validateNote(req, res, next) {
  const { title, content = "", category = "", tags = "", pinned = false } = req.body || {};

  if (typeof title !== "string" || title.trim() === "") {
    return res.status(400).json({ error: "Title is required" });
  }
  if (typeof content !== "string" || typeof category !== "string" || typeof tags !== "string") {
    return res.status(400).json({ error: "Content, category and tags must be text" });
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
    tags: cleanTags(tags),
    pinned,
  };
  next();
}

module.exports = validateNote;
