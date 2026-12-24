// Formulario de trámite: filtra subcategorías, sube/lista imágenes y configura TinyMCE
const formulario = document.getElementById('formTramite');
const categoria = document.getElementById('categoria');
const subcategoria = document.getElementById('subcategoria');
const listaImagenes = document.getElementById('listaImagenes');

const FUENTES = 'Arial=arial,helvetica,sans-serif; Calibri=calibri,sans-serif; Verdana=verdana,geneva; Tahoma=tahoma,arial; Georgia=georgia,palatino; Times New Roman=times new roman,times; Courier New=courier new,courier';
const TAMANOS = '8pt 10pt 11pt 12pt 14pt 16pt 18pt 20pt 24pt 28pt 36pt';
const PLUGINS = 'advlist autolink lists link image charmap preview anchor searchreplace visualblocks code fullscreen insertdatetime media table wordcount help';
const TOOLBAR = 'undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | forecolor backcolor | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link image media table | removeformat | code preview fullscreen';

// 1. Filtra subcategorías según la categoría elegida
function filtrarSubcategorias() {
  for (const op of subcategoria.options) {
    const visible = !categoria.value || !op.value || op.dataset.categoria === categoria.value;
    op.hidden = op.disabled = !visible;
  }
  if (subcategoria.selectedOptions[0]?.disabled) subcategoria.value = '';
}
categoria.addEventListener('change', filtrarSubcategorias);
filtrarSubcategorias();

// 2. Sube imágenes al servidor y registra la URL para limpiar huérfanas al guardar
async function subirImagen(imagen) {
  const datos = new FormData();
  datos.append('file', imagen.blob(), imagen.filename());

  const res = await fetch('/admin/tramites/subir-imagen', { method: 'POST', body: datos });
  if (!res.ok) throw new Error('No se pudo subir la imagen.');
  const { location } = await res.json();

  const oculto = document.createElement('input');
  oculto.type = 'hidden';
  oculto.name = 'imagenes_subidas';
  oculto.value = location;
  formulario.appendChild(oculto);
  return location; 
}

// 3. Lista las imágenes del editor con botones seguros para ver o quitar
function mostrarImagenes(editor) {
  listaImagenes.innerHTML = '';
  editor.getBody().querySelectorAll('img').forEach((img) => {
    const url = img.getAttribute('src') || '';
    const fila = document.createElement('li');
    fila.className = 'list-group-item d-flex align-items-center gap-2';
    fila.innerHTML = `
      <span class="text-truncate me-auto"></span>
      <a target="_blank" class="btn btn-sm btn-outline-secondary">Ver imagen</a>
      <button type="button" class="btn btn-sm btn-outline-danger">Quitar imagen</button>`;

    fila.querySelector('span').textContent = url.split('/').pop();
    fila.querySelector('a').href = url;
    fila.querySelector('button').onclick = () => {
      img.remove();
      mostrarImagenes(editor);
    };
    listaImagenes.appendChild(fila);
  });
}

// TinyMCE
tinymce.init({
  selector: '#detalle_tramite',
  license_key: 'gpl',
  height: 600,
  menubar: true,
  branding: false,
  promotion: false,
  language: 'es',
  language_url: 'https://cdn.jsdelivr.net/npm/tinymce-i18n@latest/langs7/es.js',
  plugins: PLUGINS,
  toolbar: TOOLBAR,
  toolbar_mode: 'wrap',
  font_family_formats: FUENTES,
  font_size_formats: TAMANOS,
  image_advtab: true,
  image_caption: true,
  image_title: true,
  file_picker_types: 'image',
  convert_urls: false,
  entity_encoding: 'raw',
  images_upload_handler: subirImagen,
  content_style: 'body { font-family: Arial, sans-serif; font-size: 14px; } img { max-width: 100%; height: auto; }',
  setup: (editor) => {
    editor.on('init change input SetContent NodeChange', () => mostrarImagenes(editor));
  }
});