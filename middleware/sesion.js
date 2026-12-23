// REVISIONES DE SEGURIDAD: se ejecutan ANTES de entrar a una ruta del panel.
// next() significa "todo bien, sigue adelante"

// Solo pasa quien inició sesión; si no, lo manda al login
function conSesion(req, res, next) {
  if (!req.session.usuario) return res.redirect('/admin/login');
  next();
}

// Solo pasa el administrador
function soloAdmin(req, res, next) {
  if (!req.session.usuario) return res.redirect('/admin/login');
  if (req.session.usuario.rol !== 'admin') {
    return res.status(403).send('Acceso denegado: solo el administrador puede hacer esto.');
  }
  next();
}

module.exports = { conSesion, soloAdmin };
