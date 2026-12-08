require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function initDatabase() {
  const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
  await db.query(fs.readFileSync(schemaPath, 'utf8'));
  console.log('SmartRent database initialized successfully.');
  await db.pool.end();
}

initDatabase().catch(async (error) => {
  console.error('Database initialization failed:', error.message);
  await db.pool.end();
  process.exit(1);
});
