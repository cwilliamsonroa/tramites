// USUARIOS: listar, buscar, crear, cambiar rol y eliminar

const crypto = require('crypto');
const pool = require('../db');

const POR_PAGINA = 15;

// Guarda un mensaje en la sesión y vuelve a la página de usuarios
// Guarda un aviso en sesión, redirige a /admin/usuarios y arma el filtro de búsqueda para listar usuarios.
function volver(req, res, tipo, texto) {
  req.session.aviso = { tipo, texto };
  res.redirect('/admin/usuarios');
}

async function listar(req, res) {
  const texto = (req.query.q || '').trim();    // req.query = lo que va después del "?" en la dirección
  const buscado = `%${texto}%`;                // % significa "cualquier cosa antes o después"
  const donde = `WHERE usuario LIKE ? OR nombre LIKE ? OR idtramites_usuarios_admin LIKE ?
                 OR IF(fk_rol_id = 1, 'admin', 'editor') LIKE ?`;
  const datos = [buscado, buscado, buscado, buscado];

  // Primero se cuentan los resultados para saber cuántas páginas hay
  // Cuenta los usuarios filtrados, calcula el total de páginas y acota la página actual entre 1 y el máximo.
  const [conteo] = await pool.query(`SELECT COUNT(*) AS total FROM usuarios_admin ${donde}`, datos);
  const total = conteo[0].total;
  const paginas = Math.ceil(total / POR_PAGINA) || 1;
  const pagina = Math.min(Math.max(parseInt(req.query.page) || 1, 1), paginas);

  // Luego se trae solo la página actual
  // Trae la página actual de usuarios y valida que los datos del nuevo usuario no estén vacíos, cortos ni repetidos.
  const [usuarios] = await pool.query(
    `SELECT idtramites_usuarios_admin AS id, usuario, nombre,
            IF(fk_rol_id = 1, 'admin', 'editor') AS rol
     FROM usuarios_admin ${donde} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...datos, POR_PAGINA, (pagina - 1) * POR_PAGINA]);

  res.render('usuarios', { usuarios, texto, total, pagina, paginas });
}

async function crear(req, res) {
  const usuario = req.body.usuario.trim();
  const nombre = req.body.nombre.trim();
  const clave = req.body.clave;
  const rolId = req.body.rol === 'admin' ? 1 : 2;

  if (!usuario || !nombre || clave.length < 6) {
    return volver(req, res, 'warning', 'Completa usuario, nombre y clave (mínimo 6 caracteres).');
  }

  const [repetido] = await pool.query('SELECT 1 FROM usuarios_admin WHERE usuario = ?', [usuario]);
  if (repetido.length) return volver(req, res, 'danger', 'Ya existe un usuario con ese nombre de acceso.');


  // Hashea la clave y crea el usuario, actualiza su rol, o lo elimina impidiendo borrarse a sí mismo.
  const cifrada = crypto.createHash('sha256').update(clave).digest('hex');
  await pool.query('INSERT INTO usuarios_admin (nombre, usuario, contrasena, fk_rol_id) VALUES (?, ?, ?, ?)',
    [nombre, usuario, cifrada, rolId]);
  volver(req, res, 'success', `Se creó el usuario "${usuario}".`);
}

async function cambiarRol(req, res) {
  const rolId = req.body.rol === 'admin' ? 1 : 2;
  await pool.query('UPDATE usuarios_admin SET fk_rol_id = ? WHERE idtramites_usuarios_admin = ?',
    [rolId, req.params.id]);
  volver(req, res, 'success', 'Rol actualizado.');
}

async function eliminar(req, res) {
  // Nadie puede borrarse a sí mismo
  if (req.params.id == req.session.usuario.id) {
    return volver(req, res, 'warning', 'No puedes eliminar tu propio usuario.');
  }
  await pool.query('DELETE FROM usuarios_admin WHERE idtramites_usuarios_admin = ?', [req.params.id]);
  volver(req, res, 'success', 'Usuario eliminado.');
}

module.exports = { listar, crear, cambiarRol, eliminar };
