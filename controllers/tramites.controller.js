// TRÁMITES: buscar, crear, editar, eliminar, y manejo de sus PDF e imágenes

const fs = require('fs/promises');             // para borrar archivos
const path = require('path');
const pool = require('../db');

const POR_PAGINA = 15;

// ---------- Funciones de ayuda ----------

// Busca dentro del texto del editor los nombres de las imágenes usadas
// Extrae del HTML las rutas de imágenes (imagenes/...) y decodifica caracteres como %20 para obtener los nombres limpios.
function buscarImagenes(html) {
  const encontradas = String(html || '').match(/imagenes\/[^"'?<>]+/g) || [];
  return encontradas.map((ruta) => decodeURI(ruta));      // decodeURI cambia %20 por espacio
}

// Borra un archivo de "public" SOLO si ningún trámite lo sigue usando
// Elimina de public/docs o public/imagenes solo archivos propios (no el logo) que ya no estén referenciados en MySQL.
async function borrarSiNadieLoUsa(ruta) {
  if (!ruta || /^https?:/.test(ruta)) return;             // los enlaces externos no son archivos nuestros
  const nombre = path.basename(ruta);                     // solo el nombre (evita salir de la carpeta)
  if (nombre === 'logoMunicipal.png') return;             // el logo nunca se borra

  const simple = `%${nombre}%`;
  const codificado = `%${encodeURI(nombre)}%`;            // por si está escrito con %20
  const [usos] = await pool.query(
    `SELECT 1 FROM tramite_detalle_tramite
       WHERE detalle_tramite LIKE ? OR detalle_tramite LIKE ? OR url LIKE ?
     UNION SELECT 1 FROM tramite_doc_tramite WHERE descripcion LIKE ?`,
    [simple, codificado, simple, simple]);
  if (usos.length) return;

  const carpeta = nombre.toLowerCase().endsWith('.pdf') ? 'docs' : 'imagenes';
  await fs.rm(path.join('public', carpeta, nombre), { force: true });   // force: no falla si ya no existe
}

// Trae las listas para los menús desplegables del formulario
// Carga categorías, subcategorías y tipos desde MySQL para rellenar los menús desplegables del formulario.
// Inserta en MySQL los PDF subidos (nombre original y ruta /docs/...) vinculados al detalle del trámite.
async function traerListas() {
  const [categorias] = await pool.query(
    'SELECT idtramite_categoria AS id, nombre FROM tramite_categoria ORDER BY nombre');
  const [subcategorias] = await pool.query(
    `SELECT idtramite_sub_categoria AS id, nombre_sub_categoria AS nombre, fk_categoria_id AS categoriaId
     FROM tramite_sub_categoria ORDER BY nombre`);
  const [tipos] = await pool.query(
    'SELECT idtramite_tipo_tramite AS id, nombre_tipo_tramite AS nombre FROM tramite_tipo_tramite ORDER BY id');
  return { categorias, subcategorias, tipos };
}

// Guarda los PDF que se acaban de subir, unidos al detalle del trámite
async function guardarPdfs(detalleId, archivos = []) {
  for (const archivo of archivos) {
    await pool.query(
      'INSERT INTO tramite_doc_tramite (fk_detalle_id, nombre_documento, descripcion) VALUES (?, ?, ?)',
      [detalleId, archivo.originalname, `/docs/${archivo.filename}`]);
  }
}

// ---------- Páginas ----------

// Tabla con buscador y páginas
// Busca trámites por texto (incluyendo vacíos con IFNULL), calcula la paginación y renderiza buscar-tramite.ejs con su página.
async function buscar(req, res) {
  const texto = (req.query.q || '').trim();
  const buscado = `%${texto}%`;
  // IFNULL evita que se pierdan los trámites sin subcategoría o sin tipo
  const desde = `FROM tramite_tramite t
    LEFT JOIN tramite_sub_categoria s ON s.idtramite_sub_categoria = t.fk_sub_categoria_id
    LEFT JOIN tramite_tipo_tramite tt ON tt.idtramite_tipo_tramite = t.fk_tipo_tramite_id
    WHERE t.nombre_tramite LIKE ? OR IFNULL(s.nombre_sub_categoria, '') LIKE ?
       OR IFNULL(tt.nombre_tipo_tramite, '') LIKE ? OR t.idtramite_tramite LIKE ?`;
  const datos = [buscado, buscado, buscado, buscado];

  const [conteo] = await pool.query(`SELECT COUNT(*) AS total ${desde}`, datos);
  const total = conteo[0].total;
  const paginas = Math.ceil(total / POR_PAGINA) || 1;
  const pagina = Math.min(Math.max(parseInt(req.query.page) || 1, 1), paginas);

  const [tramites] = await pool.query(
    `SELECT t.idtramite_tramite AS id, t.nombre_tramite AS nombre,
            s.nombre_sub_categoria AS subcategoria, tt.nombre_tipo_tramite AS tipo
     ${desde} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...datos, POR_PAGINA, (pagina - 1) * POR_PAGINA]);

  res.render('buscar-tramite', { tramites, texto, total, pagina, paginas });
}

// Formulario vacío
// Renderiza formulario-tramite.ejs con los menús cargados y los campos vacíos para crear un trámite nuevo.
async function mostrarNuevo(req, res) {
  res.render('formulario-tramite', { ...(await traerListas()), tramite: null, detalle: {}, pdfs: [] });
}

// Formulario con los datos del trámite
// Carga trámite, detalle, PDFs y listas desde MySQL (o redirige si no existe) para abrir formulario-tramite.ejs en modo edición.
async function mostrarEditar(req, res) {
  const id = req.params.id;
  const [tramites] = await pool.query(
    `SELECT t.*, s.fk_categoria_id FROM tramite_tramite t
     LEFT JOIN tramite_sub_categoria s ON s.idtramite_sub_categoria = t.fk_sub_categoria_id
     WHERE t.idtramite_tramite = ?`, [id]);
  if (!tramites.length) return res.redirect('/admin/tramites/buscar');

  const [detalles] = await pool.query(
    'SELECT * FROM tramite_detalle_tramite WHERE fk_tramite_id = ? ORDER BY idtramite_detalle_tramite', [id]);
  const [pdfs] = await pool.query(
    `SELECT doc.idtramite_doc_tramite AS id, doc.nombre_documento AS nombre, doc.descripcion AS url
     FROM tramite_doc_tramite doc
     JOIN tramite_detalle_tramite d ON d.idtramite_detalle_tramite = doc.fk_detalle_id
     WHERE d.fk_tramite_id = ? ORDER BY id`, [id]);

  res.render('formulario-tramite', {
    ...(await traerListas()),                  // "..." copia categorias, subcategorias y tipos
    tramite: tramites[0],
    detalle: detalles[0] || {},                // el formulario edita el primer detalle
    pdfs
  });
}

// ---------- Guardar y eliminar ----------

// Guarda un trámite NUEVO o los CAMBIOS de uno que ya existe
// Valida el nombre obligatorio y normaliza los campos del formulario (usando null o respaldo) antes de crear o actualizar el trámite.
async function guardar(req, res) {
  let id = req.params.id;                      // viene vacío cuando es nuevo
  const nombre = (req.body.nombre_tramite || '').trim();
  if (!nombre) return res.status(400).send('El nombre del trámite es obligatorio.');

  // "|| null" guarda vacío en la base cuando no se eligió 
  // Normaliza subcategoría, tipo, título, texto y URL del formulario (con null o el nombre como respaldo) para guardar en MySQL.
  const datos = [nombre, req.body.subcategoria || null, req.body.tipo || null];
  const titulo = req.body.titulo_detalle.trim() || nombre;
  const texto = req.body.detalle_tramite || '';
  const url = req.body.url.trim() || null;

  // 1) El trámite
  // Actualiza el trámite si existe id, o lo inserta como nuevo y rescata nuevo.insertId para los pasos siguientes.
  if (id) {
    await pool.query(
      `UPDATE tramite_tramite SET nombre_tramite = ?, fk_sub_categoria_id = ?, fk_tipo_tramite_id = ?
       WHERE idtramite_tramite = ?`, [...datos, id]);
  } else {
    const [nuevo] = await pool.query(
      'INSERT INTO tramite_tramite (nombre_tramite, fk_sub_categoria_id, fk_tipo_tramite_id) VALUES (?, ?, ?)', datos);
    id = nuevo.insertId;                       // número que le asignó la base
  }

  // 2) Su detalle (texto, título y enlace)
  // Busca el primer detalle del trámite (respaldando el texto previo) y lo actualiza o crea en MySQL para obtener su id.
  const [detalles] = await pool.query(
    `SELECT idtramite_detalle_tramite AS id, detalle_tramite AS texto
     FROM tramite_detalle_tramite WHERE fk_tramite_id = ? ORDER BY id LIMIT 1`, [id]);
  let detalle = detalles[0];
  const textoAnterior = detalle ? String(detalle.texto) : '';

  if (detalle) {
    await pool.query(
      `UPDATE tramite_detalle_tramite SET titulo_detalles = ?, detalle_tramite = ?, url = ?
       WHERE idtramite_detalle_tramite = ?`, [titulo, texto, url, detalle.id]);
  } else {
    const [nuevo] = await pool.query(
      'INSERT INTO tramite_detalle_tramite (fk_tramite_id, titulo_detalles, detalle_tramite, url) VALUES (?, ?, ?, ?)',
      [id, titulo, texto, url]);
    detalle = { id: nuevo.insertId };
  }

  // 3) Los PDF nuevos ("?." evita un error si no se subió ninguno)
  // Registra en MySQL los PDF recién subidos vinculados al detalle, evitando errores con ?. si no llegaron archivos.
  await guardarPdfs(detalle.id, req.files?.pdf);

  // 4) Limpieza: imágenes que se quitaron del texto o se subieron y no se usaron
  // Limpia imágenes huérfanas o quitadas del texto previo, guarda el aviso en sesión y redirige a editar el trámite.
  const subidas = [].concat(req.body.imagenes_subidas || []);   // siempre queda como lista
  for (const imagen of [...buscarImagenes(textoAnterior), ...subidas]) {
    await borrarSiNadieLoUsa(imagen);
  }

  req.session.aviso = { tipo: 'success', texto: 'Trámite guardado correctamente.' };
  res.redirect(`/admin/tramites/editar/${id}`);
}

// La llama el editor de texto cuando se inserta una imagen
// Recibe una imagen desde el editor y devuelve { location } con su ruta pública (o 400 si falta).
// Elimina un PDF de MySQL, limpia el archivo si no tiene más usos y redirige a editar el trámite.
// Obtiene el ID del trámite desde la URL para iniciar su eliminación y limpieza asociada.
function subirImagen(req, res) {
  const archivo = req.files?.file?.[0];
  if (!archivo) return res.status(400).send('No se recibió ninguna imagen.');
  res.json({ location: `/imagenes/${archivo.filename}` });      // el editor espera "location"
}

async function eliminarDocumento(req, res) {
  const [filas] = await pool.query(
    `SELECT doc.descripcion AS url, d.fk_tramite_id AS tramiteId
     FROM tramite_doc_tramite doc
     JOIN tramite_detalle_tramite d ON d.idtramite_detalle_tramite = doc.fk_detalle_id
     WHERE doc.idtramite_doc_tramite = ?`, [req.params.id]);
  if (!filas.length) return res.redirect('/admin/tramites/buscar');

  await pool.query('DELETE FROM tramite_doc_tramite WHERE idtramite_doc_tramite = ?', [req.params.id]);
  await borrarSiNadieLoUsa(filas[0].url);

  req.session.aviso = { tipo: 'success', texto: 'PDF eliminado.' };
  res.redirect(`/admin/tramites/editar/${filas[0].tramiteId}`);
}

async function eliminar(req, res) {
  const id = req.params.id;

  // Antes de borrar se anotan sus archivos
// Guarda las rutas de PDFs e imágenes del trámite antes de borrarlo para poder limpiar lo que quede sin uso.
  const [docs] = await pool.query(
    `SELECT doc.descripcion AS url FROM tramite_doc_tramite doc
     JOIN tramite_detalle_tramite d ON d.idtramite_detalle_tramite = doc.fk_detalle_id
     WHERE d.fk_tramite_id = ?`, [id]);
  const [detalles] = await pool.query(
    'SELECT detalle_tramite AS texto FROM tramite_detalle_tramite WHERE fk_tramite_id = ?', [id]);

  // Se borra en orden: primero documentos, luego detalles y al final el trámite
  await pool.query(
    `DELETE doc FROM tramite_doc_tramite doc
     JOIN tramite_detalle_tramite d ON d.idtramite_detalle_tramite = doc.fk_detalle_id
     WHERE d.fk_tramite_id = ?`, [id]);
  await pool.query('DELETE FROM tramite_detalle_tramite WHERE fk_tramite_id = ?', [id]);
  await pool.query('DELETE FROM tramite_tramite WHERE idtramite_tramite = ?', [id]);

  const archivos = docs.map((doc) => doc.url);
  detalles.forEach((d) => archivos.push(...buscarImagenes(d.texto)));
  for (const archivo of archivos) await borrarSiNadieLoUsa(archivo);

  req.session.aviso = { tipo: 'success', texto: 'Trámite eliminado.' };
  res.redirect('/admin/tramites/buscar');
}

// "crear" y "editar" usan la misma función
module.exports = { buscar, mostrarNuevo, mostrarEditar, crear: guardar, editar: guardar, subirImagen, eliminarDocumento, eliminar };
