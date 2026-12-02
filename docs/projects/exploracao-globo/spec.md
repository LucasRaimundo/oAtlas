# Exploração no globo — Especificação

> **Status:** rascunho para aprovação
> **Escopo:** o que a Fase 4 entrega e por quê. Decisões técnicas ficam em `plan.md`.
> **Issues:** oAtlas #29 (estes documentos), ortelius#31, oAtlas #30, #31, #32 e #33.

## 1. Problema

O globo é a porta de entrada do Atlas, mas hoje é só a Terra girando: não mostra nenhum nome de lugar
nem nenhuma das entidades publicadas. Quem abre o Atlas não tem por onde começar, e a página da entidade
só é alcançável por endereço direto ou por relação. A primeira afirmação da hipótese do MVP ("o globo é
agradável, fluido e **convida à descoberta**") ainda não pode ser testada.

## 2. Objetivo

Completar a jornada 1 da spec do MVP (§5): abrir o Atlas, contemplar o globo, arrastar até o
Mediterrâneo, aproximar, ver Roma destacada, clicar, ler a prévia e seguir para a página de Roma, e
depois voltar ao globo de onde parou.

## 3. Escopo

### 3.1 Dentro

**Base cartográfica**
- Grade sutil de latitudes e longitudes.
- Nomes de continentes, países e cidades, que aparecem conforme a aproximação: de longe, continentes;
  ao aproximar, países; mais perto, cidades. Em português sempre que houver.

**Marcadores**
- Cada entidade publicada com localização vira um marcador com nome e tipo.
- Três níveis definidos pelo revisor no painel ("Destaque no globo"):

| Nível | Quando aparece | Para quê |
|---|---|---|
| Principal | Sempre, inclusive com o globo inteiro na tela | Portas de entrada: Roma, Atenas, Alexandria |
| Secundário (padrão) | Ao aproximar da região | O restante do acervo |
| Especial | Sempre, com marca própria | Destaques curados (uma entidade nova, um tema em evidência) |

- Marcadores que se sobrepõem na tela viram um grupo com contagem e nomes. Clicar no grupo aproxima
  até separá-los; quando estão na mesma cidade (Roma, Augusto, Júlio César e Império Romano ficam a
  poucos km uns dos outros), o grupo abre a lista para escolher.
- O marcador escolhido fica dourado e os demais esmaecem.
- Marcadores são navegáveis por teclado e lidos por leitor de tela.

**Prévia**
- Ao escolher um marcador, abre a prévia sem esconder o globo: painel à direita no desktop, folha
  inferior no celular. Ajusta o "cartão inferior" da spec do MVP (§4.1), que vale para o celular.
- Conteúdo: capa (quando houver), tipo · datas, nome, resumo, a primeira conexão, "N seções · M min",
  **"Ler a história →"** e "N fontes · revisado por humanos".
- Fecha pelo botão, pela tecla Esc ou pelo voltar do navegador.

**Ida e volta**
- O endereço guarda a seleção (`/?entidade=roma`): dá para compartilhar, e o voltar do navegador
  funciona.
- Voltar da página para o globo devolve a câmera e a seleção de antes.
- "Ver no globo" na página da entidade (pendência do #16) abre o globo sobre a entidade, com a prévia.

### 3.2 Fora

- Busca (Fase 5).
- Camada História, fronteiras atuais e históricas e linha do tempo (Fase 6).
- Animação de transição entre o globo e a página.
- Filtros de marcadores por tipo ou período.
- Métricas de origem da navegação (Fase 8). A estrutura de endereços já permite medir depois.

## 4. Estados e falhas

| Situação | O que a pessoa vê |
|---|---|
| Marcadores indisponíveis (API fora) | Globo normal, com base cartográfica, e aviso discreto "Não foi possível carregar os pontos do Atlas". |
| Rótulos indisponíveis | Globo normal, sem nomes de lugar. Sem aviso: é detalhe. |
| Prévia indisponível | O painel abre com o erro e "Tentar de novo"; o globo segue. |
| `?entidade=` inexistente ou sem lugar | Globo normal, sem seleção. Entidade sem lugar (a Eneida) não tem "Ver no globo". |
| WebGL indisponível | Como hoje: aviso de globo indisponível. As páginas seguem acessíveis por endereço. |

## 5. Critérios de aceite

- Jornada 1 com conteúdo real, do globo girando até a página de Roma e de volta, com Roma ainda
  selecionada.
- De longe aparecem continentes e os marcadores principais; aproximando do Mediterrâneo, países,
  cidades e os demais marcadores, sem amontoar.
- Dá para chegar a um marcador, abrir a prévia, ler a história e voltar só com o teclado.
- "Ver no globo" na página do Virgílio abre o globo sobre Mântua com a prévia aberta.
- O globo continua fluido com 100 marcadores num notebook comum, e a meta de desempenho da spec do MVP
  (§7) continua atendida.
- Toda fonte de dados nova tem atribuição visível (Natural Earth).
- Teste de ponta a ponta automatizado da jornada 1 (oAtlas #33).

## 6. Riscos

- **Amontoamento:** o acervo é concentrado no Mediterrâneo e várias entidades compartilham o ponto de
  Roma. Agrupamento e escolha em lista são parte do escopo, não acabamento.
- **Desempenho:** marcadores em HTML custam a cada quadro. Com o volume do MVP (50–100) o custo é
  pequeno, mas precisa ser medido; acima de algumas centenas, reavaliar.
- **Nível editorial esquecido:** tudo nasce secundário. Sem nenhum principal, o globo de longe fica
  vazio. O aceite exige os principais definidos no painel (plano, §6).
