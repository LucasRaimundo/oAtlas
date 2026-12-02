# MVP do Atlas — Plano técnico

> **Status:** rascunho para aprovação
> **Base:** `spec.md` e `ARCH.md`. Este plano registra onde diverge da
> `ARCH.md` e por quê.

## 1. Repositórios

| Repositório | Conteúdo |
|---|---|
| `oAtlas` | Documentação (`CORE`, `ARCH`, `STYLE`, specs) e frontend web (Next.js). |
| `ortelius` | API FastAPI, domínio, acesso a PostGIS, migrations, pipeline de ingestão e configuração do painel editorial (Directus). |

**Por que o pipeline fica no `ortelius`:** compartilha modelo de domínio,
schemas e migrations com a API. Separar agora duplicaria o modelo sem
ganho. Fica como módulo (`ortelius/pipeline/`) executado por CLI, não
como serviço.

## 2. Contrato entre repositórios

- **Fonte da verdade:** OpenAPI gerado pelo FastAPI a partir dos schemas
  Pydantic.
- **Frontend:** gera tipos TypeScript e schemas Zod a partir do OpenAPI
  (ex.: `openapi-typescript` ou `orval`) e valida respostas em runtime.
- **Versionamento:** prefixo `/v1`. Mudança incompatível exige nova
  versão ou coordenação explícita entre os repositórios.
- **Falha:** se a resposta não bater com o schema Zod, o frontend trata
  como erro controlado do recurso (estado de erro do cartão, página ou
  camada), nunca como tela quebrada.

### 2.1 Conteúdo das seções

`sections[].content` é uma lista de blocos discriminada por `type`:

| `type` | Campos |
|---|---|
| `heading` | `level` (3 ou 4), `text` |
| `paragraph` | `text` |
| `list` | `style` (`ordered` ou `unordered`), `items: [{text, items}]` (aninhável) |
| `quote` | `text`, `caption` (texto puro ou `null`) |

`text` é sempre uma lista de trechos `{text, bold, italic, href}`. O
frontend monta o texto a partir dos trechos e **nunca renderiza HTML**:
a API já descartou toda marcação que não seja negrito, itálico ou link
`http(s)`. O nível 1 é o nome da entidade e o 2, o título da seção;
por isso títulos dentro da seção são 3 ou 4.

Imagem não é um tipo de bloco no MVP enquanto a entrega de imagens não
for decidida (§9, questão 2). Seções que a API não consegue representar
não chegam ao frontend: são descartadas e registradas no log, e a página
renderiza as demais.

## 3. Decisões técnicas que este plano propõe

Cada item resolve um ponto em aberto da `ARCH.md` ou corrige um risco.

### 3.1 Convenção cronológica

`DATE` do PostgreSQL aceita a.C., mas datas aproximadas ("c. 500 a.C.",
"século III") não cabem em uma data civil, e o calendário proléptico
gera confusão.

**Proposta:** substituir `start_date`/`end_date`/`valid_from`/`valid_to`
por:
- `start_year INT` / `end_year INT` em **ano astronômico** (1 a.C. = 0,
  2 a.C. = −1);
- `date_precision` já previsto (`exact`, `approximate`, `century`,
  `range`, `unknown`);
- `start_label` / `end_label` para exibição ("c. 27 a.C.").

Mês/dia ficam fora do MVP; quando necessários, entram como colunas
opcionais. Conversão a.C./d.C. ↔ ano astronômico vive em um único módulo
de domínio, com testes nos limites (1 a.C. → 1 d.C.).

### 3.2 Geometrias

`entity_geometries` e `geo_features` se sobrepõem.

**Proposta para o MVP:**
- `entities.location geometry(Point, 4326)` opcional: posição de
  referência para busca, marcador e "voar até".
- `geo_features` concentra tudo o que é renderizado como camada
  (fronteiras, territórios), com camada, período e fonte.
- `entity_geometries` não é criada no MVP.

### 3.3 Distribuição geográfica

A `ARCH.md` prevê tiles vetoriais. **Risco:** CesiumJS não renderiza
vector tiles (MVT) nativamente; o formato nativo é 3D Tiles. Adotar MVT
no globo exigiria biblioteca de terceiros ou rasterização.

