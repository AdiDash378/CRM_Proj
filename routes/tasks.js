// src/routes/tasks.js
const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../db');

const router = express.Router();
const VALID_STATUSES = ['pending', 'completed'];

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /tasks?status=&assigned_to=&contact_id=
router.get('/', async (req, res) => {
  try {
    let sql = `
      SELECT t.*,
             c.first_name, c.last_name,
             u.name AS assigned_to_name
      FROM Tasks t
      LEFT JOIN Contacts c ON c.id = t.contact_id
      LEFT JOIN Users    u ON u.id = t.assigned_to
      WHERE 1=1
    `;
    const params = [];

    if (req.query.status) {
      sql += ' AND t.status = ?';
      params.push(req.query.status);
    }
    if (req.query.assigned_to) {
      sql += ' AND t.assigned_to = ?';
      params.push(req.query.assigned_to);
    }
    if (req.query.contact_id) {
      sql += ' AND t.contact_id = ?';
      params.push(req.query.contact_id);
    }
    sql += ' ORDER BY t.due_date ASC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /tasks/overdue  – pending tasks past their due_date
router.get('/overdue', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT t.*, c.first_name, c.last_name, u.name AS assigned_to_name
       FROM Tasks t
       LEFT JOIN Contacts c ON c.id = t.contact_id
       LEFT JOIN Users    u ON u.id = t.assigned_to
       WHERE t.status = 'pending' AND t.due_date < NOW()
       ORDER BY t.due_date ASC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /tasks/:id
router.get('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [[row]] = await db.query(
      `SELECT t.*, c.first_name, c.last_name, u.name AS assigned_to_name
       FROM Tasks t
       LEFT JOIN Contacts c ON c.id = t.contact_id
       LEFT JOIN Users    u ON u.id = t.assigned_to
       WHERE t.id = ?`,
      [req.params.id]
    );
    if (!row) return res.status(404).json({ error: 'Task not found' });
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /tasks
router.post(
  '/',
  body('title').notEmpty().trim(),
  body('due_date').optional().isISO8601(),
  body('status').optional().isIn(VALID_STATUSES),
  body('contact_id').optional().isInt(),
  body('assigned_to').optional().isInt(),
  validate,
  async (req, res) => {
    try {
      const {
  title,
  due_date = null,
  status = 'pending',
  priority = 'medium',
  contact_id = null,
  assigned_to = null,
  company_id = null
} = req.body;
      const [result] = await db.query(
        'INSERT INTO Tasks (title, due_date, status, priority, contact_id, assigned_to, company_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
[
  title,
  due_date,
  status,
  priority,
  contact_id,
  assigned_to,
  company_id
]
      );
      const [[created]] = await db.query('SELECT * FROM Tasks WHERE id = ?', [result.insertId]);
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PATCH /tasks/:id/complete  – quick status toggle
router.patch('/:id/complete', param('id').isInt(), validate, async (req, res) => {
  try {
    await db.query("UPDATE Tasks SET status = 'completed' WHERE id = ?", [req.params.id]);
    const [[updated]] = await db.query('SELECT * FROM Tasks WHERE id = ?', [req.params.id]);
    if (!updated) return res.status(404).json({ error: 'Task not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /tasks/:id
router.put(
  '/:id',
  param('id').isInt(),
  body('title').optional().notEmpty().trim(),
  body('due_date').optional().isISO8601(),
  body('status').optional().isIn(VALID_STATUSES),
  body('contact_id').optional().isInt(),
  body('assigned_to').optional().isInt(),
  validate,
  async (req, res) => {
    try {
      const fields = ['title', 'due_date', 'status', 'contact_id', 'assigned_to']
        .filter(f => req.body[f] !== undefined);
      if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

      const set = fields.map(f => `${f} = ?`).join(', ');
      await db.query(
        `UPDATE Tasks SET ${set} WHERE id = ?`,
        [...fields.map(f => req.body[f]), req.params.id]
      );
      const [[updated]] = await db.query('SELECT * FROM Tasks WHERE id = ?', [req.params.id]);
      if (!updated) return res.status(404).json({ error: 'Task not found' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /tasks/:id
router.delete('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM Tasks WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Task not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
