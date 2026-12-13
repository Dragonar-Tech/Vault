// REST API for notes. All paths here start with /api/notes
// server.js makes sure the person is logged in first, so req.user is always set.
const express = require("express");
const noteStore = require("../../database/noteStore");
const validateNote = require("../middleware/validateNote");

const router = express.Router();

function sendNotFound(res) {
  res.status(404).json({ error: "Note not found" });
}

// List notes: GET /api/notes?search=abc&category=Study
router.get("/", async (req, res) => {
  const search = String(req.query.search || "");
  const category = String(req.query.category || "");
  res.json(await noteStore.findAll(req.user.id, { search, category }));
});

// List categories. This must stay above "/:id".
router.get("/categories", async (req, res) => {
  res.json(await noteStore.findCategories(req.user.id));
});

// Read one note
router.get("/:id", async (req, res) => {
  const note = await noteStore.findById(req.user.id, Number(req.params.id) || 0);
  if (!note) return sendNotFound(res);
  res.json(note);
});

// Create a note
router.post("/", validateNote, async (req, res) => {
  res.status(201).json(await noteStore.create(req.user.id, req.note));
});

// Update a note
router.put("/:id", validateNote, async (req, res) => {
  const note = await noteStore.update(req.user.id, Number(req.params.id) || 0, req.note);
  if (!note) return sendNotFound(res);
  res.json(note);
});

// Delete a note
router.delete("/:id", async (req, res) => {
  const deleted = await noteStore.remove(req.user.id, Number(req.params.id) || 0);
  if (!deleted) return sendNotFound(res);
  res.status(204).end();
});

module.exports = router;