**Proposta para o MVP:**
- **Base cartográfica (países, admin-1, cidades, rótulos):** GeoJSON
  simplificado e pré-gerado por nível de detalhe, servido como arquivo
  estático via CDN. Volume pequeno; não precisa da API.
- **Camada histórica:** API `GET /v1/geography/features` com `bbox`,
  `year`, `layer` e `lod`, retornando GeoJSON a partir de geometrias
  **pré-simplificadas** no pipeline (uma coluna por LOD), com cache HTTP.
- **Tiles/3D Tiles:** reavaliar quando o volume medido justificar.

### 3.4 Conteúdo editorial

Todo conteúdo passa por revisão humana antes de publicar (spec §7), seja
rascunho gerado pela ingestão (§3.8), seja cadastro manual. O revisor
precisa de um painel. Construir um admin próprio (auth, CRUD, editor de
blocos, upload, rascunho/publicado) é o item mais caro do MVP e não
valida a hipótese.

**Proposta: Directus como painel editorial sobre o mesmo PostgreSQL.**
- Trabalha sobre o schema existente (introspecção), em vez de impor o
  seu. O schema continua sendo das migrations do `ortelius`.
- Entrega pronto: contas e papéis, CRUD, relações, upload de mídia,
  rascunho/publicado.
- Licença MSCL-1.0-GPL (desde a v12; antes BSL 1.1): sem limite de
  receita ou de funcionários; proíbe apenas o uso concorrente (oferecer o
  próprio Directus a terceiros). Uso interno é permitido. O Atlas se
  enquadra: o revisor usa o painel internamente e o público lê pela API
  do `ortelius`. Cada versão converte para GPL-3.0 após quatro anos.
- Sem chave de licença, a instância roda no plano **Core**. Limites
  medidos no spike (endpoint `/license` da 12.6.1):
  - **3 usuários, incluindo o admin**, o que deixa 2 contas de revisão;
  - 25 coleções e 5 Flows;
  - **histórico de revisões e atividade de 30 dias**;
  - sem SSO (irrelevante: o acesso é por convite, com e-mail e senha)
    e sem IA;
  - **sem regras de permissão por linha**; permissão por coleção
    funciona e basta para o papel Editor;
  - telemetria marcada como obrigatória.

  Uma chave gratuita (organizações com menos de 50 funcionários e menos
  de US$ 5 mi de receita anual) amplia limites e recursos.
- **Decisão:** o MVP começa no Core. Com a produção híbrida e um único
  revisor, o limite de usuários não é problema. Antes do deploy (fase
  8), reavaliar a chave gratuita pelo histórico de revisões de 30 dias,
  que pode não bastar para auditar o conteúdo publicado. O enquadramento
  da organização é decisão de negócio.

**Regras para não acoplar o domínio ao CMS:**
- Migrations do `ortelius` (Alembic) são donas do schema. Directus não
  cria nem altera tabelas de domínio. Isso é garantido pelo banco, não
  por convenção: o Directus guarda as próprias tabelas num schema
  `directus` (`DB_SEARCH_PATH=directus,public`) e acessa as tabelas de
  domínio com um papel que só lê e escreve dados. No spike, ele tentou
  criar FKs em tabelas de domínio ao configurar relações com arquivos, e
  o banco recusou.
- Relações com tabelas do Directus (ex.: imagem de capa →
  `directus_files`) existem só como metadado do Directus, sem FK no
  domínio. A coluna guarda o identificador do arquivo.
- Directus escreve; a API do `ortelius` lê. O frontend nunca chama o
  Directus diretamente.
- Validações que importam (publicar exige fonte, datas coerentes,
  slug único) ficam no banco (constraints, triggers) ou em uma etapa de
  validação do `ortelius`, não só no Directus. Assim sobrevivem a uma
  troca de CMS.
- Geometrias não são editadas no Directus; entram pelo pipeline.

**Alternativa descartada:** Payload CMS. Exige ser dono do schema, o que
inverte a relação com o `ortelius`.

**Resultados do spike da fase 2** (Directus 12.6.1):
- **Formato dos blocos:** o editor grava um objeto Editor.js
  (`{time, version, blocks: [{id, type, data}]}`), não uma lista.
  Tipos observados: `header`, `paragraph`, `nestedlist`, `quote`. A
  formatação dentro do texto vem como HTML (`<b>`). O banco guarda esse
  objeto; a API do `ortelius` o converte no contrato da §2.1, com o
  texto em trechos estruturados. O frontend nunca recebe o formato bruto
  do editor nem HTML. O painel restringe o editor aos quatro tipos do
  contrato.
