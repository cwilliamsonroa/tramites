// SCRIPT DEL PANEL: confirmar antes de eliminar y llenar las ventanas de "Editar"

// ---------- Confirmar eliminación ----------
// Prepara el modal de confirmación y guarda el formulario de borrado hasta que confirmes.
const ventanaEliminar = new bootstrap.Modal('#modalEliminar');
let formPendiente;                             // formulario que espera la confirmación

// Cada formulario con data-confirmar se detiene y primero pregunta
// Detiene el envío de formularios de borrar y abre el modal con su mensaje de confirmación.
document.querySelectorAll('form[data-confirmar]').forEach((form) => {
  form.addEventListener('submit', (evento) => {
    evento.preventDefault();                   // todavía no se envía
    formPendiente = form;
    document.getElementById('textoEliminar').textContent = form.dataset.confirmar;
    ventanaEliminar.show();
  });
});

// Si dice "Sí", ahora sí se envía
document.getElementById('btnEliminar').addEventListener('click', () => formPendiente.submit());

// ---------- Ventanas para editar categorías y subcategorías ----------
// Carga la ruta y los datos actuales en el modal de edición según el botón presionado.
document.querySelectorAll('.modal form[data-ruta]').forEach((form) => {
  // "show.bs.modal" es un aviso de Bootstrap: la ventana se está abriendo
  form.closest('.modal').addEventListener('show.bs.modal', (evento) => {
    const boton = evento.relatedTarget;        // el botón "Editar" que se apretó
    form.action = form.dataset.ruta + boton.dataset.id;
    form.elements.nombre.value = boton.dataset.nombre;
    if (form.elements.categoria) form.elements.categoria.value = boton.dataset.categoria;
  });
});
