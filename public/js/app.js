// PÁGINA PÚBLICA: pide los trámites a la API, dibuja las tarjetas, busca y abre el modal

const modal = new bootstrap.Modal('#modal');   // la ventana emergente
const modalTitulo = document.getElementById('modal-titulo');
const modalCuerpo = document.getElementById('modal-cuerpo');
const listaLinea = document.getElementById('lista-linea');
const listaOtros = document.getElementById('lista-otros');
const mensaje = document.getElementById('mensaje');
const buscador = document.getElementById('q');

// ---------- Funciones de ayuda ----------

// Convierte símbolos como < > en texto normal, para que nadie meta código en la página
function limpiar(texto) {
  const caja = document.createElement('div');
  caja.textContent = texto || '';
  return caja.innerHTML.replaceAll('"', '&quot;');
}

// Solo acepta direcciones web (http, https) o rutas como /docs/...
function enlaceSeguro(url) {
  const texto = (url || '').trim();
  return /^(https?:\/\/|\/)/i.test(texto) ? limpiar(texto) : '#';
}

// Quita tildes y mayúsculas: así "Tránsito" se encuentra escribiendo "transito"
function normalizar(texto) {
  return (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// ---------- Tarjetas ----------

// "columna" es la clase de Bootstrap que define el ancho de la tarjeta
function crearTarjeta(tramite, columna) {
  const tipo = (tramite.tipo || '').toLowerCase();

  // Icono y texto según el tipo de trámite
  let icono = 'bi-file-earmark-check';
  let accion = 'Ir al trámite';
  if (tipo === 'imagenes') { icono = 'bi-image'; accion = 'Ver imágenes'; }
  if (tipo === 'informacion' || tramite.url) { icono = 'bi-info-circle'; accion = 'Ver información'; }

  const div = document.createElement('div');
  div.className = columna;
  // Texto en el que busca el buscador
  div.dataset.buscar = normalizar(
    `${tramite.titulo} ${tramite.descripcion} ${tramite.categoria} ${tramite.subcategoria}`);
  div.innerHTML = `
    <button type="button" class="card h-100 w-100 text-start">
      <span class="card-body d-flex flex-column justify-content-between gap-3 w-100">
        <span class="fw-medium">${limpiar(tramite.titulo)}</span>
        <span class="d-flex justify-content-between align-items-center">
          <i class="bi ${icono} fs-4 text-primary"></i>
          <span class="small text-body-secondary">${accion} <i class="bi bi-arrow-right"></i></span>
        </span>
      </span>
    </button>`;

  div.querySelector('button').addEventListener('click', () => abrirModal(tramite));
  return div;
}

async function cargarTramites() {
  const respuesta = await fetch('/api/tramites');     // pide los datos al servidor
  const tramites = await respuesta.json();
  const grupos = {};                                  // un bloque por cada título

  for (const tramite of tramites) {
    if (tramite.categoria === 'Trámites en línea') {
      listaLinea.appendChild(crearTarjeta(tramite, 'col-md-6'));   // 2 por fila
      continue;                                       // pasa al siguiente
    }

    const clave = `${tramite.categoria}|${tramite.subcategoria}`;
    if (!grupos[clave]) {                             // primera vez: se crea el bloque
      const esOtros = tramite.categoria === 'Otros trámites municipales';
      const grupo = document.createElement('div');
      grupo.className = 'grupo mt-4';
      grupo.innerHTML = `
        <h3 class="h6 fw-semibold mb-1">${limpiar(esOtros ? tramite.subcategoria : tramite.categoria)}</h3>
        <p class="small text-body-secondary mb-2">${limpiar(esOtros ? '' : tramite.subcategoria)}</p>
        <div class="row g-3"></div>`;
      listaOtros.appendChild(grupo);
      grupos[clave] = grupo.querySelector('.row');
    }
    grupos[clave].appendChild(crearTarjeta(tramite, 'col-md-6 col-lg-4'));   // 3 por fila
  }
  filtrar();                                          // por si ya habían escrito algo
}

// ---------- Buscador ----------
// Oculta las tarjetas que no coinciden con el buscador y cuenta cuántas quedan visibles.
function filtrar() {
  const texto = normalizar(buscador.value.trim());
  let encontrados = 0;

  document.querySelectorAll('[data-buscar]').forEach((tarjeta) => {
    const coincide = tarjeta.dataset.buscar.includes(texto);
    tarjeta.classList.toggle('d-none', !coincide);    // d-none = oculto en Bootstrap
    if (coincide) encontrados++;
  });

  // Oculta los títulos que se quedaron sin tarjetas
  // Oculta secciones sin tarjetas visibles y muestra el aviso de sin resultados si encontrados es 0.
  document.querySelectorAll('.grupo, #sec-linea, #sec-otros').forEach((bloque) => {
    bloque.classList.toggle('d-none', !bloque.querySelector('[data-buscar]:not(.d-none)'));
  });

  mensaje.textContent = 'No encontramos trámites con esa búsqueda. Prueba con otra palabra.';
  mensaje.classList.toggle('d-none', encontrados > 0);
}

// ---------- Modal ----------

// Arma el contenido: textos, imágenes, PDF y enlaces
function armarDetalle(datos, titulo) {
  let textos = '';
  const archivos = new Map();                         // dirección -> nombre (Map no repite)

  for (const d of datos.detalles) {
    if (d.titulo && d.titulo !== titulo) textos += `<h4 class="h6">${limpiar(d.titulo)}</h4>`;
    // El texto viene del editor con formato; por eso no se "limpia" (solo lo escribe el personal)
    if (d.texto) textos += `<div class="mb-3">${d.texto}</div>`;
    if (d.url) archivos.set(d.url.trim(), d.titulo || 'Ir al trámite');
  }
  datos.documentos.forEach((doc) => archivos.set((doc.url || '').trim(), doc.nombre));

  // Cada archivo va a su grupo según cómo termina su dirección
  // Junta fotos y botones en el detalle, y abre la ventana cargando los datos desde el servidor.
  let imagenes = '';
  let botones = '';
  archivos.forEach((nombre, url) => {
    const direccion = enlaceSeguro(url);
    if (direccion === '#') return;

    if (/\.(png|jpe?g|webp|gif)$/i.test(url)) {
      imagenes += `<div class="col"><img src="${direccion}" alt="${limpiar(nombre)}" class="img-fluid img-thumbnail"></div>`;
    } else {
      const esPdf = /\.pdf$/i.test(url);
      botones += `
        <a class="btn ${esPdf ? 'btn-outline-primary' : 'btn-primary'} btn-sm me-2 mb-2" href="${direccion}" target="_blank" rel="noopener">
          <i class="bi ${esPdf ? 'bi-file-earmark-pdf' : 'bi-box-arrow-up-right'}"></i> ${limpiar(nombre)}
        </a>`;
    }
  });

  if (imagenes) imagenes = `<div class="row row-cols-1 row-cols-md-3 g-3 mb-3">${imagenes}</div>`;
  if (botones) botones = `<p class="small text-body-secondary mb-2">Documentos y enlaces (se abren en otra pestaña):</p>${botones}`;

  return textos + imagenes + botones || '<p>Este trámite aún no tiene información disponible.</p>';
}

async function abrirModal(tramite) {
  modalTitulo.textContent = tramite.titulo;
  modalCuerpo.innerHTML = '<p class="text-center">Cargando…</p>';
  modal.show();

  const respuesta = await fetch(`/api/tramites/${tramite.id}/detalle`);
  if (!respuesta.ok) {
    modalCuerpo.innerHTML = '<p class="text-center">No pudimos cargar la información.</p>';
    return;
  }
  modalCuerpo.innerHTML = armarDetalle(await respuesta.json(), tramite.titulo);
}

// ---------- Inicio ----------
// Filtra al escribir y evita que el formulario recargue la página al enviar.
buscador.addEventListener('input', filtrar);          // filtra mientras se escribe
document.getElementById('form-buscar').addEventListener('submit', (evento) => {
  evento.preventDefault();                            // que no recargue la página
  filtrar();
});

// Si la carga falla, se avisa en la página
cargarTramites().catch(() => {
  mensaje.textContent = 'No pudimos cargar los trámites. Intenta nuevamente en unos minutos.';
  mensaje.classList.remove('d-none');
});