- **Regra de publicação:** o trigger diferido funciona com a transação
  do Directus, inclusive criando entidade e fontes juntas. A mensagem
  que o editor vê é técnica (`[INTERNAL_SERVER_ERROR] COMMIT; - ...`).
  Mitigação: mensagem do trigger em linguagem de editor e um Flow de
  validação antes de salvar. O trigger continua sendo a garantia.
- **Entrega de imagens:** por padrão, o Directus serve os arquivos
  (`/assets/<id>`), o que conflita com "o frontend nunca chama o
  Directus". A decisão é tomada junto com a questão em aberto 2 (§9).
- **Configuração obrigatória:** sem metadado configurado (ordem,
  componente e rótulo de cada campo), coleções somem do menu e o
  painel fica inutilizável para um editor. A configuração é versionada
  no `ortelius`.
- **Telemetria:** no Core, a licença a torna obrigatória e
  `TELEMETRY=false` é ignorado (verificado no código da 12.6.1). A cada
  6 horas, o Directus envia contagens agregadas (usuários, coleções,
  itens, arquivos, tamanho do banco, requisições), a versão, um
  identificador aleatório do projeto e a URL pública do painel; nenhum
  conteúdo editorial, e-mail ou chave. O relatório com dados do dono do
  projeto fica desligado (`PROJECT_OWNER_ENABLED=false`).
  **Decisão:** aceitar as métricas agregadas no MVP. Bloquear a saída
  de rede contornaria um item da licença e não é adotado. Reavaliar
  junto com a chave gratuita antes da fase 8.

### 3.5 Busca

PostgreSQL com `unaccent` + `pg_trgm` sobre `name` e aliases. Sem motor
de busca externo no MVP.

### 3.6 Segurança

- API pública do `ortelius` somente leitura e só enxerga conteúdo
  publicado.
- Escrita ocorre por dois caminhos: Directus (revisor) e pipeline
  (geometrias e rascunhos de conteúdo). Cada um com usuário de banco
  próprio e permissões mínimas; a API usa um usuário só de leitura.
- Directus em domínio separado, contas apenas por convite, sem registro
  aberto.
- CORS restrito ao domínio do frontend, rate limit por IP e limites de
  `bbox`/página validados.
- Token do provedor de imagens com restrição de domínio.

### 3.7 Métricas de produto

Os sinais da spec §7.1 exigem analytics. Proposta: Umami ou Plausible
self-hosted, sem cookies e sem dados pessoais, o que dispensa banner de
consentimento e mantém os dados sob nosso controle.

Eventos mínimos: `page_view` com `entity_type` e `origin`
(`globe`, `relation`, `search`, `direct`). O `origin` é definido pelo
frontend no momento da navegação.

Falha: analytics fora não afeta o Atlas; o envio é assíncrono e
descartável.

### 3.8 Ingestão de conteúdo (rascunhos)

A produção é híbrida (spec §7): o pipeline gera rascunhos e o revisor
publica pelo painel (§3.4). Módulo `ortelius/pipeline/`, executado por
CLI, entidade a entidade.

**Fatos estruturados: Wikidata (CC0).** Tipo, coordenadas, datas,
nomes alternativos (rótulos em vários idiomas) e relações entre
entidades já existentes no Atlas. Cada entidade importada cita o
Wikidata como fonte (`dataset`, CC0) na Biblioteca Central.

**Texto: rascunho gerado por modelo de linguagem.** O revisor indica as
fontes de cada entidade (cadastradas na Biblioteca Central); o pipeline
gera resumo, introdução e seções no formato de blocos (§2.1) a partir
delas. O modelo não é fonte: as citações da entidade são as fontes
indicadas, nunca referências produzidas pelo modelo.

**Como o texto das fontes chega ao modelo.** O modelo lê o texto das
fontes, não escreve de memória:
- **Por URL:** a fonte registra a URL do texto (tradução ou original).
  O pipeline baixa só de uma lista fechada de domínios (Perseus,
  LacusCurtius, Wikisource, Project Gutenberg), remove a marcação e
  registra URL, data e hash do texto usado.
