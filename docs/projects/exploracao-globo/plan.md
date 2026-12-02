# Exploração no globo — Plano técnico

> **Status:** rascunho para aprovação
> **Spec:** `spec.md` nesta pasta. Fase 4 do plano do MVP (§6): base cartográfica estática, marcadores e
> cartão de prévia.

## 1. Decisões

### 1.1 Marcadores vêm do `ortelius` numa listagem única (ortelius#31)

`entities.marker_tier` (migration 0012): `principal`, `secundario` ou `especial`, não nulo, padrão
`secundario`, com CHECK na lista. No painel, "Destaque no globo", com nota explicando os níveis.

`GET /v1/map/markers` devolve todas as entidades **publicadas com localização**, ordenadas por nível e
nome:

```json
[
  {
    "slug": "roma",
    "name": "Roma",
    "entity_type": "place",
    "marker_tier": "principal",
    "coordinates": [12.4964, 41.9028],
    "start_year": -752,
    "end_year": null
  }
]
```

- **Sem filtro por região (`bbox`):** com 50–100 entidades, a lista inteira tem poucos KB. Um filtro
  por viewport traria requisições a cada movimento de câmera, cancelamento e cache por região, sem
  ganho. Reavaliar acima de alguns milhares.
- **Sem resumo nem capa na lista:** a prévia busca o detalhe só da entidade escolhida (§1.5).
- `Cache-Control` curto, alinhado aos 60 s das páginas.

### 1.2 A home busca os marcadores no servidor, sem atrasar o globo

A página do globo continua com a casca estática (poster e globo carregando) e busca a lista no servidor
com `'use cache'` e `cacheLife` de 60 s, como as páginas de entidade. A promessa é entregue ao
componente do globo, que a lê com `use()` dentro de um `Suspense`: o globo nunca espera os marcadores, e
eles aparecem quando chegam. A API continua escondida do navegador.

Falha na API resolve para "sem marcadores" com o aviso discreto da spec (§4), sem derrubar o globo.

### 1.3 Marcadores em HTML sobre o globo (oAtlas #31)

Uma camada de botões HTML acima do canvas do Cesium:

- **Posição:** a cada quadro (`scene.postRender`), `SceneTransforms.worldToWindowCoordinates` projeta
  cada ponto na tela, e o `transform` de cada botão é escrito direto no DOM. O React desenha o conjunto
  de marcadores; não renderiza a cada quadro.
- **Atrás da Terra:** um marcador some quando o ponto está do lado oculto do globo. O Cesium não exporta
  o oclusor elipsoidal, então o teste é uma função pura nossa: o ponto é visível quando o vetor da
  superfície para a câmera forma ângulo agudo com a normal da superfície.
- **Visibilidade por nível:** principal e especial sempre; secundário abaixo de ~4.000 km de altura da
  câmera. Os limiares ficam numa tabela no domínio, testada e ajustável.
- **Agrupamento:** guloso em espaço de tela, refeito só quando a câmera muda de fato (`camera.changed`),
  não a cada quadro. Processa por nível (principal antes) e junta tudo o que cair a menos de 48 px de um
  marcador já posicionado. O grupo mostra a contagem e os primeiros nomes.
  - Clicar no grupo aproxima até a extensão dos membros.
  - Se os membros estão na mesma cidade (menos de ~10 km entre si), aproximar não os separa de forma útil:
    o grupo abre uma lista para escolher. É o caso de Roma, Augusto e Império Romano.
- **Acessibilidade:** cada marcador é um `<button>` com nome acessível ("Roma, lugar"), foco visível e
  ordem de tabulação por nível e nome. Os escondidos (atrás da Terra ou fora do nível) saem da ordem de
  tabulação.
- **Por que não billboards do Cesium:** seriam mais rápidos com milhares de pontos, mas não são
  focáveis, não são lidos por leitor de tela, o estilo do mockup exigiria desenhar imagens em canvas, e
  os testes de ponta a ponta não teriam o que clicar.

