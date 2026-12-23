// CONEXIÓN A LA BASE DE DATOS (MySQL de XAMPP)

require('dotenv').config();
const mysql = require('mysql2/promise');       // la versión "promise" permite usar await

// "pool" es un grupo de conexiones que se reutilizan (no hay que abrir una cada vez)
const pool = mysql.createPool({
  host: process.env.DB_HOST,                   // estos datos vienen del archivo .env
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4'                           // para que se vean bien las tildes y la ñ
});

module.exports = pool;                         // así los otros archivos pueden usarlo
