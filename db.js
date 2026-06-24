// src/db.js  –  MySQL connection pool
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '3306'),
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '52805535',
  database: process.env.DB_NAME     || 'crm_db',
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = pool;
