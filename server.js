require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Seguridad: cabeceras HTTP protectoras
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'style-src': ["'self'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com']
    }
  }
}));

// Permite leer JSON en las peticiones (límite para evitar abusos)
app.use(express.json({ limit: '10kb' }));

// Sirve los archivos de la carpeta "public"
app.use(express.static(path.join(__dirname, 'public')));

const pool = require('./db');

app.get('/api/tramites', async (req, res) => {
  try {
    const [filas] = await pool.query(
      `SELECT id, categoria, subcategoria, titulo, descripcion, url_destino, tipo_acceso
       FROM tramites
       ORDER BY orden`
    );
    res.json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error al obtener los trámites' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
});