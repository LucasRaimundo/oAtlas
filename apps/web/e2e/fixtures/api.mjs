// API de mentira para os testes de ponta a ponta: responde o contrato do ortelius com arquivos fixos.
// Node puro, sem dependências. Uso: node e2e/fixtures/api.mjs [porta]
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 8787);
const entitiesDir = new URL("./entities/", import.meta.url);
// Endereço que simula o ortelius fora do ar (cenário "API fora").
export const UNAVAILABLE_SLUG = "indisponivel";

const json = (response, status, body) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
};

createServer(async (request, response) => {
  const match = /^\/v1\/entities\/([a-z0-9-]+)$/.exec(new URL(request.url ?? "/", "http://x").pathname);
  if (!match) return json(response, 404, { detail: "Not Found" });
  const slug = match[1];
  if (slug === UNAVAILABLE_SLUG) return json(response, 503, { detail: "Banco de dados indisponível" });
  try {
    const body = await readFile(new URL(`${slug}.json`, entitiesDir), "utf8");
    response.writeHead(200, { "content-type": "application/json" });
    response.end(body);
  } catch {
    json(response, 404, { detail: "Entidade não encontrada" });
  }
}).listen(port, () => console.log(`API de mentira em http://localhost:${port}`));
