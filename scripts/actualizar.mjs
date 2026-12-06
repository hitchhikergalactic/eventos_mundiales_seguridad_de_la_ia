// Genera las dos agendas de este repositorio:
// - data/ias.json   → ias.html, en español: API pública de AISafety.com + data/manual-ias.json.
// - data/w4ais.json → w4ais.html, en inglés: lo mismo + los calendarios de Luma de grupos de mujeres en seguridad
//   de la IA + data/manual-w4ais.json. Los eventos para mujeres y personas no binarias pesan más en su ruta.
// Lo ejecuta cada día .github/workflows/actualizar.yml. Si la API de AISafety.com falla o no trae eventos con fecha,
// no se toca ningún archivo y el proceso termina con error, para que el workflow salga en rojo.
//
// Pruebas sin red: node scripts/actualizar.mjs --fixture=scripts/agenda/fixture-aisafety.json --salida=/tmp
import { readFileSync } from 'node:fs';
import { fetchAISafety, normalizeAISafety, fetchLumaCalendars, loadManual, merge, route, isMajor, writeIfChanged } from './agenda/core.mjs';

const arg = (nombre) => process.argv.find((a) => a.startsWith(`--${nombre}=`))?.split('=').slice(1).join('=');
const raiz = new URL('../', import.meta.url);
const salida = (archivo) => (arg('salida') ? `${arg('salida')}/${archivo}` : new URL(`data/${archivo}`, raiz));
const REPO = 'https://github.com/hitchhikergalactic/eventos_mundiales_seguridad_de_la_ia/blob/main';

// Búsquedas en la API cuyos resultados se marcan como eventos para mujeres, aunque el título no lo diga.
const BUSQUEDAS_MUJERES = ['women', 'gender', 'non-binary', 'WiML'];
// Calendarios de Luma de grupos de mujeres en seguridad y ética de la IA. Cada dirección se ha comprobado en el enlace
// «Presented by» de alguno de sus eventos. WISA (Women in Safe AI, Londres) aún no tiene calendario público, solo un
// perfil: cuando lo tenga, se añade aquí.
const CALENDARIOS_MUJERES = [
  { slug: 'wisecommunity', host: 'WISE (Women in Safety and Ethics)', women: true },
  { slug: 'waieplus', host: 'WAIE+ (Women in AI Ethics)', women: true },
  // BlueDot organiza los encuentros de Women in AI Safety London; de su calendario solo se cogen los de mujeres.
  { slug: 'bluedotevents', host: 'BlueDot Impact', onlyWomen: true },
];

const fuente = (name, url, count, extra = {}) => ({ name, url, count, ...extra });

try {
  const fixture = arg('fixture') ? JSON.parse(readFileSync(arg('fixture'), 'utf8')) : null;
  const { raw, meta, matched } = await fetchAISafety({ queries: BUSQUEDAS_MUJERES, fixture });
  const api = raw.map((ev) => normalizeAISafety(ev, matched)).filter(Boolean);
  if (api.length === 0) throw new Error(`la API de AISafety.com devolvió ${raw.length} registros, ninguno con nombre y fecha`);
  const licencia = { license: meta.license ?? null, attribution: meta.attribution ?? null };
  const ahora = new Date().toISOString();

  // iaS
  const manualIas = loadManual(new URL('data/manual-ias.json', raiz));
  const eventosIas = merge([manualIas, api]).map((e) => ({ ...e, major: isMajor(e) }));
  const ias = {
    generatedAt: ahora,
    sources: [fuente('AISafety.com', 'https://aisafety.com/events', api.length, licencia), fuente('lista revisada a mano', `${REPO}/data/manual-ias.json`, manualIas.length)],
    events: eventosIas,
    route: route(eventosIas),
  };

  // W4AIS
  const luma = await fetchLumaCalendars(CALENDARIOS_MUJERES, { fixtures: fixture ? (fixture.luma ?? {}) : null });
  const manualW4ais = loadManual(new URL('data/manual-w4ais.json', raiz));
  const eventosW4ais = merge([manualW4ais, api, luma.events]).map((e) => ({ ...e, major: isMajor(e) }));
  const w4ais = {
    generatedAt: ahora,
    sources: [
      fuente('AISafety.com', 'https://aisafety.com/events', api.length, licencia),
      ...luma.report.map((r) => fuente(r.name, r.url, r.count, r.error ? { error: true } : {})),
      fuente('list checked by hand', `${REPO}/data/manual-w4ais.json`, manualW4ais.length),
    ],
    events: eventosW4ais,
    route: route(eventosW4ais, { womenBonus: 3 }),
  };

  console.log(`AISafety.com: ${raw.length} registros, ${api.length} con nombre y fecha.`);
  console.log(`Luma: ${luma.report.map((r) => `${r.url.replace('https://', '')} ${r.count}${r.error ? ' (error)' : ''}`).join(', ')}.`);
  console.log(`iaS: ${eventosIas.length} eventos, ruta de ${ias.route.length} tramos. ${writeIfChanged(salida('ias.json'), ias) ? 'Actualizado.' : 'Sin cambios.'}`);
  console.log(`W4AIS: ${eventosW4ais.length} eventos (${eventosW4ais.filter((e) => e.women).length} para mujeres), ruta de ${w4ais.route.length} tramos. ${writeIfChanged(salida('w4ais.json'), w4ais) ? 'Actualizado.' : 'Sin cambios.'}`);
} catch (error) {
  console.error(`actualizar: ${error.message}. No se ha tocado ningún archivo.`);
  process.exitCode = 1;
}
