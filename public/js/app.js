const SVG = 'http://www.w3.org/2000/svg';

// Crea un elemento con texto SEGURO (textContent, nunca innerHTML)
function crear(etiqueta, texto, clase) {
  const el = document.createElement(etiqueta);
  if (texto) el.textContent = texto;
  if (clase) el.className = clase;
  return el;
}

// Solo permite enlaces http/https (bloquea "javascript:" y similares)
function urlSegura(url) {
  try {
    const u = new URL(url, window.location.origin);
    return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '#';
  } catch {
    return '#';
  }
}

// Íconos SVG (trazados fijos, no vienen de la base de datos)
function svg(...trazos) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  trazos.forEach(d => {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    s.appendChild(p);
  });
  return s;
}
const iconoDocumento = () => svg('M7 3h8l4 4v14H7z', 'M15 3v4h4', 'M10 13l2 2 3-4');
const iconoInfo = () => svg('M12 21a9 9 0 100-18 9 9 0 000 18z', 'M12 11v5', 'M12 8h.01');
const iconoFlecha = () => svg('M5 12h14', 'M13 6l6 6-6 6');

// Tarjeta completa clicable
function tarjeta(t) {
  const a = crear('a', null, 'card');
  a.href = urlSegura(t.url_destino);
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.dataset.buscar = normalizar(`${t.titulo} ${t.descripcion} ${t.categoria} ${t.subcategoria || ''}`);

  a.appendChild(crear('p', t.titulo, 'card-titulo'));

  const pie = crear('div', null, 'card-pie');
  const icono = crear('span', null, 'icono');
  icono.appendChild(t.tipo_acceso === 'informacion' ? iconoInfo() : iconoDocumento());
  pie.appendChild(icono);

  const accion = crear('span', t.tipo_acceso === 'informacion' ? 'Ver información' : 'Ir al trámite', 'accion');
  accion.appendChild(iconoFlecha());
  pie.appendChild(accion);

  a.appendChild(pie);
  return a;
}

// Minúsculas y sin tildes, para buscar "transito" y encontrar "Tránsito"
function normalizar(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function filtrar(termino) {
  const q = normalizar(termino.trim());
  let visibles = 0;

  document.querySelectorAll('.card').forEach(c => {
    const coincide = !q || c.dataset.buscar.includes(q);
    c.hidden = !coincide;
    if (coincide) visibles++;
  });
  document.querySelectorAll('.grupo').forEach(g => {
    g.hidden = !g.querySelector('.card:not([hidden])');
  });
  ['sec-linea', 'sec-otros'].forEach(id => {
    const sec = document.getElementById(id);
    sec.hidden = !sec.querySelector('.card:not([hidden])');
  });
  document.getElementById('sin-resultados').hidden = visibles > 0;
}

async function cargarTramites() {
  const contEnLinea = document.getElementById('lista-tramites');
  const contOtros = document.getElementById('lista-otros');

  try {
    const respuesta = await fetch('/api/tramites');
    if (!respuesta.ok) throw new Error('Error de servidor');
    const tramites = await respuesta.json();

    // 1) Trámites en línea
    tramites
      .filter(t => t.categoria === 'Trámites en línea')
      .forEach(t => contEnLinea.appendChild(tarjeta(t)));

    // 2) Resto, agrupado por categoría y subcategoría
    const grupos = {};
    tramites
      .filter(t => t.categoria !== 'Trámites en línea')
      .forEach(t => {
        grupos[t.categoria] ??= {};
        const sub = t.subcategoria || '';
        grupos[t.categoria][sub] ??= [];
        grupos[t.categoria][sub].push(t);
      });

    for (const [categoria, subs] of Object.entries(grupos)) {
      for (const [sub, items] of Object.entries(subs)) {
        const grupo = crear('div', null, 'grupo');
        grupo.appendChild(crear('h3', categoria));
        if (sub) grupo.appendChild(crear('p', sub, 'subtitulo'));
        const cards = crear('div', null, 'cards cards-3');
        items.forEach(t => cards.appendChild(tarjeta(t)));
        grupo.appendChild(cards);
        contOtros.appendChild(grupo);
      }
    }
  } catch (error) {
    console.error(error);
    contEnLinea.appendChild(crear('p', 'No pudimos cargar los trámites. Intenta nuevamente en unos minutos.', 'mensaje'));
  }
}

const entrada = document.getElementById('q');
entrada.addEventListener('input', () => filtrar(entrada.value));
document.getElementById('form-buscar').addEventListener('submit', e => {
  e.preventDefault();
  filtrar(entrada.value);
});

cargarTramites();
