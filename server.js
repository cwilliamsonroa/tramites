// ARCHIVO PRINCIPAL: aquí se enciende el servidor (en la terminal: npm start)

require('dotenv').config();                    // lee los datos del archivo .env
const express = require('express');            // express: la librería para crear el servidor web
const session = require('express-session');    // session: recuerda quién inició sesión
const rutas = require('./router/rutas');       // nuestras direcciones (están en router/rutas.js)

const app = express();                         // "app" es nuestro servidor
const puerto = process.env.PORT || 3000;

// Las páginas del panel son archivos .ejs (HTML con datos) guardados en la carpeta "view"
app.set('view engine', 'ejs');
app.set('views', 'view');

// La carpeta "public" se entrega tal cual: página principal, imágenes, PDF, CSS y JS
app.use(express.static('public'));

// Permite leer en req.body lo que se envía desde un formulario
app.use(express.urlencoded({ extended: false }));

// La sesión guarda datos del usuario mientras navega (dura 8 horas)
app.use(session({
  secret: process.env.SESSION_SECRET || 'secreto-municipalidad-nacimiento',   // firma la cookie
  resave: false,                               // no guarda la sesión si no cambió
  saveUninitialized: false,                    // no crea sesión a quien no ha entrado
  cookie: { maxAge: 8 * 60 * 60 * 1000, sameSite: 'lax' }   // lax: otros sitios no pueden enviar formularios a nombre del usuario
}));

// Se ejecuta antes de cada ruta: "res.locals" son datos que TODAS las vistas pueden usar
app.use((req, res, next) => {
  res.locals.usuario = req.session.usuario;    // quién está conectado
  res.locals.aviso = req.session.aviso;        // mensaje pendiente ("Usuario creado", etc.)
  delete req.session.aviso;                    // se muestra una sola vez
  next();                                      // continúa con la ruta
});

app.use(rutas);

// Si cualquier ruta falla, el error llega aquí (así no repetimos try/catch en todas partes)
app.use((error, req, res, next) => {
  console.error(error);                        // el detalle sale en la terminal
  res.status(500).send('Ocurrió un error en el servidor. Intenta nuevamente.');
});

app.listen(puerto, () => console.log(`Servidor en http://localhost:${puerto}`));
