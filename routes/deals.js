// src/routes/deals.js
const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../db');

const router = express.Router();
const VALID_STAGES = ['lead', 'qualified', 'negotiation', 'closed'];

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /deals?stage=&contact_id=
router.get('/', async (req, res) => {
  try {
    let sql = `
      SELECT d.*,
             c.first_name, c.last_name, c.email AS contact_email
      FROM Deals d
      LEFT JOIN Contacts c ON c.id = d.contact_id
      WHERE 1=1
    `;
    const params = [];

    if (req.query.stage) {
      sql += ' AND d.stage = ?';
      params.push(req.query.stage);
    }
    if (req.query.contact_id) {
      sql += ' AND d.contact_id = ?';
      params.push(req.query.contact_id);
    }
    sql += ' ORDER BY d.created_at DESC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /deals/pipeline  – total value grouped by stage
router.get('/pipeline', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT stage, COUNT(*) AS count, COALESCE(SUM(value), 0) AS total_value
       FROM Deals GROUP BY stage`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /deals/:id
router.get('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [[deal]] = await db.query(
      `SELECT d.*, c.first_name, c.last_name, c.email AS contact_email
       FROM Deals d LEFT JOIN Contacts c ON c.id = d.contact_id
       WHERE d.id = ?`,
      [req.params.id]
    );
    if (!deal) return res.status(404).json({ error: 'Deal not found' });
    res.json(deal);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /deals
router.post(
  '/',
  body('title').notEmpty().trim(),
  body('value').isFloat({ min: 0 }),
  body('stage').isIn(VALID_STAGES),
  body('contact_id').optional().isInt(),
  validate,
  async (req, res) => {
    try {
      const { title, value, stage, contact_id = null } = req.body;
      const [result] = await db.query(
        'INSERT INTO Deals (title, value, stage, contact_id) VALUES (?, ?, ?, ?)',
        [title, value, stage, contact_id]
      );
      const [[created]] = await db.query('SELECT * FROM Deals WHERE id = ?', [result.insertId]);
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /deals/:id
router.put(
  '/:id',
  param('id').isInt(),
  body('title').optional().notEmpty().trim(),
  body('value').optional().isFloat({ min: 0 }),
  body('stage').optional().isIn(VALID_STAGES),
  body('contact_id').optional().isInt(),
  validate,
  async (req, res) => {
    try {
      const fields = ['title', 'value', 'stage', 'contact_id']
        .filter(f => req.body[f] !== undefined);
      if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

      const set = fields.map(f => `${f} = ?`).join(', ');
      await db.query(
        `UPDATE Deals SET ${set} WHERE id = ?`,
        [...fields.map(f => req.body[f]), req.params.id]
      );
      const [[updated]] = await db.query('SELECT * FROM Deals WHERE id = ?', [req.params.id]);
      if (!updated) return res.status(404).json({ error: 'Deal not found' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /deals/:id
router.delete('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM Deals WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Deal not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