- **Trecho colado:** para fontes sem texto aberto na web, o revisor
  cola o trecho relevante na citação.
- **Licença do texto de entrada:** só domínio público, CC0 ou CC BY (com
  atribuição). CC BY-SA (ex.: Wikipédia) não entra, porque o texto
  gerado poderia ser obra derivada sob a mesma licença. Obras com
  direitos autorais podem ser citadas pelo revisor, mas não alimentam o
  modelo.
- Entidade sem nenhuma fonte com texto disponível não gera rascunho de
  texto; o pipeline informa o motivo.

**Modelo:** Gemini Flash na camada gratuita do Google AI Studio. É a
única opção gratuita com contexto (1M tokens) para receber a fonte
inteira, sem corte. Custo zero, limitado pela cota diária do plano,
folgada para a geração entidade a entidade. O nome exato do modelo fica
em configuração (`ORTELIUS_DRAFT_MODEL`), e o pipeline chama o modelo
por uma interface própria de geração de rascunho: trocar de modelo ou de
provedor não exige reescrever o pipeline.

Na camada gratuita, o Google usa entradas e saídas para melhorar seus
produtos e pode revisá-las. Aceitável aqui: só vão textos de fontes
abertas e dados públicos da entidade. Um modelo menor tende a afirmar
mais coisas que as fontes não dizem; a revisão obrigatória compensa
isso.

**Segundo provedor: OpenRouter, modelos `:free`.** No aceite da fase 2b,
o Gemini gratuito ficou mais de 14 horas devolvendo 503 (sobrecarga) e a
cota diária se esgotou em tentativas. O pipeline passou a aceitar
`--provedor openrouter` (`ORTELIUS_DRAFT_PROVIDER`), com o modelo em
`ORTELIUS_DRAFT_MODEL`. Regras aprendidas:
- Fixar a versão do modelo. Apelidos como `gemini-flash-latest`
  apontam para o modelo mais novo, que é o mais congestionado.
- Modelos gratuitos menores quebram schemas ricos: misturaram campos de
  tipos de bloco diferentes e omitiram campos obrigatórios. No
  OpenRouter o schema é estrito e só de parágrafos; o revisor estrutura
  títulos, listas e citações no painel.
- Modelos de raciocínio contam o pensamento como saída: o raciocínio é
  limitado (`effort: low`) para sobrar espaço para a resposta.
- A chave de cada seção sai do título, nunca do modelo.
- Timeout de leitura não é repetido (reenviaria as fontes e gastaria
  cota); cota diária esgotada para o lote.
- Resposta recusada pelo validador é salva localmente
  (`.pipeline/recusadas/`) para diagnóstico e reprocessamento sem nova
  chamada ao modelo.

Para o volume da fase 7, provedor gratuito não é confiável o bastante:
decidir entre plano pago e fila com novas tentativas (§9).

**Saída:** estruturada por JSON Schema (resumo, introdução, seções com
chave, título e blocos do §2.1), convertida para o documento do editor
e validada pelo mesmo conversor da API antes de gravar. Para o revisor,
a saída também traz:
- as fontes usadas em cada seção (só ids das fontes fornecidas);
- os pontos a conferir: afirmações que o modelo não encontrou
  explicitamente nas fontes.

Ambos ficam na origem do rascunho, visível no painel. Recusa, resposta
cortada ou cota esgotada falham a entidade com o motivo, sem gravar
nada.

**Segredo:** `ORTELIUS_GEMINI_API_KEY` e `ORTELIUS_OPENROUTER_API_KEY`
em `.env` (fora do repositório). Os testes usam cliente falso; o CI não tem chave. Só o
texto das fontes e os dados da entidade são enviados ao provedor, sem
dados pessoais.

**Regras:**
- O pipeline só escreve rascunhos. Publicar é sempre ação do revisor.
- Idempotência por identificador externo (código Wikidata, ex.:
  `Q2277`), em coluna própria e única em `entities`.
- O pipeline nunca altera uma entidade que já saiu de rascunho: o que o
  revisor publicou não é sobrescrito por uma nova execução.
- Cada entidade é gravada numa transação: falha no meio não deixa
  entidade pela metade.
- A origem do rascunho (dados do Wikidata, texto gerado) fica
  registrada para o revisor saber o que conferir.

