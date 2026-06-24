// src/routes/interactions.js
const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../db');

const router = express.Router();
const VALID_TYPES = ['call', 'email', 'meeting'];

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /interactions?contact_id=&type=
router.get('/', async (req, res) => {
  try {
    let sql = `
      SELECT i.*, c.first_name, c.last_name
      FROM Interactions i
      LEFT JOIN Contacts c ON c.id = i.contact_id
      WHERE 1=1
    `;
    const params = [];

    if (req.query.contact_id) {
      sql += ' AND i.contact_id = ?';
      params.push(req.query.contact_id);
    }
    if (req.query.type) {
      sql += ' AND i.type = ?';
      params.push(req.query.type);
    }
    sql += ' ORDER BY i.interaction_date DESC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /interactions/:id
router.get("/", async (req, res) => {
  try {
    const { companyId } = req.query;

    let rows;

    if (companyId) {
      [rows] = await db.execute(
        `
        SELECT i.*, c.first_name, c.last_name
        FROM Interactions i
        JOIN Contacts c ON i.contact_id = c.id
        WHERE c.company_id = ?
        ORDER BY i.interaction_date DESC
        `,
        [companyId]
      );
    } else {
      [rows] = await db.execute(
        `
        SELECT i.*, c.first_name, c.last_name
        FROM Interactions i
        JOIN Contacts c ON i.contact_id = c.id
        ORDER BY i.interaction_date DESC
        `
      );
    }

    res.json(rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST /interactions
router.post(
  '/',
  body('type').isIn(VALID_TYPES),
  body('notes').optional().trim(),
  body('interaction_date').optional().isISO8601(),
  body('contact_id').isInt(),
  validate,
  async (req, res) => {
    try {
      const { type, notes = null, interaction_date = new Date(), contact_id } = req.body;
      const [result] = await db.query(
        'INSERT INTO Interactions (type, notes, interaction_date, contact_id) VALUES (?, ?, ?, ?)',
        [type, notes, interaction_date, contact_id]
      );
      const [[created]] = await db.query('SELECT * FROM Interactions WHERE id = ?', [result.insertId]);
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /interactions/:id
router.put(
  '/:id',
  param('id').isInt(),
  body('type').optional().isIn(VALID_TYPES),
  body('notes').optional().trim(),
  body('interaction_date').optional().isISO8601(),
  body('contact_id').optional().isInt(),
  validate,
  async (req, res) => {
    try {
      const fields = ['type', 'notes', 'interaction_date', 'contact_id']
        .filter(f => req.body[f] !== undefined);
      if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

      const set = fields.map(f => `${f} = ?`).join(', ');
      await db.query(
        `UPDATE Interactions SET ${set} WHERE id = ?`,
        [...fields.map(f => req.body[f]), req.params.id]
      );
      const [[updated]] = await db.query('SELECT * FROM Interactions WHERE id = ?', [req.params.id]);
      if (!updated) return res.status(404).json({ error: 'Interaction not found' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /interactions/:id
router.delete('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM Interactions WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Interaction not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
