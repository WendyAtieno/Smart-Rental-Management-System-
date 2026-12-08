require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./config/db');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'SmartRent API' });
});

const notFound = (res) => res.status(404).json({ error: 'Record not found' });

app.get('/api/properties', async (_req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM properties ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) { next(error); }
});

app.post('/api/properties', async (req, res, next) => {
  try {
    const { name, address, unit_count, rent, status = 'available' } = req.body;
    if (!name || !address || !unit_count || rent === undefined) {
      return res.status(400).json({ error: 'name, address, unit_count, and rent are required' });
    }
    const result = await db.query(
      `INSERT INTO properties (name, address, unit_count, rent, status)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name, address, unit_count, rent, status]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) { next(error); }
});

app.put('/api/properties/:id', async (req, res, next) => {
  try {
    const { name, address, unit_count, rent, status } = req.body;
    const result = await db.query(
      `UPDATE properties SET
       name = COALESCE($1, name), address = COALESCE($2, address),
       unit_count = COALESCE($3, unit_count), rent = COALESCE($4, rent),
       status = COALESCE($5, status)
       WHERE id = $6 RETURNING *`,
      [name, address, unit_count, rent, status, req.params.id]
    );
    if (!result.rows.length) return notFound(res);
    res.json(result.rows[0]);
  } catch (error) { next(error); }
});

app.delete('/api/properties/:id', async (req, res, next) => {
  try {
    const result = await db.query('DELETE FROM properties WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows.length) return notFound(res);
    res.status(204).send();
  } catch (error) { next(error); }
});

app.get('/api/tenants', async (_req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM tenants ORDER BY name');
    res.json(result.rows);
  } catch (error) { next(error); }
});

app.post('/api/tenants', async (req, res, next) => {
  try {
    const { name, email, phone } = req.body;
    if (!name || !email) return res.status(400).json({ error: 'name and email are required' });
    const result = await db.query(
      'INSERT INTO tenants (name, email, phone) VALUES ($1, $2, $3) RETURNING *',
      [name, email, phone || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) { next(error); }
});

app.get('/api/leases', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT l.*, p.name AS property_name, t.name AS tenant_name
       FROM leases l
       JOIN properties p ON p.id = l.property_id
       JOIN tenants t ON t.id = l.tenant_id
       ORDER BY l.start_date DESC`
    );
    res.json(result.rows);
  } catch (error) { next(error); }
});

app.post('/api/leases', async (req, res, next) => {
  try {
    const { property_id, tenant_id, start_date, end_date, monthly_rent, status = 'active' } = req.body;
    if (!property_id || !tenant_id || !start_date || !end_date || monthly_rent === undefined) {
      return res.status(400).json({ error: 'property_id, tenant_id, start_date, end_date, and monthly_rent are required' });
    }
    const result = await db.query(
      `INSERT INTO leases (property_id, tenant_id, start_date, end_date, monthly_rent, status)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [property_id, tenant_id, start_date, end_date, monthly_rent, status]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) { next(error); }
});

app.get('/api/payments', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT pay.*, l.property_id, p.name AS property_name, t.name AS tenant_name
       FROM payments pay
       JOIN leases l ON l.id = pay.lease_id
       JOIN properties p ON p.id = l.property_id
       JOIN tenants t ON t.id = l.tenant_id
       ORDER BY pay.payment_date DESC`
    );
    res.json(result.rows);
  } catch (error) { next(error); }
});

app.post('/api/payments', async (req, res, next) => {
  try {
    const { lease_id, amount, payment_date, status = 'paid' } = req.body;
    if (!lease_id || amount === undefined || !payment_date) {
      return res.status(400).json({ error: 'lease_id, amount, and payment_date are required' });
    }
    const result = await db.query(
      `INSERT INTO payments (lease_id, amount, payment_date, status)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [lease_id, amount, payment_date, status]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Database operation failed', detail: error.message });
});

app.listen(PORT, () => {
  console.log(`SmartRent running at http://localhost:${PORT}`);
});