### 1.4 Seleção e câmera

- Selecionar para a rotação automática e voa até o marcador (`camera.flyTo`, ~1,5 s). No desktop, o
  destino é deslocado para o ponto não ficar sob o painel da prévia.
- Fechar a prévia mantém a câmera onde está; a rotação só volta depois de um tempo parado, como hoje.

### 1.5 Prévia por uma rota do Next (oAtlas #32)

`GET /api/previa/{slug}` (route handler) chama o `getEntityCached` já existente e devolve só o que o
cartão usa:

```ts
type Preview = {
  slug: string;
  name: string;
  entity_type: EntityType;
  start_year: number | null;
  end_year: number | null;
  summary: string | null;
  cover: { src: string; srcSet: string; alt: string; credit: string } | null;
  first_connection: { label: string; name: string } | null;
  sections: number;
  reading_minutes: number;
  sources: number;
};
```

- Reaproveita o cache de 60 s do detalhe: abrir a prévia e depois a página não faz duas chamadas ao
  `ortelius`.
- A capa usa a menor versão (`sizes` do painel de 420 px) pela mesma rewrite `/midia`.
- Erro do `ortelius` vira 503 com corpo neutro; o painel mostra "Tentar de novo".
- Pré-carrega a página ao abrir a prévia (`router.prefetch`), para "Ler a história" ser instantâneo.

### 1.6 Estado no endereço

- Escolher um marcador faz `push` de `/?entidade={slug}`; o voltar do navegador fecha a prévia. Fechar
  pelo botão volta no histórico quando fomos nós que empilhamos, ou troca o endereço quando a pessoa
  chegou direto pelo link.
- Abrir `/?entidade={slug}` seleciona a entidade, voa até ela e abre a prévia. Slug inexistente ou sem
  lugar é ignorado.
- "Ver no globo" na página da entidade aponta para esse endereço, só quando há localização.

### 1.7 Voltar da página devolve a câmera

Ao sair do globo para uma página, a câmera (longitude, latitude, altura, direção e inclinação) é gravada
no `sessionStorage`. Ao montar o globo:

1. com `?entidade=`, voa até a entidade;
2. senão, com câmera gravada, começa nela;
3. senão, a câmera inicial de hoje.

O poster só bate com a câmera inicial. Nos casos 1 e 2, o globo entra direto do fundo escuro, sem
poster, para não mostrar um lugar e saltar para outro. O globo é recriado ao voltar; os arquivos do
Cesium e os tiles já estão no cache do navegador, então isso é bem mais rápido que a primeira carga.
Medir.

### 1.8 Base cartográfica estática (oAtlas #30)

- **Fonte:** Natural Earth v5.1.2 (domínio público), GeoJSON do repositório oficial, versão fixa e
  conferida por hash. Os países têm `NAME_PT`, ponto de rótulo (`LABEL_X/Y`) e `MIN_LABEL`; as cidades,
  `scalerank`. Os continentes são uma lista curta escrita no script.
- **Script:** `scripts/build-geo.mjs` baixa, extrai só nome e ponto e grava `public/geo/labels.json`.
  O arquivo gerado é versionado: o build não baixa nada e a revisão vê o que mudou.
- **Desenho:** `LabelCollection` do Cesium com `DistanceDisplayCondition` por categoria e posição
  (continentes de longe; países conforme `MIN_LABEL`; cidades por `scalerank`) e esmaecimento pela
  distância (`NearFarScalar`). Tipografia discreta, sem disputar com os marcadores.
- **Grade:** `GridImageryProvider` com linhas a cada 30° e opacidade baixa.
- **Carga:** o JSON é pedido depois que o globo fica nítido (`onSharp`), como as estrelas e a rotação:
  não disputa banda com a imagem de satélite.
- **Atribuição:** "Natural Earth" nos créditos do globo.

### 1.9 WebGL nos testes de ponta a ponta (oAtlas #33)

