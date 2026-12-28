// CATEGORÍAS Y SUBCATEGORÍAS
// Conecta a la BD y define volver(), que guarda un aviso temporal en la sesión y redirige a /admin/categorias para mostrarlo.
const pool = require('../db');

// Guarda un mensaje en la sesión y vuelve a la página, donde se muestra
function volver(req, res, tipo, texto) {
  req.session.aviso = { tipo, texto };         // tipo: success (verde), warning o danger (rojo)
  res.redirect('/admin/categorias');
}

// Valida campos vacíos, ejecuta la consulta en la BD y avisa el resultado (capturando duplicados y registros en uso).
// Trae las categorías y subcategorías ordenadas desde MySQL y renderiza la vista categorias.ejs.
async function guardar(req, res, consulta, datos, exito) {
  // Ningún dato puede venir vacío
  if (datos.some((dato) => !dato)) return volver(req, res, 'warning', 'Completa todos los campos.');

  try {
    await pool.query(consulta, datos);
    volver(req, res, 'success', exito);
  } catch (error) {
    console.error(error);
    let texto = 'No se pudo completar la acción.';
    if (error.code === 'ER_DUP_ENTRY') texto = 'Ya existe un registro con ese nombre.';
    if (error.code === 'ER_ROW_IS_REFERENCED_2') texto = 'No se puede eliminar: tiene subcategorías o trámites asociados.';
    volver(req, res, 'danger', texto);
  }
}

async function listar(req, res) {
  const [categorias] = await pool.query(
    'SELECT idtramite_categoria AS id, nombre FROM tramite_categoria ORDER BY nombre');
  const [subcategorias] = await pool.query(
    `SELECT s.idtramite_sub_categoria AS id, s.nombre_sub_categoria AS nombre,
            s.fk_categoria_id AS categoriaId, c.nombre AS categoria
     FROM tramite_sub_categoria s
     LEFT JOIN tramite_categoria c ON c.idtramite_categoria = s.fk_categoria_id
     ORDER BY c.nombre, s.nombre_sub_categoria`);
  res.render('categorias', { categorias, subcategorias });
}

// Reutiliza guardar() para crear, editar y eliminar categorías y subcategorías en MySQL, y exporta todas las funciones del módulo.
// req.body = lo escrito en el formulario; req.params.id = el número de la dirección
const crear = (req, res) => guardar(req, res,
  'INSERT INTO tramite_categoria (nombre) VALUES (?)',
  [req.body.nombre.trim()], 'Categoría creada.');

const editar = (req, res) => guardar(req, res,
  'UPDATE tramite_categoria SET nombre = ? WHERE idtramite_categoria = ?',
  [req.body.nombre.trim(), req.params.id], 'Categoría actualizada.');

const eliminar = (req, res) => guardar(req, res,
  'DELETE FROM tramite_categoria WHERE idtramite_categoria = ?',
  [req.params.id], 'Categoría eliminada.');

const crearSub = (req, res) => guardar(req, res,
  'INSERT INTO tramite_sub_categoria (nombre_sub_categoria, fk_categoria_id) VALUES (?, ?)',
  [req.body.nombre.trim(), req.body.categoria], 'Subcategoría creada.');

const editarSub = (req, res) => guardar(req, res,
  'UPDATE tramite_sub_categoria SET nombre_sub_categoria = ?, fk_categoria_id = ? WHERE idtramite_sub_categoria = ?',
  [req.body.nombre.trim(), req.body.categoria, req.params.id], 'Subcategoría actualizada.');

const eliminarSub = (req, res) => guardar(req, res,
  'DELETE FROM tramite_sub_categoria WHERE idtramite_sub_categoria = ?',
  [req.params.id], 'Subcategoría eliminada.');

module.exports = { listar, crear, editar, eliminar, crearSub, editarSub, eliminarSub };