**Revisão de texto gerado:** conferir cada data, nome e afirmação contra
as fontes indicadas antes de publicar. O risco principal é o modelo
afirmar com segurança algo que as fontes não dizem.

**Resultado do aceite (fase 2b, 5 entidades).** Augusto (Gemini) e
Batalha de Alésia, Vercingetórix, Virgílio e Marco Antônio (Ernie, via
OpenRouter), gerados a partir de César, Suetônio e Plutarco.
- **Erros:** cerca de 65 correções factuais, de 5 a 19 por entidade,
  além de grafia e ordem dos fatos. Os números e datas quase sempre
  batiam com a fonte. Os erros eram de atribuição (quem disse ou fez o
  quê), de causa e de sequência, que uma leitura rápida não pega.
- **Pontos a conferir:** só 3 dos 28 procediam, e a maioria dos erros
  reais estava fora da lista. Não servem como guia da revisão; ficam
  como registro, sem valor de triagem.
- **Pré-revisão por agente:** um agente comparou cada rascunho com a
  fonte, trecho a trecho, e devolveu cada correção com a citação. O
  revisor leu e aprovou as correções em cerca de 10 minutos para as 5,
  sem escrever texto à mão. Proposta: tornar isso um passo do pipeline
  (§9).
- **Painel:** escritas diretas do pipeline no banco não aparecem no
  histórico de revisões do Directus; a origem do rascunho só ficou
  legível com a coleção visível no menu. Rótulos `pt` do Wikidata às
  vezes vêm na grafia de Portugal ("Marco António") e precisam de
  revisão.
- **Imagens:** o painel aceitou capas de banco de imagens com direitos
  autorais. Capa precisa de origem e licença obrigatórias (§9).

## 4. Provedores e dados

| Necessidade | Candidato | Risco a validar |
|---|---|---|
| Satélite e terreno | Cesium ion (plano gratuito) | MVP não comercial é compatível. Validar cota de tráfego na fase 0. Uso comercial futuro exige plano pago ou troca de provedor. |
| Base mundial | Natural Earth | Domínio público. Baixo risco. |
| Lugares antigos | Pleiades | CC BY; exige atribuição. |
| Fatos estruturados das entidades | Wikidata | CC0. Baixo risco de licença; qualidade varia por item e precisa de revisão. |
| Rascunho de texto | Gemini Flash, camada gratuita do Google AI Studio; OpenRouter (modelos `:free`) como segundo provedor (§3.8) | Erros factuais que exigem revisão contra as fontes (cerca de 13 por entidade no aceite); camada gratuita indisponível por horas e cota diária baixa (validado na fase 2b); modelos menores quebram o schema; dados usados pelos provedores no plano gratuito (só conteúdo aberto); disponibilidade de texto aberto das fontes; chaves de API como segredo. |
| Fronteiras históricas | A pesquisar (ex.: historical-basemaps) | Licença, precisão e procedência de cada geometria. **Maior risco de dados do MVP.** 6 recortes × região prioritária, cada geometria com fonte. |

A região prioritária é registrada como um polígono de cobertura por
período em `geo_features` (camada própria). O frontend usa esse polígono
para delimitar onde há dados e sinalizar "sem dados históricos" fora
dele. Expandir a cobertura depois é só ingerir novas geometrias e
ampliar o polígono, sem mudança de código.

## 5. Estrutura

### 5.1 `ortelius`

```text
ortelius/
  app/
    main.py
    api/v1/        entities, search, geography, layers
    domain/        entities, chronology, geography, sources
    repositories/
    schemas/
    infrastructure/database/
  pipeline/        ingestão, validação, simplificação, export estático
  migrations/      Alembic
  cms/             configuração e deploy do Directus
  tests/
```

### 5.2 `oAtlas` (web)

Segue `ARCH.md` §5.1, restrito a:
`globe/`, `entity/`, `features/{exploration,search,timeline,layers}`,
`domain/`, `adapters/cesium/`, `lib/api/`.
`adapters/maplibre/` não é criado no MVP.

## 6. Fases de entrega

Cada fase termina com algo demonstrável e pode ser revisada em uma
sessão.