O Chromium do Playwright roda WebGL por software (SwiftShader). Sem o token do Cesium ion, o globo já
usa a imagem local (NaturalEarthII), sem rede. Como os marcadores são HTML, o teste clica neles como em
qualquer página.

**Proposta:** usar o globo de verdade com renderização por software. Se ficar lento ou instável, a
alternativa é um adaptador de globo de mentira, injetado só nos testes (a interface `CreateGlobe` já
existe), que posiciona os marcadores sem WebGL.

## 2. Orçamento de desempenho

| Item | Limite |
|---|---|
| Lista de marcadores | Vem na resposta do servidor; nenhuma requisição a mais no carregamento. |
| `labels.json` | Até 60 KB comprimido, pedido só depois do globo nítido. |
| Atualização por quadro (100 marcadores) | Até 1 ms em notebook comum, medido com `performance.now()` no desenvolvimento. |
| Agrupamento | Só quando a câmera muda, até 2 ms. |
| Meta da spec do MVP (§7) | Inalterada: medir antes e depois de cada PR que mexe no globo. |

## 3. Ordem e pontos de commit

| Ordem | Issue | Pontos de commit |
|---|---|---|
| 1 | oAtlas #29 | Estes documentos; ajuste da spec do MVP (§4.1) e link no plano do MVP (§6). |
| 2 | ortelius#31 | (1) migration 0012 e painel; (2) `GET /v1/map/markers` e testes. |
| 2 | oAtlas #30 | (1) script e `labels.json`; (2) grade e rótulos no globo, com medição. |
| 3 | oAtlas #31 | (1) `api:sync`, busca no servidor e funções puras (horizonte, visibilidade, agrupamento); (2) camada de marcadores; (3) seleção, grupos e lista; (4) teclado, aviso de falha, conferência visual. |
| 4 | oAtlas #32 | (1) rota da prévia; (2) painel e folha inferior; (3) endereço, câmera e "Ver no globo"; (4) conferência da jornada 1 com conteúdo real. |
| 5 | oAtlas #33 | (1) marcadores na API de mentira; (2) cenários e prova de falha. |

ortelius#31 e oAtlas #30 não dependem um do outro e podem andar em paralelo.

## 4. Testes

- **`ortelius`:** migration e CHECK do nível; listagem só com publicadas com localização, na ordem;
  permissão do editor para o campo novo.
- **Web, Vitest:** horizonte (ponto à frente, atrás e na borda); visibilidade por nível e altura;
  agrupamento (sobreposição, prioridade por nível, mesmo ponto vira lista); montagem da prévia a partir
  do detalhe; leitura e escrita da câmera no `sessionStorage`; seleção dos rótulos por distância.
- **Web, Playwright:** a jornada 1 e os estados de falha (oAtlas #33).
- **Manual, registrado nos PRs:** fluidez com 100 marcadores (gerados só para a medição) e a meta da spec
  do MVP §7.

## 5. Como pode falhar

| Falha | Comportamento |
|---|---|
| `ortelius` fora ao carregar a home | Globo e rótulos normais; aviso discreto sobre os pontos; nova tentativa ao recarregar. |
| `labels.json` não carrega | Globo sem nomes de lugar, sem aviso. |
| Prévia falha | Painel com erro e "Tentar de novo"; globo e seleção mantidos. |
| Contrato dos marcadores mudou | Validação Zod falha e a lista é tratada como indisponível, com registro no log. |
| `sessionStorage` bloqueado | Volta à câmera inicial, sem erro. |
| Muitos marcadores no mesmo ponto | Grupo com lista; nunca botões sobrepostos. |

## 6. Decisões editoriais

1. **Primeiros principais:** Roma, Império Romano e Batalha de Alésia, para o globo de longe já mostrar
   a região. As demais entidades ficam secundárias até haver mais conteúdo. O revisor define no painel
   depois da migration 0012 (ortelius#31).
2. **Nível "especial":** disponível no painel e no globo, sem nenhuma entidade marcada no MVP por enquanto.
