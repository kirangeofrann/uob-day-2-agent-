const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function initDb() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || 'root';

  console.log(`Connecting to MariaDB at ${host} as ${user}...`);

  const connection = await mysql.createConnection({
    host,
    user,
    password,
    multipleStatements: true
  });

  try {
    console.log('Dropping existing ecommerce database if exists...');
    await connection.query('DROP DATABASE IF EXISTS ecommerce;');

    console.log('Applying schema.sql...');
    const schemaSql = await fs.readFile(path.join(__dirname, '..', 'schema.sql'), 'utf8');
    await connection.query(schemaSql);

    console.log('Applying data.sql...');
    const dataSql = await fs.readFile(path.join(__dirname, '..', 'data.sql'), 'utf8');
    await connection.query(dataSql);

    console.log('Database initialized successfully with seeded data!');
  } finally {
    await connection.end();
  }
}

initDb().catch(err => {
  console.error('Database initialization failed:', err);
  process.exit(1);
});
