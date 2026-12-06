// Pinta una agenda a partir de data/<nombre>.json. Cada página llama a pintarAgenda({ datos, idioma, mujeresPrimero }).
// Todo se calcula con la fecha de quien visita: se ocultan los eventos pasados y se cuentan los días de cada plazo.
// Los textos que vienen de los datos se escapan siempre antes de entrar en el HTML.

const TEXTOS = {
  es: {
    locale: 'es-ES',
    cats: { safety: 'Seguridad de la IA', ea: 'Altruismo eficaz', governance: 'Gobernanza y advocacy', ml: 'Congresos de IA' },
    mujeres: 'Para mujeres y personas no binarias',
    plazos: 'Próximos plazos de solicitud', cierra: 'Cierra el', dia: 'día', dias: 'días', hoy: 'Hoy',
    tabRuta: 'Ruta de viajes', tabTodos: 'Todos los eventos', todos: 'Todos',
    buscar: 'Buscar por evento, ciudad u organizador', presencial: 'Solo presenciales', abierta: 'Solicitud abierta',
    mostrando: (n, t) => `Mostrando ${n} de ${t} eventos.`, vacio: 'No hay eventos con estos filtros.',
    porAnunciar: 'Fechas por anunciar', porFijar: 'Por fijar', enLinea: 'En línea', yEnLinea: ' y en línea',
    porConfirmar: 'Fecha por confirmar', enRuta: (n) => `En la ruta · tramo ${n}`,
    solicitud: (f, q) => `Solicitud hasta el ${f} (${q})`, cerrada: (f) => `Plazo cerrado el ${f}`,
    quedan: (n) => (n === 0 ? 'cierra hoy' : n === 1 ? 'queda 1 día' : `quedan ${n} días`),
    solicitarAntes: (f, q) => `Solicitar antes del ${f} · ${q}`,
    notaRuta: (n) => `${n} tramos. Se eligen los eventos presenciales que más pesan (cumbres y grandes congresos antes que quedadas locales), dejando al menos un día para viajar dentro de un continente y dos entre continentes. Los que chocan siguen en «Todos los eventos».`,
    fuentes: 'Fuentes', y: ' y ', noDisponible: 'no disponible hoy',
    finFuentes: 'Las cumbres que no están en AISafety.com se revisan a mano y enlazan a la página de la que salen sus fechas.',
    datosDel: (f) => `Se actualiza cada día. Datos del ${f}.`,
    mayores: 'Para mujeres y personas no binarias: grandes citas', comunidad: 'Quedadas, charlas y webinars',
  },
  en: {
    locale: 'en-GB',
    cats: { safety: 'AI safety', ea: 'Effective altruism', governance: 'Governance & advocacy', ml: 'AI conferences' },
    mujeres: 'For women & non-binary people',
    plazos: 'Next application deadlines', cierra: 'Closes', dia: 'day', dias: 'days', hoy: 'Today',
    tabRuta: 'Travel route', tabTodos: 'All events', todos: 'All',
    buscar: 'Search by event, city or organiser', presencial: 'In person only', abierta: 'Applications open',
    mostrando: (n, t) => `Showing ${n} of ${t} events.`, vacio: 'No events match these filters.',
    porAnunciar: 'Dates to be announced', porFijar: 'TBA', enLinea: 'Online', yEnLinea: ' and online',
    porConfirmar: 'Date to be confirmed', enRuta: (n) => `On the route · leg ${n}`,
    solicitud: (f, q) => `Apply by ${f} (${q})`, cerrada: (f) => `Applications closed on ${f}`,
    quedan: (n) => (n === 0 ? 'closes today' : n === 1 ? '1 day left' : `${n} days left`),
    solicitarAntes: (f, q) => `Apply by ${f} · ${q}`,
    notaRuta: (n) => `${n} legs. The route picks the in-person events that matter most (summits and major conferences before local meetups, with extra weight for major events for women and non-binary people), leaving at least one day to travel within a continent and two between continents. Events that clash are still under “All events”.`,
    fuentes: 'Sources', y: ' and ', noDisponible: 'unavailable today',
    finFuentes: 'Summits that AISafety.com does not list are checked by hand and link to the page their dates come from.',
    datosDel: (f) => `Updated every day. Data from ${f}.`,
    mayores: 'For women & non-binary people: major events', comunidad: 'Community meetups, talks and webinars',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const D = (s) => new Date(`${s}T00:00:00Z`);
const pad = (n) => String(n).padStart(2, '0');
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dias = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const enlace = (url, texto) => (url && /^https?:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(texto)}</a>` : esc(texto));

export function pintarAgenda({ datos, idioma, mujeresPrimero = false }) {
  const T = TEXTOS[idioma];
  const fmt = (s, o) => new Intl.DateTimeFormat(T.locale, { timeZone: 'UTC', ...o }).format(D(s));
  const corta = (s) => fmt(s, { day: 'numeric', month: 'short' });
  const larga = (s) => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
  const rango = (a, b) => (a === b ? larga(a) : `${corta(a)} – ${larga(b)}`);
  const mes = (m) => { const t = fmt(`${m}-01`, { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
  const hoy = hoyLocal();
  const $ = (s) => document.querySelector(s);

  const eventos = datos.events.filter((e) => !e.start || (e.end ?? e.start) >= hoy);
  const porId = Object.fromEntries(datos.events.map((e) => [e.id, e]));
  const tramos = datos.route.filter((t) => t.end >= hoy);
  const tramoDe = {};
  tramos.forEach((t, i) => t.ids.forEach((id) => (tramoDe[id] = i + 1)));
  const abierta = (e) => e.deadline && e.deadline >= hoy;
  const planificable = (e) => abierta(e) && e.start && e.deadline < e.start; // no la inscripción del mismo día

  $('[data-actualizado]').textContent = T.datosDel(larga(datos.generatedAt.slice(0, 10)));

  // Tarjeta de un evento
  const fecha = (e) => (e.start
    ? `<b>${D(e.start).getUTCDate()}</b><span>${e.end && e.end !== e.start ? `– ${esc(corta(e.end))}` : esc(fmt(e.start, { month: 'short' }))}</span>`
    : `<span>${esc(T.porFijar)}</span>`);
  const lugar = (e) => (e.mode === 'online' ? T.enLinea : e.location ? e.location + (e.mode === 'hybrid' ? T.yEnLinea : '') : '');
  const estado = (e) => {
    if (!e.deadline) return '';
    if (abierta(e)) return `<p class="est">${esc(T.solicitud(corta(e.deadline), T.quedan(dias(hoy, e.deadline))))}</p>`;
    return `<p class="est ce">${esc(T.cerrada(corta(e.deadline)))}</p>`;
  };
  const tarjeta = (e, { conMujeres = true } = {}) => `
    <article class="ev">
      <div class="fd">${fecha(e)}</div>
      <div>
        <h3>${enlace(e.url, e.name)}</h3>
        <div class="meta">
          ${conMujeres && mujeresPrimero && e.women ? `<span class="pill w">${esc(T.mujeres)}</span>` : ''}
          <span class="pill">${esc(T.cats[e.category] ?? e.category)}</span>
          ${lugar(e) ? `<span>${esc(lugar(e))}</span>` : ''}
          ${e.host ? `<span>· ${esc(e.host)}</span>` : ''}
          ${e.confirmed === false ? `<span class="pill u">${esc(T.porConfirmar)}</span>` : ''}
        </div>
        ${estado(e)}
        ${e.access ? `<p class="acc">${esc(e.access)}</p>` : ''}
        ${tramoDe[e.id] ? `<div class="rt">${esc(T.enRuta(tramoDe[e.id]))}</div>` : ''}
      </div>
    </article>`;

  // Sección de mujeres (solo W4AIS): primero las grandes citas, debajo una lista compacta de quedadas y charlas
  if (mujeresPrimero) {
    const deMujeres = eventos.filter((e) => e.women).sort((a, b) => (a.start ?? '9999').localeCompare(b.start ?? '9999'));
    const mayores = deMujeres.filter((e) => e.major !== false);
    const comunidad = deMujeres.filter((e) => e.major === false);
    $('[data-mujeres]').innerHTML =
      (mayores.length ? `<h2>${esc(T.mayores)}</h2>${mayores.map((e) => tarjeta(e, { conMujeres: false })).join('')}` : '') +
      (comunidad.length ? `<h2>${esc(T.comunidad)}</h2><ul class="mini">${comunidad.map((e) => `<li><span class="d">${e.start ? esc(corta(e.start)) : esc(T.porFijar)}</span><span>${enlace(e.url, e.name)}<small> · ${esc(e.mode === 'online' ? T.enLinea : e.city ?? e.location ?? '')}${e.host ? ` · ${esc(e.host)}` : ''}</small></span></li>`).join('')}</ul>` : '');
  }

  // Plazos
  const plazos = eventos.filter(planificable).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 4);
  $('[data-plazos]').innerHTML = plazos.length ? `<h2>${esc(T.plazos)}</h2><div class="plazos">${plazos.map((e) => {
    const n = dias(hoy, e.deadline);
    return `<a class="pz" href="${esc(/^https?:/.test(e.url ?? '') ? e.url : '#')}" target="_blank" rel="noopener"><b>${n === 0 ? esc(T.hoy) : `${n}<small>${esc(n === 1 ? T.dia : T.dias)}</small>`}</b><strong>${esc(e.name)}</strong><span>${esc(T.cierra)} ${esc(corta(e.deadline))}${e.city ? ` · ${esc(e.city)}` : ''}</span></a>`;
  }).join('')}</div>` : '';

  // Ruta
  $('[data-ruta]').innerHTML = `<p class="nota">${esc(T.notaRuta(tramos.length))}</p><ol class="ruta">${tramos.map((t, i) => {
    const evs = t.ids.map((id) => porId[id]).filter(Boolean);
    const pl = evs.filter(planificable).map((e) => e.deadline).sort()[0];
    return `<li class="tr"><span class="nb">${i + 1}</span><div>
      <span class="fe">${esc(rango(t.start, t.end))}</span>
      <div class="ci">${esc(t.city)}</div>
      <ul>${evs.map((e) => `<li>${enlace(e.url, e.name)} <small>· ${esc(mujeresPrimero && e.women ? T.mujeres : T.cats[e.category] ?? e.category)}${e.confirmed === false ? ` · ${esc(T.porConfirmar.toLowerCase())}` : ''}</small></li>`).join('')}</ul>
      ${pl ? `<span class="lp">${esc(T.solicitarAntes(corta(pl), T.quedan(dias(hoy, pl))))}</span>` : ''}
    </div></li>`;
  }).join('')}</ol>`;

  // Todos los eventos, con filtros
  const cats = [...(mujeresPrimero ? [['women', T.mujeres]] : []), ...Object.entries(T.cats)];
  const st = { cat: 'todos', q: '', presencial: false, abierta: false };
  const pasa = (e, conCat = true) => {
    if (conCat && st.cat !== 'todos' && (st.cat === 'women' ? !e.women : e.category !== st.cat)) return false;
    if (st.presencial && e.mode === 'online') return false;
    if (st.abierta && !abierta(e)) return false;
    if (st.q) { const q = sinTildes(st.q); if (![e.name, e.location, e.host, e.type].some((x) => sinTildes(x).includes(q))) return false; }
    return true;
  };
  $('[data-buscar]').placeholder = T.buscar;
  $('[data-buscar]').setAttribute('aria-label', T.buscar);
  $('[data-txt-presencial]').textContent = T.presencial;
  $('[data-txt-abierta]').textContent = T.abierta;
  const pintarLista = () => {
    const base = eventos.filter((e) => pasa(e, false));
    $('[data-chips]').innerHTML = [['todos', T.todos], ...cats].map(([k, v]) => {
      const n = k === 'todos' ? base.length : base.filter((e) => (k === 'women' ? e.women : e.category === k)).length;
      return `<button type="button" class="chip" data-cat="${k}" aria-pressed="${st.cat === k}">${esc(v)}<span class="n">${n}</span></button>`;
    }).join('');
    const vis = eventos.filter((e) => pasa(e));
    const grupos = [];
    vis.filter((e) => e.start).sort((a, b) => a.start.localeCompare(b.start)).forEach((e) => {
      const m = e.start.slice(0, 7);
      const g = grupos.find((x) => x[0] === m);
      g ? g[1].push(e) : grupos.push([m, [e]]);
    });
    const sinFecha = vis.filter((e) => !e.start);
    $('[data-lista]').innerHTML = grupos.map(([m, evs]) => `<h2>${esc(mes(m))} · ${evs.length}</h2>${evs.map((e) => tarjeta(e)).join('')}`).join('')
      + (sinFecha.length ? `<h2>${esc(T.porAnunciar)} · ${sinFecha.length}</h2>${sinFecha.map((e) => tarjeta(e)).join('')}` : '')
      || `<p class="vacio">${esc(T.vacio)}</p>`;
    $('[data-conteo]').textContent = T.mostrando(vis.length, eventos.length);
  };
  $('[data-chips]').addEventListener('click', (ev) => { const b = ev.target.closest('.chip'); if (b) { st.cat = b.dataset.cat; pintarLista(); } });
  let espera;
  $('[data-buscar]').addEventListener('input', (ev) => { clearTimeout(espera); espera = setTimeout(() => { st.q = ev.target.value.trim(); pintarLista(); }, 150); });
  $('[data-presencial]').addEventListener('change', (ev) => { st.presencial = ev.target.checked; pintarLista(); });
  $('[data-abierta]').addEventListener('change', (ev) => { st.abierta = ev.target.checked; pintarLista(); });
  pintarLista();

  // Pestañas, con #ruta / #todos en la URL
  const tabs = [['ruta', T.tabRuta], ['todos', T.tabTodos]];
  $('[data-tabs]').innerHTML = tabs.map(([k, v]) => `<button class="tab" role="tab" data-vista="${k}">${esc(v)}</button>`).join('');
  const vista = () => {
    const v = location.hash === '#todos' ? 'todos' : 'ruta';
    document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.vista === v)));
    $('[data-ruta]').hidden = v !== 'ruta';
    $('[data-todos]').hidden = v !== 'todos';
  };
  $('[data-tabs]').addEventListener('click', (ev) => { const t = ev.target.closest('.tab'); if (t) { history.replaceState(null, '', `#${t.dataset.vista}`); vista(); } });
  window.addEventListener('hashchange', vista);
  vista();

  // Fuentes
  $('[data-fuentes]').innerHTML = `${esc(T.fuentes)}: ${datos.sources.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a> (${f.error ? esc(T.noDisponible) : f.count})${f.attribution ? ` · ${esc(f.attribution)}` : ''}${f.license ? ` · ${esc(f.license)}` : ''}`).join(', ')}. ${esc(T.finFuentes)}`;
}

export async function cargarAgenda(opciones) {
  const res = await fetch(opciones.url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${opciones.url}: ${res.status}`);
  pintarAgenda({ ...opciones, datos: await res.json() });
}
