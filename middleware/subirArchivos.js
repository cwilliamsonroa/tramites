// SUBIDA DE ARCHIVOS con la librería "multer".
// El campo "pdf" se guarda en public/docs y el campo "file" (imágenes del editor) en public/imagenes

const path = require('path');                  // ayuda a trabajar con nombres y carpetas
const multer = require('multer');

// Dónde y con qué nombre se guarda cada archivo
// Guarda PDFs en public/docs e imágenes en public/imagenes con nombre limpio y hora para evitar choques.
const almacen = multer.diskStorage({
  destination: (req, archivo, listo) => {
    listo(null, archivo.fieldname === 'pdf' ? 'public/docs' : 'public/imagenes');
  },
  filename: (req, archivo, listo) => {
    const extension = path.extname(archivo.originalname).toLowerCase();       // ".pdf"
    const nombre = path.basename(archivo.originalname, path.extname(archivo.originalname))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');            // cambia espacios y símbolos por guiones
    listo(null, `${Date.now()}-${nombre}${extension}`);   // la hora evita nombres repetidos
  }
});

// Solo se aceptan PDF en "pdf" e imágenes en "file"
function revisarTipo(req, archivo, listo) {
  const extension = path.extname(archivo.originalname).toLowerCase();
  const permitidas = archivo.fieldname === 'pdf' ? ['.pdf'] : ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  if (permitidas.includes(extension)) return listo(null, true);
  listo(new Error('Tipo de archivo no permitido.'));
}

const subir = multer({
  storage: almacen,
  fileFilter: revisarTipo,
  limits: { fileSize: 10 * 1024 * 1024 }       // máximo 10 MB por archivo
}).fields([
  { name: 'pdf', maxCount: 10 },
  { name: 'file', maxCount: 1 }
]);

// Si algo sale mal (archivo muy grande o de otro tipo) se responde con el motivo
function subirArchivos(req, res, next) {
  subir(req, res, (error) => {
    if (error) return res.status(400).send(error.message);
    next();
  });
}

module.exports = subirArchivos;
