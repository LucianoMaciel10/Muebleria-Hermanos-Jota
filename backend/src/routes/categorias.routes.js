const express = require("express");
const router = express.Router();
const Categoria = require("../models/Categoria");
const { verificarToken, soloAdmin } = require("../middleware/auth");

router.get("/", async (req, res) => {
  const categorias = await Categoria.find().sort({ nombre: 1 });
  res.json(categorias);
});

router.post("/", verificarToken, soloAdmin, async (req, res) => {
  const categoria = await Categoria.create(req.body);
  res.status(201).json(categoria);
});

module.exports = router;
