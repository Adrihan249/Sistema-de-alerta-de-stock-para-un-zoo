'use strict';
const express = require('express');
const mongoose = require('mongoose');
const Joi = require('joi');
const path = require('path');

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/zoo_supply';

/* ── SCHEMA ─────────────────────────────────── */
const stockSchema = new mongoose.Schema({
  alimento: { type: String, required: true, trim: true, unique: true },
  stockActual: { type: Number, required: true, min: 0 },
  stockMinimo: { type: Number, required: true, min: 0 },
  unidad: { type: String, required: true, trim: true },
  alerta: { type: Boolean, required: true },
  nivelAlerta: { type: String, enum: ['CRITICO','ADVERTENCIA','OK'], required: true },
}, { timestamps: true });

const Stock = mongoose.model('Stock', stockSchema);

/* ── LOGICA DE ALERTA ────────────────────────── */
function evaluarAlerta(stockActual, stockMinimo) {
  if (stockActual < stockMinimo) return { alerta: true, nivelAlerta: 'CRITICO' };
  if (stockActual <= stockMinimo * 1.2) return { alerta: true, nivelAlerta: 'ADVERTENCIA' };
  return { alerta: false, nivelAlerta: 'OK' };
}

/* ── EXPRESS APP ─────────────────────────────── */
const app = express();
app.use(express.json());

// RUTA PARA VER EL DASHBOARD
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/health', (_req, res) => res.json({ status: 'ok', mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
/* DELETE /api/stock/:id — eliminar producto */
app.delete('/api/stock/:id', async (req, res) => {
  try {
    const doc = await Stock.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, mensaje: 'No encontrado' });
    return res.json({ success: true, mensaje: `Eliminado correctamente.` });
  } catch (e) {
    return res.status(400).json({ success: false, mensaje: 'ID invalido' });
  }
});
/* API: Crear/Actualizar */
app.post('/api/stock', async (req, res) => {
  try {
    const { alimento, stockActual, stockMinimo, unidad } = req.body;
    const { alerta, nivelAlerta } = evaluarAlerta(stockActual, stockMinimo);
    const doc = await Stock.findOneAndUpdate(
      { alimento },
      { stockActual, stockMinimo, unidad, alerta, nivelAlerta },
      { new: true, upsert: true }
    );
    res.status(201).json({ success: true, data: doc });
  } catch (e) {
    res.status(500).json({ success: false, mensaje: e.message });
  }
});

/* API: Listar */
app.get('/api/stock', async (_req, res) => {
  const data = await Stock.find().sort({ updatedAt: -1 });
  res.json({ success: true, data });
});

mongoose.connect(MONGO_URI)
  .then(() => app.listen(PORT, () => console.log(`Servidor en puerto ${PORT}`)))
  .catch(err => console.error('Error:', err));