| Fase | Entrega | Valida |
|---|---|---|
| 0 | POC Cesium: globo, satélite, terreno, rotação, zoom, medição de carga contra as metas de desempenho da spec §7 | Provedor, licença, desempenho |
| 1 | `ortelius` base: FastAPI, PostGIS, migrations, convenção cronológica, `/v1/entities/{slug}` | Modelo de dados |
| 2 | Directus sobre o schema + revisor cadastra 5 entidades reais pelo painel | Painel de revisão e formato de blocos |
| 2b | Ingestão de rascunhos: fatos do Wikidata + texto gerado a partir de fontes indicadas, revisados no painel | Produção híbrida |
| 3 | Página imersiva com seções, relações e fontes | "Conhecer" e "Relacionar" |
| 4 | Base cartográfica estática + marcadores + cartão de prévia (`docs/projects/exploracao-globo/`) | "Explorar" |
| 5 | Busca com aliases | Jornadas 4 e 5 |
| 6 | Camada História + linha do tempo compacta + 1 período | Jornada 2 |
| 7 | Demais períodos + volume de conteúdo da spec | Lançamento |
| 8 | Desempenho, atribuições, estados de erro, analytics, deploy | Critérios de aceite |

## 7. Testes

- **`ortelius`:** pytest. Prioridade: conversão cronológica, filtros
  espaciais e temporais contra PostGIS real (container), validação do
  conteúdo, contratos de erro da API.
- **Web:** Vitest para adaptador cartográfico e estado de exploração;
  Playwright para as cinco jornadas da spec.
- **Contrato:** CI do frontend falha se o OpenAPI gerado mudar sem
  regenerar os tipos.

## 8. Como pode falhar

| Falha | Comportamento esperado |
|---|---|
| Provedor de satélite fora ou cota estourada | Globo cai para imagem base local de baixa resolução e exibe aviso discreto. |
| API fora | Globo e base cartográfica estática continuam; camada histórica, busca e páginas mostram erro com nova tentativa. |
| API lenta | Timeout explícito no cliente; requisições de viewport antigas são canceladas ao mover a câmera. |
| Contrato mudou | Validação Zod falha → erro controlado no recurso, registrado no log. |
| Geometria histórica inválida | Pipeline rejeita na ingestão (`ST_IsValid`, SRID, período coerente); nunca chega ao banco publicado. |
| Conteúdo sem fonte | Constraint/validação no banco recusa publicar, independentemente do CMS. |
| Directus fora | Atlas continua no ar (API lê direto do banco); só a edição para. |
| Bloco em formato inválido (painel ou pipeline) | Validação do `ortelius` rejeita a seção na leitura e loga; a página renderiza as demais seções. |
| Wikidata ou provedor do modelo fora durante a ingestão | A entidade em processamento falha inteira (transação) e a execução segue para as próximas; nada é publicado. Rodar de novo completa o que faltou. |
| Texto gerado com erro factual | Fica em rascunho; a revisão contra as fontes é obrigatória antes de publicar. |
| GPU fraca / WebGL indisponível | Detectar e oferecer modo sem globo (busca + páginas). |

## 9. Questões em aberto

Técnicas, para decidir durante a execução:

1. Hospedagem do frontend, da API, do Directus e do PostGIS, e
   orçamento mensal.
2. CDN e armazenamento para arquivos estáticos e mídia, incluindo como
   o frontend obtém as imagens enviadas pelo Directus sem chamá-lo
   (ex.: armazenamento S3 com CDN e URL pública montada pela API).
   Para as capas, proposta em `docs/projects/capa-entidade/plan.md`:
   a API serve a imagem e o Next repassa; o armazenamento definitivo
   continua aberto até a decisão de hospedagem.
3. Origem e licença das imagens das entidades. No aceite da fase 2b, o
   painel aceitou capas sem origem; proposta: autor, licença e link da
   fonte obrigatórios no arquivo antes de publicar. Proposta em
   `docs/projects/capa-entidade/`: tabela `media` com crédito
   obrigatório no banco.
4. Observabilidade mínima (logs e erros) no lançamento.
5. Pré-revisão por agente como passo do pipeline (`pipeline.revisar`):
   compara o rascunho com a fonte e grava as correções sugeridas, com
   citação, para o revisor aceitar ou descartar no painel.
6. Provedor do modelo para o volume da fase 7: plano pago ou camada
   gratuita com fila e novas tentativas.
7. Gravar pelo pipeline via API do Directus, para as escritas
   aparecerem no histórico de revisões do painel.

Bloqueantes de negócio: ver `spec.md` §7.
