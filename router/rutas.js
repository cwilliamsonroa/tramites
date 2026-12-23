// RUTAS: dicen qué función se ejecuta según la dirección que se visita.
// router.get  = cuando se ABRE una página
// router.post = cuando se ENVÍA un formulario

const router = require('express').Router();

// Cada "controller" tiene las funciones de un tema
const api = require('../controllers/api.controller');
const auth = require('../controllers/auth.controller');
const tramites = require('../controllers/tramites.controller');
const categorias = require('../controllers/categorias.controller');
const usuarios = require('../controllers/usuarios.controller');

// Revisiones de seguridad y subida de archivos
const { conSesion, soloAdmin } = require('../middleware/sesion');
const subirArchivos = require('../middleware/subirArchivos');

// API: entrega datos a la página pública
router.get('/api/tramites', api.listar);
router.get('/api/tramites/:id/detalle', api.detalle);   // ":id" es un número que cambia

// Login
router.get('/admin/login', auth.mostrarLogin);
router.post('/admin/login', auth.entrar);
router.get('/admin/logout', auth.salir);

// Trámites (hay que haber iniciado sesión)
router.get('/admin/tramites/buscar', conSesion, tramites.buscar);
router.get('/admin/tramites/nuevo', conSesion, tramites.mostrarNuevo);
router.post('/admin/tramites/crear', conSesion, subirArchivos, tramites.crear);
router.post('/admin/tramites/subir-imagen', conSesion, subirArchivos, tramites.subirImagen);
router.get('/admin/tramites/editar/:id', conSesion, tramites.mostrarEditar);
router.post('/admin/tramites/editar/:id', conSesion, subirArchivos, tramites.editar);
router.post('/admin/tramites/documento/eliminar/:id', conSesion, tramites.eliminarDocumento);
router.post('/admin/tramites/eliminar/:id', soloAdmin, tramites.eliminar);

// Categorías y subcategorías (solo administrador)
router.get('/admin/categorias', soloAdmin, categorias.listar);
router.post('/admin/categorias', soloAdmin, categorias.crear);
router.post('/admin/categorias/editar/:id', soloAdmin, categorias.editar);
router.post('/admin/categorias/eliminar/:id', soloAdmin, categorias.eliminar);
router.post('/admin/subcategorias', soloAdmin, categorias.crearSub);
router.post('/admin/subcategorias/editar/:id', soloAdmin, categorias.editarSub);
router.post('/admin/subcategorias/eliminar/:id', soloAdmin, categorias.eliminarSub);

// Usuarios (solo administrador)
router.get('/admin/usuarios', soloAdmin, usuarios.listar);
router.post('/admin/usuarios', soloAdmin, usuarios.crear);
router.post('/admin/usuarios/rol/:id', soloAdmin, usuarios.cambiarRol);
router.post('/admin/usuarios/eliminar/:id', soloAdmin, usuarios.eliminar);

module.exports = router;
