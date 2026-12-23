// SCRIPT DEL FORMULARIO DE TRÁMITE: filtro de subcategorías y editor de texto

const formulario = document.getElementById('formTramite');
const categoria = document.getElementById('categoria');
const subcategoria = document.getElementById('subcategoria');
const listaImagenes = document.getElementById('listaImagenes');

// ---------- 1. Al elegir una categoría, solo aparecen sus subcategorías ----------
function filtrarSubcategorias() {
  for (const opcion of subcategoria.options) {
    // Se ve si no hay categoría elegida, si es la opción vacía o si coincide
    const visible = !categoria.value || !opcion.value || opcion.dataset.categoria === categoria.value;
    opcion.hidden = !visible;
    opcion.disabled = !visible;
  }
  if (subcategoria.selectedOptions[0].disabled) subcategoria.value = '';
}
categoria.addEventListener('change', filtrarSubcategorias);
filtrarSubcategorias();                        // también al abrir la página

// ---------- 2. Editor de texto TinyMCE ----------

// Envía al servidor la imagen que se insertó y devuelve su dirección
async function subirImagen(imagen) {
  const datos = new FormData();
  datos.append('file', imagen.blob(), imagen.filename());

  const respuesta = await fetch('/admin/tramites/subir-imagen', { method: 'POST', body: datos });
  if (!respuesta.ok) throw new Error('No se pudo subir la imagen.');
  const { location } = await respuesta.json();

  // Se anota en el formulario; si al guardar no está en el texto, el servidor la borra
  const oculto = document.createElement('input');
  oculto.type = 'hidden';
  oculto.name = 'imagenes_subidas';
  oculto.value = location;
  formulario.appendChild(oculto);

  return location;
}

// Lista las imágenes del texto, con botones para verlas o quitarlas
function mostrarImagenes(editor) {
  listaImagenes.innerHTML = '';
  editor.getBody().querySelectorAll('img').forEach((img) => {
    const direccion = img.getAttribute('src');
    const fila = document.createElement('li');
    fila.className = 'list-group-item d-flex align-items-center gap-2';
    fila.innerHTML = `
      <span class="text-truncate me-auto"></span>
      <a target="_blank" class="btn btn-sm btn-outline-secondary">Ver imagen</a>
      <button type="button" class="btn btn-sm btn-outline-danger">Quitar imagen</button>`;

    // Se asignan así (y no dentro del HTML) para que nadie pueda colar código
    fila.querySelector('span').textContent = direccion.split('/').pop();
    fila.querySelector('a').href = direccion;
    fila.querySelector('button').addEventListener('click', () => {
      img.remove();                            // se quita del texto; el archivo se borra al Guardar
      mostrarImagenes(editor);
    });
    listaImagenes.appendChild(fila);
  });
}

tinymce.init({
  selector: '#detalle_tramite',                // el textarea que se convierte en editor
  height: 280,
  menubar: false,
  plugins: 'lists link image code table',
  toolbar: 'undo redo | bold italic underline | bullist numlist | link image | removeformat code',
  image_title: true,
  file_picker_types: 'image',
  convert_urls: false,                         // deja las direcciones tal cual (/imagenes/...)
  entity_encoding: 'raw',                      // guarda tildes y ñ normales
  images_upload_handler: subirImagen,
  setup: (editor) => {
    // Cada vez que cambia el contenido se actualiza la lista
    editor.on('init change input SetContent', () => mostrarImagenes(editor));
  }
});
