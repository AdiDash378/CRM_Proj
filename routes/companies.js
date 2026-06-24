// src/routes/companies.js
const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../db');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /companies  – list all
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM Companies ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
  console.error(err);
  res.status(500).json({ error: err.message });
}
});

// GET /companies/:id  – single company + its contacts
router.get('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [[company]] = await db.query('SELECT * FROM Companies WHERE id = ?', [req.params.id]);
    if (!company) return res.status(404).json({ error: 'Company not found' });

    const [contacts] = await db.query(
      'SELECT id, first_name, last_name, email, phone FROM Contacts WHERE company_id = ?',
      [req.params.id]
    );
    res.json({ ...company, contacts });
  } catch (err) {
  console.error(err); 
  res.status(500).json({ error: err.message });
}
});

// POST /companies  – create
router.post(
  '/',
  body('name').notEmpty().trim(),
  body('industry').optional().trim(),
  body('website').optional().isURL(),
  validate,
  async (req, res) => {
    try {
      const { name, industry = null, website = null } = req.body;
      const [result] = await db.query(
        'INSERT INTO Companies (name, industry, website) VALUES (?, ?, ?)',
        [name, industry, website]
      );
      const [[created]] = await db.query('SELECT * FROM Companies WHERE id = ?', [result.insertId]);
      res.status(201).json(created);
    } catch (err) {
  console.error(err);  //
  res.status(500).json({ error: err.message });
}
  }
);

// PUT /companies/:id  – update
router.put(
  '/:id',
  param('id').isInt(),
  body('name').optional().notEmpty().trim(),
  body('industry').optional().trim(),
  body('website').optional().isURL(),
  validate,
  async (req, res) => {
    try {
      const fields = ['name', 'industry', 'website'].filter(f => req.body[f] !== undefined);
      if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

      const values = fields.map(f => req.body[f]);
      const set = fields.map(f => `${f} = ?`).join(', ');
      await db.query(`UPDATE Companies SET ${set} WHERE id = ?`, [...values, req.params.id]);

      const [[updated]] = await db.query('SELECT * FROM Companies WHERE id = ?', [req.params.id]);
      if (!updated) return res.status(404).json({ error: 'Company not found' });
      res.json(updated);
    } catch (err) {
  console.error(err);  
  res.status(500).json({ error: err.message });
}
  }
);

// DELETE /companies/:id
router.delete('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM Companies WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Company not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
  console.error(err);
  res.status(500).json({ error: err.message });
}
});

module.exports = router;
