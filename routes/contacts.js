const express = require('express');
const router = express.Router();

const { body, param, query, validationResult } = require('express-validator');
const db = require('../db');


const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /contacts?company_id=&search=
router.get("/", async (req, res) => {
  try {
    const { companyId } = req.query;

    let rows;

    if (companyId) {
      [rows] = await db.execute(
        `SELECT * FROM Contacts WHERE company_id = ?`,
        [companyId]
      );
    } else {
      [rows] = await db.execute(
        `SELECT * FROM Contacts`
      );
    }

    res.json(rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /contacts/:id  – contact with deals, interactions, tasks
router.get('/:id', param('id').isInt(), validate, async (req, res) => {
  try {
    const [[contact]] = await db.query(
      `SELECT c.*, co.name AS company_name
       FROM Contacts c
       LEFT JOIN Companies co ON co.id = c.company_id
       WHERE c.id = ?`,
      [req.params.id]
    );
    if (!contact) return res.status(404).json({ error: 'Contact not found' });

    const [deals]        = await db.query('SELECT * FROM Deals WHERE contact_id = ?', [req.params.id]);
    const [interactions] = await db.query('SELECT * FROM Interactions WHERE contact_id = ? ORDER BY interaction_date DESC', [req.params.id]);
    const [tasks]        = await db.query(
      `SELECT t.*, u.name AS assigned_to_name
       FROM Tasks t LEFT JOIN Users u ON u.id = t.assigned_to
       WHERE t.contact_id = ?`,
      [req.params.id]
    );

    res.json({ ...contact, deals, interactions, tasks });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /contacts
router.post(
  '/',
  body('first_name').notEmpty().trim(),
  body('last_name').notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().trim(),
  body('company_id').optional().isInt(),
  validate,
  async (req, res) => {
    try {
      const { first_name, last_name, email = null, phone = null, company_id = null } = req.body;
      const [result] = await db.query(
        'INSERT INTO Contacts (first_name, last_name, email, phone, company_id) VALUES (?, ?, ?, ?, ?)',
        [first_name, last_name, email, phone, company_id]
      );
      const [[created]] = await db.query('SELECT * FROM Contacts WHERE id = ?', [result.insertId]);
      res.status(201).json(created);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already exists' });
      res.status(500).json({ error: err.message });
    }
  }
);

// PUT /contacts/:id
router.put(
  '/:id',
  param('id').isInt(),
  body('first_name').optional().notEmpty().trim(),
  body('last_name').optional().notEmpty().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().trim(),
  body('company_id').optional().isInt(),
  validate,
  async (req, res) => {
    try {
      const fields = ['first_name', 'last_name', 'email', 'phone', 'company_id']
        .filter(f => req.body[f] !== undefined);
      if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

      const set = fields.map(f => `${f} = ?`).join(', ');
      await db.query(
        `UPDATE Contacts SET ${set} WHERE id = ?`,
        [...fields.map(f => req.body[f]), req.params.id]
      );
      const [[updated]] = await db.query('SELECT * FROM Contacts WHERE id = ?', [req.params.id]);
      if (!updated) return res.status(404).json({ error: 'Contact not found' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /contacts/:id
router.delete('/:id', param('id').isInt(), validate, async (req, res) => {
  await db.query(
  'DELETE FROM Interactions WHERE contact_id = ?',
  [req.params.id]
);
  try {

    // delete related interactions first
    await db.query(
      'DELETE FROM Interactions WHERE contact_id = ?',
      [req.params.id]
    );

    // then delete contact
    const [result] = await db.query(
      'DELETE FROM Contacts WHERE id = ?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error: 'Contact not found'
      });
    }

    res.json({
      message: 'Deleted successfully'
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err.message
    });
  }
});

module.exports = router;
