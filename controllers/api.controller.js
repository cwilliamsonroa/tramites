// API: responde con datos (JSON) que usa la página pública (public/js/app.js)

const pool = require('../db');

// Devuelve en JSON todos los trámites con su categoría, subcategoría, tipo y primer detalle para armar las tarjetas públicas.
async function listar(req, res) {
  // LEFT JOIN une las tablas. Si un trámite tiene varios detalles, se usa el primero (MIN)
  const [tramites] = await pool.query(`
    SELECT t.idtramite_tramite    AS id,
           t.nombre_tramite       AS titulo,
           c.nombre               AS categoria,
           s.nombre_sub_categoria AS subcategoria,
           tt.nombre_tipo_tramite AS tipo,
           d.detalle_tramite      AS descripcion,
           d.url                  AS url
    FROM tramite_tramite t
    LEFT JOIN tramite_sub_categoria s   ON s.idtramite_sub_categoria = t.fk_sub_categoria_id
    LEFT JOIN tramite_categoria c       ON c.idtramite_categoria = s.fk_categoria_id
    LEFT JOIN tramite_tipo_tramite tt   ON tt.idtramite_tipo_tramite = t.fk_tipo_tramite_id
    LEFT JOIN tramite_detalle_tramite d ON d.idtramite_detalle_tramite =
      (SELECT MIN(idtramite_detalle_tramite) FROM tramite_detalle_tramite
       WHERE fk_tramite_id = t.idtramite_tramite)
    ORDER BY t.idtramite_tramite`);
  res.json(tramites);                          // envía la lista en formato JSON
}

// Busca en MySQL todos los bloques de detalle de un trámite (por su ID de URL) para mostrarlos en la ventana emergente.
async function detalle(req, res) {
  const id = req.params.id;                    // el número que viene en la dirección

  const [detalles] = await pool.query(
    `SELECT idtramite_detalle_tramite AS id, titulo_detalles AS titulo, detalle_tramite AS texto, url
     FROM tramite_detalle_tramite WHERE fk_tramite_id = ? ORDER BY id`, [id]);

// Busca los documentos del trámite (por su ID), devuelve { detalles, documentos } en JSON y exporta listar y detalle.
  const [documentos] = await pool.query(
    `SELECT doc.nombre_documento AS nombre, doc.descripcion AS url
     FROM tramite_doc_tramite doc
     JOIN tramite_detalle_tramite d ON d.idtramite_detalle_tramite = doc.fk_detalle_id
     WHERE d.fk_tramite_id = ? ORDER BY doc.idtramite_doc_tramite`, [id]);

  res.json({ detalles, documentos });
}

module.exports = { listar, detalle };
