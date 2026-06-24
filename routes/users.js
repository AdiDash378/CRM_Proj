// src/routes/users.js
const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../db');

const router = express.Router();
const VALID_ROLES = ['admin', 'sales'];

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /users
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, email, role FROM Users ORDER BY name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /users/:id  – user + their open tasks
router.get('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [[user]] = await db.query(
      'SELECT id, name, email, role FROM Users WHERE id = ?',
      [req.params.id]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    const [tasks] = await db.query(
      `SELECT t.*, c.first_name, c.last_name
       FROM Tasks t LEFT JOIN Contacts c ON c.id = t.contact_id
       WHERE t.assigned_to = ? AND t.status = 'pending'
       ORDER BY t.due_date ASC`,
      [req.params.id]
    );
    res.json({ ...user, open_tasks: tasks });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /users
router.post(
  '/',
  body('name').notEmpty().trim(),
  body('email').isEmail().normalizeEmail(),
  body('role').isIn(VALID_ROLES),
  validate,
  async (req, res) => {
    try {
      const { name, email, role } = req.body;
      const [result] = await db.query(
        'INSERT INTO Users (name, email, role) VALUES (?, ?, ?)',
        [name, email, role]
      );
      const [[created]] = await db.query(
        'SELECT id, name, email, role FROM Users WHERE id = ?',
        [result.insertId]
      );
      res.status(201).json(created);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already exists' });
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /users/:id
router.put(
  '/:id',
  param('id').isInt(),
  body('name').optional().notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('role').optional().isIn(VALID_ROLES),
  validate,
  async (req, res) => {
    try {
      const fields = ['name', 'email', 'role'].filter(f => req.body[f] !== undefined);
      if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

      const set = fields.map(f => `${f} = ?`).join(', ');
      await db.query(
        `UPDATE Users SET ${set} WHERE id = ?`,
        [...fields.map(f => req.body[f]), req.params.id]
      );
      const [[updated]] = await db.query(
        'SELECT id, name, email, role FROM Users WHERE id = ?',
        [req.params.id]
      );
      if (!updated) return res.status(404).json({ error: 'User not found' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /users/:id
router.delete('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM Users WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
