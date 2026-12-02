# Atlas — web

```bash
cp .env.example .env.local   # preencher o token do Cesium ion
npm install
npm run dev
```

Node 24 (`.nvmrc`). Testes de unidade: `npm test`. De ponta a ponta: `npm run test:e2e` (ver abaixo).

## API do ortelius

A página lê a API no servidor, pelo endereço em `ORTELIUS_API_URL` (só do servidor). O contrato vem do OpenAPI
do `ortelius`: `lib/api/openapi.json` é o snapshot versionado e `lib/api/generated/` traz os schemas Zod gerados a
partir dele (não edite à mão). Respostas fora do contrato viram erro controlado; seções inválidas são descartadas e
registradas no log.

```bash
npm run api:sync    # com o ortelius rodando: atualiza o snapshot e regenera os schemas
npm run api:check   # falha se os schemas gerados não batem com o snapshot commitado
```

## Testes de ponta a ponta

O Playwright percorre a página da entidade num navegador de verdade, no desktop (1440 px) e no celular (Pixel 7).
Não depende do `ortelius`: os testes sobem sozinhos uma API de mentira e um build de produção próprio.

```bash
npx playwright install chromium   # só na primeira vez, ou quando a versão do Playwright mudar
npm run test:e2e
npx playwright show-report        # relatório da última execução
```

- **API de mentira** (`e2e/fixtures/api.mjs`, porta 8787): serve `GET /v1/entities/{slug}` a partir de
  `e2e/fixtures/entities/{slug}.json`. Slug sem arquivo responde 404; `indisponivel` responde 503 (cenário "API
  fora").
- **Build próprio** (porta 3100, pasta `.next-e2e`): a rewrite de `/midia` é fixada no build e aponta para a API de
  mentira, então o build dos testes não serve para desenvolvimento, e vice-versa. O `.next` do dia a dia não é
  tocado. Fora do CI, um servidor que já esteja nessas portas é reaproveitado: depois de mudar o código, pare-o
  para os testes usarem um build novo.
- Quando um teste falha, o registro da execução fica em `test-results/` (abra com `npx playwright show-trace`).

**Para acrescentar uma entidade de teste**, crie `e2e/fixtures/entities/{slug}.json` no formato da resposta da API.
O teste `lib/api/__tests__/e2e-fixtures.test.ts` (no `npm test`) confere cada arquivo contra o contrato gerado do
OpenAPI: se o contrato mudar no `api:sync`, ajuste os arquivos junto, para os testes nunca usarem dados que a API
real não produziria. Prefira entidades sem capa: as imagens passariam pela API de mentira, que não as serve.

Os seletores usam papéis e nomes acessíveis (`getByRole`, `aria-current`), não classes: mudar o visual não quebra
os testes, mas mudar a acessibilidade, sim, e isso é de propósito.

## Assets

- `public/images/globe-poster-*.webp`: imagem exibida enquanto o globo carrega. Renderizada pelo Cesium com a
  câmera inicial de `adapters/cesium/createCesiumGlobe.ts` sobre a textura *Blue Marble* da NASA (domínio público).
  Se a câmera inicial mudar, a imagem precisa ser gerada de novo.
