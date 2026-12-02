// Gera public/geo/labels.json a partir do Natural Earth: npm run geo:build
// Baixa uma versão fixa e confere o hash de cada arquivo; o resultado é versionado, então o build do site
// nunca baixa nada. Para atualizar a versão, troque VERSION e os hashes e revise o diff do JSON.
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

import { buildLabels } from "./geo-labels.mjs";

const VERSION = "v5.1.2";
const BASE = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson`;
const FILES = {
  countries: {
    name: "ne_110m_admin_0_countries.geojson",
    sha256: "6866c877d39cba9c357620878839b336d569f8c662d3cfab4cb1dbe2d39c977f",
  },
  cities: {
    name: "ne_50m_populated_places.geojson",
    sha256: "da4662b7bbfeb897d02f228c5839131dce27acff5717630f91ccff4f67828ee7",
  },
};
const OUTPUT = new URL("../public/geo/labels.json", import.meta.url);

async function download({ name, sha256 }) {
  // Cliente genérico, sem dados de quem roda o script.
  const response = await fetch(`${BASE}/${name}`, { headers: { "User-Agent": "atlas-geo-build" } });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const body = Buffer.from(await response.arrayBuffer());
  const digest = createHash("sha256").update(body).digest("hex");
  if (digest !== sha256) throw new Error(`${name}: hash ${digest} não confere com o esperado ${sha256}`);
  return JSON.parse(body.toString("utf8"));
}

const [countries, cities] = await Promise.all([download(FILES.countries), download(FILES.cities)]);
const labels = buildLabels({ countries, cities });
await mkdir(new URL(".", OUTPUT), { recursive: true });
await writeFile(OUTPUT, `${JSON.stringify(labels)}\n`);
console.log(
  `public/geo/labels.json: ${labels.continents.length} continentes, ${labels.countries.length} países, ` +
    `${labels.cities.length} cidades`,
);
