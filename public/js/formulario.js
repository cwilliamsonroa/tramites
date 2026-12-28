// Formulario de trámite: filtra subcategorías, sube/lista imágenes y configura TinyMCE
const formulario = document.getElementById('formTramite'); // Busca el formulario principal del trámite en el HTML
const categoria = document.getElementById('categoria'); // Busca el selector de categoría (solo sirve para filtrar)
const subcategoria = document.getElementById('subcategoria'); // Busca el selector de subcategoría (sí se guarda)
const listaImagenes = document.getElementById('listaImagenes'); // Busca la lista donde se muestran las fotos del editor

const FUENTES = 'Arial=arial,helvetica,sans-serif; Calibri=calibri,sans-serif; Verdana=verdana,geneva; Tahoma=tahoma,arial; Georgia=georgia,palatino; Times New Roman=times new roman,times; Courier New=courier new,courier'; // Lista de letras disponibles en el menú de TinyMCE
const TAMANOS = '8pt 10pt 11pt 12pt 14pt 16pt 18pt 20pt 24pt 28pt 36pt'; // Tamaños de letra que puede elegir el usuario
const PLUGINS = 'advlist autolink lists link image charmap preview anchor searchreplace visualblocks code fullscreen insertdatetime media table wordcount help'; // Módulos extra de TinyMCE (tablas, fotos, videos, ver código, pantalla completa, etc.)
const TOOLBAR = 'undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | forecolor backcolor | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link image media table | removeformat | code preview fullscreen'; // Botones que aparecen en la barra superior del editor

// 1. Filtra subcategorías según la categoría elegida
function filtrarSubcategorias() { // Función que oculta subcategorías que no pertenecen a la categoría elegida
  for (const op of subcategoria.options) { // Revisa cada opción del select de subcategorías
    const visible = !categoria.value || !op.value || op.dataset.categoria === categoria.value; // Se muestra si no hay filtro, si es la opción vacía o si coincide su categoría
    op.hidden = op.disabled = !visible; // Oculta y bloquea las que no correspondan
  }
  if (subcategoria.selectedOptions[0]?.disabled) subcategoria.value = ''; // Si la subcategoría elegida quedó bloqueada, la limpia (el ?. evita error si no hay selección)
}
categoria.addEventListener('change', filtrarSubcategorias); // Cada vez que cambias de categoría, vuelve a filtrar
filtrarSubcategorias(); // Ejecuta el filtro apenas carga la página

// 2. Sube imágenes al servidor y registra la URL para limpiar huérfanas al guardar
async function subirImagen(imagen) { // TinyMCE llama esta función cuando pegas o subes una imagen
  const datos = new FormData(); // Crea un paquete para enviar archivos por HTTP
  datos.append('file', imagen.blob(), imagen.filename()); // Mete el archivo de imagen con su nombre original

  const res = await fetch('/admin/tramites/subir-imagen', { method: 'POST', body: datos }); // Envía la imagen al backend (Express)
  if (!res.ok) throw new Error('No se pudo subir la imagen.'); // Si el servidor respondió error, corta y avisa
  const { location } = await res.json(); // Lee la ruta final donde quedó guardada la imagen (ej. /imagenes/...)

  const oculto = document.createElement('input'); // Crea un campo invisible dentro del formulario
  oculto.type = 'hidden'; // No se ve en pantalla
  oculto.name = 'imagenes_subidas'; // Nombre con el que el backend recibe todas las imágenes subidas en esta sesión
  oculto.value = location; // Guarda la URL de la imagen
  formulario.appendChild(oculto); // Lo agrega al <form> para enviarlo al guardar el trámite
  return location; // Le devuelve la URL a TinyMCE para que la ponga en el <img src="..."> del editor
}

// 3. Lista las imágenes del editor con botones seguros para ver o quitar
function mostrarImagenes(editor) { // Arma la lista de abajo con las imágenes que están dentro del editor
  listaImagenes.innerHTML = ''; // Limpia la lista antes de volver a dibujarla
  editor.getBody().querySelectorAll('img').forEach((img) => { // Busca todas las etiquetas <img> actuales dentro de TinyMCE
    const url = img.getAttribute('src') || ''; // Toma la ruta de la imagen
    const fila = document.createElement('li'); // Crea un ítem de la lista
    fila.className = 'list-group-item d-flex align-items-center gap-2'; // Estilo Bootstrap en fila
    fila.innerHTML = `
      <span class="text-truncate me-auto"></span>
      <a target="_blank" class="btn btn-sm btn-outline-secondary">Ver imagen</a>
      <button type="button" class="btn btn-sm btn-outline-danger">Quitar imagen</button>`; // Estructura base de la fila (sin meter la URL directo como HTML)

    fila.querySelector('span').textContent = url.split('/').pop(); // Escribe solo el nombre del archivo como texto plano (evita XSS)
    fila.querySelector('a').href = url; // Pone el enlace para abrir la imagen en otra pestaña
    fila.querySelector('button').onclick = () => { // Al hacer clic en "Quitar imagen":
      img.remove(); // Borra la imagen del contenido del editor
      mostrarImagenes(editor); // Refresca la lista de abajo
    };
    listaImagenes.appendChild(fila); // Agrega la fila a la lista visible
  });
}

// TinyMCE: convierte el <textarea id="detalle_tramite"> en un editor tipo Word
tinymce.init({
  selector: '#detalle_tramite', // Indica qué textarea se transforma en editor
  license_key: 'gpl', // Usa la licencia libre GPL de TinyMCE v7 (sin pedir clave de pago)
  height: 600, // Alto del editor en píxeles
  menubar: true, // Muestra la barra de menús de arriba (Archivo, Editar, Tabla, etc.)
  branding: false, // Oculta la marca pequeña de TinyMCE en la esquina
  promotion: false, // Oculta avisos promocionales de planes pagos
  language: 'es', // Pide que la interfaz esté en español
  language_url: 'https://cdn.jsdelivr.net/npm/tinymce-i18n@latest/langs7/es.js', // De dónde descarga la traducción al español
  plugins: PLUGINS, // Activa los plugins definidos arriba
  toolbar: TOOLBAR, // Pone los botones definidos arriba
  toolbar_mode: 'wrap', // Si no caben todos los botones en una fila, baja a la siguiente en vez de cortarse
  font_family_formats: FUENTES, // Carga las fuentes del menú desplegable
  font_size_formats: TAMANOS, // Carga los tamaños del menú desplegable
  image_advtab: true, // Habilita pestaña avanzada al editar una imagen (márgenes, bordes, etc.)
  image_caption: true, // Permite poner pie de foto a las imágenes
  image_title: true, // Permite agregar atributo title a las imágenes
  file_picker_types: 'image', // Limita el selector de archivos a imágenes
  convert_urls: false, // Evita que TinyMCE reescriba o altere tus rutas relativas
  entity_encoding: 'raw', // Guarda tildes, ñ y caracteres tal cual (ej. "ñ" en vez de "&ntilde;")
  images_upload_handler: subirImagen, // Conecta el editor con tu función subirImagen() para subir fotos al servidor
  content_style: 'body { font-family: Arial, sans-serif; font-size: 14px; } img { max-width: 100%; height: auto; }', // CSS interno de la hoja editable (no afecta el portal público)
  setup: (editor) => { // Se ejecuta cuando el editor termina de prepararse
    editor.on('init change input SetContent NodeChange', () => mostrarImagenes(editor)); // Actualiza la lista de imágenes al iniciar, escribir, pegar o cambiar algo
  }
});