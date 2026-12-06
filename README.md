# Eventos mundiales de seguridad de la IA

Dos agendas privadas, fuera de las webs de iaS y W4AIS para que no compitan con sus propios eventos y seminarios:

- **`ias.html`**: agenda de iaS, en español.
- **`w4ais.html`**: agenda de W4AIS, en inglés, con los eventos para mujeres y personas no binarias primero (grandes citas arriba; quedadas, charlas y webinars debajo).

Cada una tiene los próximos plazos de solicitud, una **ruta de viajes** sin solapes y la lista completa con filtros. No están enlazadas desde ninguna web y llevan `noindex` (y `robots.txt` lo prohíbe todo), así que solo las ve quien tenga el enlace. El repositorio sí es público.

## De dónde salen los datos

| Fuente | Agenda | Qué aporta |
| --- | --- | --- |
| [API pública de AISafety.com](https://aisafety.com/developers) | las dos | casi todos los eventos de seguridad de la IA y de altruismo eficaz, con plazos |
| `data/manual-ias.json` / `data/manual-w4ais.json` | cada una la suya | cumbres y congresos que la API no recoge (ONU, G20, Geneva AI Summit, AAAI, ICLR, ICML…) y, en W4AIS, las grandes citas de mujeres (CSW71, WiML, Grace Hopper India) |
| Calendarios de Luma de [WISE](https://luma.com/wisecommunity), [WAIE+](https://luma.com/waieplus) y los encuentros de mujeres de [BlueDot](https://luma.com/bluedotevents) | W4AIS | quedadas, charlas y webinars de mujeres en seguridad de la IA |

Cada entrada de las listas manuales lleva `sourceUrl`, la página de la que salen sus fechas. Si solo las da un tercero, va con `"confirmed": false` y la web lo marca como «fecha por confirmar».

## Cómo se actualiza

`.github/workflows/actualizar.yml` se ejecuta cada día a las 6:45 UTC: pasa las pruebas, ejecuta `scripts/actualizar.mjs`, y si `data/ias.json` o `data/w4ais.json` cambian los sube a `main`; GitHub Pages publica solo. Si la API de AISafety.com falla, no se toca nada y el workflow sale en rojo. Si falla un calendario de Luma, los demás siguen y la web lo indica en «Fuentes».

Para lanzarlo a mano: **Actions → Actualizar agendas → Run workflow**.

En el navegador, cada visita recalcula los días que quedan de cada plazo y oculta lo que ya ha pasado.

## La ruta

Se eligen los eventos presenciales que más pesan: cumbres y grandes congresos antes que quedadas. Entre dos eventos queda al menos un día para viajar dentro de un continente y dos entre continentes. En W4AIS, las grandes citas para mujeres suman más; una quedada para mujeres solo suma un punto, para que no desplace a un congreso.

## Cambiar cosas

- **Añadir una cumbre o un congreso**: una entrada en `data/manual-ias.json` y/o `data/manual-w4ais.json` (`id`, `name`, `start`, `end`, `location`, `category`, `url`, `sourceUrl`, `access`; opcionales `deadline`, `weight`, `women`, `confirmed`).
- **Añadir el calendario de Luma de otro grupo**: una línea en `CALENDARIOS_MUJERES`, en `scripts/actualizar.mjs`. WISA (Women in Safe AI, Londres) entrará cuando tenga calendario público.
- **Probar sin red**: `npm test` y `node scripts/actualizar.mjs --fixture=scripts/agenda/fixture-aisafety.json --salida=/tmp`.
- **Verla en local**: `npm run ver` y abre http://localhost:8000.

Pendiente de comprobar en la primera ejecución: que la API de AISafety.com devuelve los campos con los nombres que espera `scripts/agenda/core.mjs` (`startDate`, `applicationsClose`, `location`…). El registro del workflow dice cuántos registros llegan y cuántos tienen fecha. Hasta entonces, `data/*.json` trae una muestra de 18 eventos reales copiados de aisafety.com/events el 3 de diciembre de 2026.
