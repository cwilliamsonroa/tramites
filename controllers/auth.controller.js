// LOGIN: entrar y salir del panel
// Importa crypto y la BD; mostrarLogin abre el login (o redirige si ya hay sesión) y entrar recibe usuario y clave limpios.
const crypto = require('crypto');              // viene con Node, sirve para cifrar
const pool = require('../db');

function mostrarLogin(req, res) {
  if (req.session.usuario) return res.redirect('/admin/tramites/buscar');   // ya había entrado
  res.render('login', { error: null });        // dibuja view/login.ejs
}

async function entrar(req, res) {
  const usuario = (req.body.usuario || '').trim();     // trim() quita espacios sobrantes
  const clave = req.body.contrasena || '';

  // Busca el usuario en usuarios_admin de forma segura (sin inyección SQL) y toma el primer resultado, o undefined si no existe.
  const [filas] = await pool.query('SELECT * FROM usuarios_admin WHERE usuario = ?', [usuario]);
  const persona = filas[0];                            // si no existe, queda vacío

// Compara la clave (en texto normal o cifrada en SHA-256) con la BD; si falla, vuelve al login con un error.
  const cifrada = crypto.createHash('sha256').update(clave).digest('hex');
  const claveCorrecta = clave && persona && (persona.contrasena === clave || persona.contrasena === cifrada);

  if (!claveCorrecta) {
    return res.render('login', { error: 'Usuario o contraseña incorrectos.' });
  }
// Guarda id, nombre y rol en la sesión (1 = admin, otro = editor) y redirige al panel; salir borra la sesión y vuelve al login.
  req.session.usuario = {
    id: persona.idtramites_usuarios_admin,
    nombre: persona.nombre || persona.usuario,
    rol: persona.fk_rol_id == 1 ? 'admin' : 'editor'
  };
  res.redirect('/admin/tramites/buscar');
}

function salir(req, res) {
  req.session.destroy(() => res.redirect('/admin/login'));   // borra la sesión
}

module.exports = { mostrarLogin, entrar, salir };
