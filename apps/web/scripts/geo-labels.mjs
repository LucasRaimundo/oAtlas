// Transformação pura do Natural Earth nos rótulos do globo (public/geo/labels.json). Sem rede nem disco: o
// download fica em build-geo.mjs.

export const SOURCE = "Natural Earth v5.1.2 · domínio público · naturalearthdata.com";

// O Natural Earth não tem um arquivo bom de rótulos de continente; são poucos e não mudam.
export const CONTINENTS = [
  ["África", 20, 5],
  ["América do Norte", -100, 45],
  ["América do Sul", -60, -15],
  ["Antártida", 0, -82],
  ["Ásia", 90, 45],
  ["Europa", 15, 52],
  ["Oceania", 135, -25],
];

const round = (value) => Math.round(value * 100) / 100;

/** [nome, longitude, latitude, zoom mínimo]: o zoom de mapa web a partir do qual o nome aparece. */
function label(name, longitude, latitude, minZoom) {
  return [name, round(longitude), round(latitude), round(minZoom)];
}

const byZoomThenName = (a, b) => a[3] - b[3] || a[0].localeCompare(b[0], "pt-BR");

/** Países: nome em português, ponto de rótulo e `MIN_LABEL`. */
export function countryLabels(geojson) {
  return geojson.features
    .map(({ properties: p }) => label(p.NAME_PT || p.NAME, p.LABEL_X, p.LABEL_Y, p.MIN_LABEL))
    .sort(byZoomThenName);
}

/** Cidades: nome em português, posição e `MIN_ZOOM`. */
export function cityLabels(geojson) {
  return geojson.features
    .map(({ properties: p, geometry }) =>
      label(p.NAME_PT || p.NAME, geometry.coordinates[0], geometry.coordinates[1], p.MIN_ZOOM),
    )
    .sort(byZoomThenName);
}

export function buildLabels({ countries, cities }) {
  return {
    source: SOURCE,
    continents: CONTINENTS.map(([name, longitude, latitude]) => label(name, longitude, latitude, 0)),
    countries: countryLabels(countries),
    cities: cityLabels(cities),
  };
}
