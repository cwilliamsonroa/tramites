// LOGIN: entrar y salir del panel

const crypto = require('crypto');              // viene con Node, sirve para cifrar
const pool = require('../db');

function mostrarLogin(req, res) {
  if (req.session.usuario) return res.redirect('/admin/tramites/buscar');   // ya había entrado
  res.render('login', { error: null });        // dibuja view/login.ejs
}

async function entrar(req, res) {
  const usuario = (req.body.usuario || '').trim();     // trim() quita espacios sobrantes
  const clave = req.body.contrasena || '';

  // El "?" se reemplaza por el dato de forma segura (evita inyección SQL)
  const [filas] = await pool.query('SELECT * FROM usuarios_admin WHERE usuario = ?', [usuario]);
  const persona = filas[0];                            // si no existe, queda vacío

  // En la base la clave puede estar escrita normal o cifrada (SHA-256)
  const cifrada = crypto.createHash('sha256').update(clave).digest('hex');
  const claveCorrecta = clave && persona && (persona.contrasena === clave || persona.contrasena === cifrada);

  if (!claveCorrecta) {
    return res.render('login', { error: 'Usuario o contraseña incorrectos.' });
  }

  // Se guardan los datos en la sesión (rol 1 = administrador)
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
