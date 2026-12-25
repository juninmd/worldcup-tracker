# World Cup Tracker ⚽️🏆

Acompanhamento em tempo real da **Copa do Mundo 2026** com entregas no Telegram:
expectativa de placar antes do jogo, alertas de gol minuto-a-minuto com **foto,
camisa e resumo do jogador**, e comparação **expectativa × realidade** no fim.

> **A Copa 2026 acabou.** O projeto segue como arquivo e base para 2030: `forecast`, `champion` e `info` mostram o
> resultado final e a contagem para a próxima Copa, e o menu diário vira agenda da Seleção e ciclo 2030. Previsão e
> alerta ao vivo só voltam a ter função com jogos novos no feed da FIFA.

**Stack:** Bun + TypeScript. **Dados oficiais:** FIFA API/site (`api.fifa.com`, Copa do Mundo 2026 `IdCompetition=17`, `IdSeason=285023`).

## Como são os relatórios

Saídas reais do programa, as mesmas que vão para o Telegram com `--send`:

| Zebras da Copa (`upsets`) | Desempenho contra o modelo (`performance`) |
| :---: | :---: |
| ![Ranking das maiores surpresas da Copa 2026](docs/evidence/upsets-report.png) | ![Seleções acima e abaixo dos pontos esperados](docs/evidence/performance-vs-model-board.png) |

| Decisões por pênaltis (`penalties`) | Contagem e marcos de 2030 (`info` e `2030`) |
| :---: | :---: |
| ![Placar das quatro disputas de pênaltis](docs/evidence/penalty-shootouts.png) | ![Dias até a Copa de 2030, sedes e marcos do ciclo](docs/evidence/cycle-2030.png) |

## Recursos

- 🔮 **Expectativa de placar** — modelo interno versionado (Elo treinado + Poisson/Dixon-Coles) → placar provável e probabilidades 1X2. Ranking FIFA e índice manual de elenco aparecem separados.
- ⚽️ **Gol ao vivo** — narra cada gol com placar atualizado, minuto, foto/camisa/posição/bio do autor.
- ⏱ **Fim de jogo** — compara previsto × real (acertou placar? acertou vencedor?) + lista de gols.
- 📅 **Menu do dia** — jogos de hoje (com previsão), últimos resultados, favoritos ao título.
- 🏆 **Favorito ao título** — Monte Carlo respeitando chave e resultados reais; eliminados ficam com 0%. Elo/índice de elenco permanecem visíveis como componentes.
- 🔥 **Chama da Copa diária** — simula grupos + mata-mata (32 classificados), placares e campeão; envia card PNG + texto no Telegram.
- 📋 **Escalações oficiais FIFA** — só publica no Telegram quando o live FIFA traz titulares completos e foto para todos os jogadores da escalação.
- 📈 **Estatísticas oficiais derivadas da timeline FIFA** — finalizações, escanteios, faltas e cartões com barra comparativa.
- 🥇 **Artilharia** — ranking de gols da edição (trata gol contra).
- 🟨 **Cartões** — ranking de cartões amarelos/vermelhos da edição, por jogador.
- 🥅 **Disputas de pênalti** — todas as decisões por pênaltis da edição (placar, cobranças, classificado) e campanha de cada seleção nas disputas.
- 🧠 **Análise da partida com IA** — o LiteLLM do cluster lê os dados oficiais (placar, estatísticas,
  gols, cartões, substituições, VAR, intensidade por período e titulares), lista todas as estatísticas e acontecimentos,
  adiciona chances claras inferidas por posição do chute, xG estimado (pré-jogo/modelo,
  timeline de chutes e IA pós-jogo), avalia se o placar foi justo, se houve azar/ineficiência, quem merecia vencer,
  melhor em campo, destaques e quem mais errou, em português. Inclui mapa de calor
  de intensidade do jogo por período (finalizações/escanteios/faltas/cartões/gols
  ao longo dos minutos — a FIFA não expõe tracking de defensores no feed gratuito).
  Posse de bola e passes certos/errados só aparecem quando o feed FIFA usado pelo app expõe esses campos; quando ausentes, a análise marca explicitamente como indisponível.
- 🧠 **Treinamento** — ratings Elo partem de uma base e são ajustados após cada resultado real
  (peso por saldo de gols), refinando previsões conforme a Copa avança.
- 🧩 **Fallback oficial de grupos** — quando o feed gratuito vem parcial, a simulação usa os 12 grupos oficiais da Copa 2026 e substitui os jogos por resultados reais assim que aparecem.
- ✅ **Chave com dados reais** — assim que um confronto de mata-mata (Rodada de 32 → final) termina, o placar e o vencedor reais sobrescrevem a projeção e propagam para as rodadas seguintes (✅ real · 🔮 projeção). Pênaltis/prorrogação são sinalizados no fim de jogo.
- 🇧🇷 **Raio-X do Brasil** — campanha, gols, xG heurístico, finalizações, conversão, chances claras, escanteios, disciplina, períodos e continuidade dos titulares.
- 🇧🇷 **Seleção Brasileira 360°** — central consolidada com contagem regressiva para o próximo jogo, último resultado, status nas Eliminatórias CONMEBOL e últimas notícias do ge.globo.
- 📰 **Plantão de Notícias** — monitoramento de feeds RSS em tempo real do ge.globo por tópico (Seleção Brasileira, Brasileirão Série A, Copa do Brasil, Libertadores, Champions League e Premier League) com links oficiais e envio formatado ao Telegram.
- 🏆 **Central de Ligas & Tabelas** — classificação completa em tempo real via FotMob (jogos, vitórias, empates, derrotas, saldo de gols e pontos) das principais ligas e Eliminatórias da Copa.
- 📐 **Métricas do modelo** — snapshots pré-jogo imutáveis + backtest temporal sem leakage; Brier, Log Loss, RPS, calibração, acurácia, placar exato, MAE, fase, faixa de confiança e viés do Brasil. Baseline de odds fica `n/d` porque o feed FIFA não fornece mercado.
- 📈 **Desempenho vs modelo por seleção** — ranking de quem superou ou ficou abaixo dos pontos esperados pelo modelo (`3×P(vitória) + P(empate)` antes de cada jogo), com raio-X jogo a jogo de qualquer seleção: campanha, gols, Brier, acerto e expectativa por partida.
- 🎲 **Zebras e surpresas** — ranking das maiores surpresas da Copa pelo backtest temporal sem vazamento: vitórias de azarão, empates que derrubaram favoritos, probabilidade do resultado real, favorito do modelo e índice de surpresa (`1 − P(resultado real)`), com recorte por seleção.
- 🩺 **Saúde operacional e painel de fontes** — taxa de erro e latência p95 das últimas 24h por subsistema (FIFA, FotMob, Telegram, Poll). Alerta automaticamente no Telegram caso uma fonte registre ≥ 5 falhas consecutivas (alerta único por incidente, sem spam) e emite aviso de recuperação quando o serviço normaliza.

> **Transparência:** o ranking exibido é o snapshot oficial FIFA de 11/06/2026. Elo, qualidade de elenco, xG e chances claras são derivados internos do tracker e são rotulados como estimativas. Quando o feed FIFA não oferece o chaveamento, qualquer fallback é marcado como heurístico e não oficial.

## Configuração

```bash
cd worldcup-tracker
bun install
cp .env.example .env   # preencha as variáveis de ambiente
```

### Variáveis de Ambiente (`.env.example`)

| Variável | Descrição | Padrão / Exemplo |
| :--- | :--- | :--- |
| `TELEGRAM_BOT_TOKEN` | Token de autenticação do Bot do Telegram gerado via BotFather. | _Obrigatório para envios_ |
| `TELEGRAM_CHAT_ID` | ID numérico do canal ou grupo do Telegram para onde as mensagens serão enviadas. | _Obrigatório para envios_ |
| `POLL_INTERVAL_SEC` | Intervalo do loop de monitoramento contínuo em segundos quando não há jogos ao vivo. | `60` |
| `LIVE_POLL_INTERVAL_SEC` | Intervalo do loop em segundos enquanto há jogo ao vivo (gols, cartões e VAR mais rápidos). Valores vazios, não numéricos ou ≤ 0 voltam ao padrão. | `20` |
| `LITELLM_BASE_URL` | URL base do gateway LiteLLM para análise de partidas com IA (usado pelo comando `analysis`). | `https://litellm.antonio-code.duckdns.org/v1` |
| `LITELLM_API_KEY` | Chave de API para autenticação no gateway LiteLLM. | _Opcional em dev_ |
| `LITELLM_MODEL` | Identificador do modelo de linguagem chamado via LiteLLM. | `.env.example`: `cloud/gpt-oss-120b` (fallback no código: `cloud/auto`) |

> **Análise com IA:** o comando `analysis` chama o gateway LiteLLM do cluster
> (`LITELLM_BASE_URL`/`LITELLM_API_KEY`/`LITELLM_MODEL` no `.env`). Os demais
> comandos funcionam sem essas variáveis.

### Homologação (`HOMOLOGATION.md`)

O arquivo `HOMOLOGATION.md` documenta os gates de homologação definitivos da aplicação para produção. Ele estabelece o contrato oficial de integridade dos dados e fontes:
- Execução dos testes e verificação de tipagem (`bun test` e `bunx tsc --noEmit`).
- Validação dos dados esportivos oficiais da FIFA (`bun run src/cli.ts homologate full`).
- Validação do chaveamento e renderização de diagramas da Copa (`bun run src/cli.ts homologate forecast`).
- Validação de entrega e formatação de mídia do Telegram em dry-run sem envio real (`bun run src/cli.ts homologate telegram-dry-run`).

> **Importante:** adicione o bot ao canal/grupo de destino e dê permissão de
> postar (admin, em canais). Sem isso o Telegram responde `chat not found`.

## Comandos

```bash
bun run src/cli.ts menu [YYYY-MM-DD]      # envia o menu do dia
bun run src/cli.ts track                  # loop ao vivo (polling minuto-a-minuto)
bun run src/cli.ts homologate 2026-06-13  # replay completo de uma data (homologação)
bun run src/cli.ts homologate forecast    # valida grupos, mata-mata, PNG da chama e invariantes
bun run src/cli.ts homologate full        # gate FIFA/prod: jogos, times, atletas, gols, stats, live, escalação/fotos
bun run src/cli.ts homologate telegram-dry-run # valida payloads Telegram sem enviar
bun run src/cli.ts predict Brazil Morocco # previsão de um confronto (stdout)
bun run src/cli.ts champion               # ranking de favoritos ao título (stdout)
bun run src/cli.ts forecast [--send]      # simulação grupos + mata-mata + campeão
bun run src/cli.ts scorers [--send]       # artilharia (stdout, ou envia ao canal)
bun run src/cli.ts cards [--send]         # ranking de cartões da edição (stdout, ou envia ao canal)
bun run src/cli.ts penalties [--send]     # decisões por pênaltis e campanha nas disputas (alias: penaltis, shootouts)
bun run src/cli.ts venues [--send]        # público por estádio (alias: estadios)
bun run src/cli.ts squad <team> [--send]  # elenco oficial FIFA (alias: elenco)
bun run src/cli.ts trivia [--send]        # curiosidades do elenco (alias: curiosidades)
bun run src/cli.ts goaltimes [--send]     # gols por faixa de minuto (alias: minutos)
bun run src/cli.ts live [--send]          # partidas ao vivo agora (alias: aovivo)
bun run src/cli.ts highlights [--send]    # melhores momentos por jogo (alias: melhores)
bun run src/cli.ts h2h <A> <B> [--send]   # confronto direto entre duas seleções (alias: confronto)
bun run src/cli.ts streaks [--send]       # sequências atuais por seleção (alias: sequencias)
bun run src/cli.ts confederations [--send] # desempenho por confederação FIFA (alias: confederacoes)
bun run src/cli.ts info [--send]          # informações oficiais da Copa (alias: sobre)
bun run src/cli.ts standings [--send]     # classificação dos grupos (alias: tabela)
bun run src/cli.ts bracket [--send]       # chaveamento/mata-mata (alias: mata-mata)
bun run src/cli.ts simulate               # simulação do mata-mata (alias: simular)
bun run src/cli.ts oracle [--send]        # oráculo da chave com IA (alias: oraculo)
bun run src/cli.ts metrics                # métricas de produção + backtest temporal sem leakage
bun run src/cli.ts performance [team] [--send] # desempenho por seleção vs modelo (alias: desempenho, retrospectiva)
bun run src/cli.ts upsets [team] [--send] # maiores zebras e surpresas do modelo (alias: zebras, surpresas)
bun run src/cli.ts brazil                 # raio-X estatístico do Brasil (alias: brasil)
bun run src/cli.ts 2030 [--send]          # ciclo da Copa 2030 (alias: ciclo)
bun run src/cli.ts status                 # SLOs, cache, painel de saúde das fontes e incidentes (alias: ops, saude)
bun run src/cli.ts news [topic] [--send]      # plantão de notícias (selecao, brasileirao, copadobrasil, libertadores, champions, premier)
bun run src/cli.ts table [league] [--send]    # classificação (brasileirao, libertadores, champions, premier, laliga, eliminatorias)
bun run src/cli.ts selecao [--send]           # hub 360° da Seleção (próximo jogo, eliminatórias, notícias) (alias: hub, brasil-hub)
bun run src/cli.ts details "Brazil vs Morocco"  # escalação completa com fotos + estatísticas no canal
bun run src/cli.ts analysis "Brazil vs Morocco" [--send]  # análise da partida com IA + mapa de calor (alias: analise)
bun test                                  # testes do motor de previsão
bunx tsc --noEmit                         # verificação de tipos
bun run src/cli.ts --help                 # lista de comandos
```

## CI e guardrails

Os workflows em `.github/workflows/` chamam os reusable workflows de
[`juninmd/base-actions`](https://github.com/juninmd/base-actions) via `@main`:

| Workflow | Guardrail (`juninmd/base-actions`) | Gatilhos |
| :--- | :--- | :--- |
| `validate.yml` | `reusable-validate.yml@main` — build, lint, testes (`bun test`), audit e segredos no diff do PR | `pull_request`, `push` em `master` |
| `security.yml` | `reusable-security-scan.yml@main` — Gitleaks + TruffleHog no histórico git | `push` em `master`, `schedule` semanal (pré-existente), `workflow_dispatch` |
| `sast.yml` | `reusable-sast.yml@main` — TruffleHog, Trivy, Semgrep e zizmor no filesystem atual | `push` em `master`/`main`, `workflow_dispatch` |
| `comments-scan.yml` | `reusable-comments-scan.yml@main` — segredos em issues, PRs, comentários e reviews | eventos `issue_comment`, `issues`, `pull_request_review`, `pull_request_review_comment` e `workflow_dispatch` (sem cron) |
| `release-drafter.yml` | `reusable-release-drafter.yml@main` — rascunho de release e labels a partir de Conventional Commits (config em `.github/release-drafter.yml`) | `push` em `master`, `pull_request_target` |
| `deploy.yml` / `docker.yml` | `reusable-docker-build.yml@main` — build e push da imagem para GHCR | `push` em `master`/`main`, `workflow_dispatch` |

Higiene aplicada em todos os workflows:

- `permissions:` explícito no topo com menor privilégio (`contents: read` por padrão; `packages: write` para build Docker; `issues`/`pull-requests: read` para comments-scan; escrita apenas no release-drafter).
- `concurrency` com `cancel-in-progress: true` nos workflows acionados por `pull_request`.
- Nenhuma action de terceiros inline: todos os jobs chamam reusable workflows `@main`; qualquer action futura de terceiro deve ser fixada por SHA de 40 caracteres com a tag em comentário.
- `comments-scan` roda apenas por evento e `workflow_dispatch`, preservando o custo de Actions (sem cron semanal).

## Evidências de CI

Registro visual das validações e guardrails do repositório:

![Bug fixes e build do container](docs/evidence/sweep-bugs-ci.png)

![Performance e README](docs/evidence/sweep-perf-ui-readme.png)

![Guardrails do base-actions](docs/evidence/base-actions-guardrails.png)

## Arquitetura

```
src/
  config.ts     env e validação de intervalo
  types.ts      tipos do domínio
  paths.ts      resolução de caminhos em data/
  concurrency.ts concorrência limitada (mapConcurrent) para chamadas em lote
  minute.ts     parse e ordenação de minutos (inclui acréscimos)
  sportsdb.ts   cliente FIFA API (jogos, resultados, live, timeline de gols, escalações, stats)
  fotmob.ts     enriquecimento de partidas (notas/passes/xG) via FotMob
  news.ts       plantão de notícias RSS ge.globo por campeonato e seleção
  leagues.ts    classificação e tabelas em tempo real via FotMob API
  elo.ts        ratings Elo (seed + treino sobre resultados reais)
  predict.ts    modelo Poisson/Dixon-Coles → placar + probabilidades
  champion.ts   força bruta + ajuste pelas probabilidades Monte Carlo da chave
  simulate.ts   simulação Monte Carlo do mata-mata
  tournament.ts projeção do chaveamento (grupos → mata-mata → campeão)
  cycle.ts      resultados do ciclo anterior para treinar ratings
  cycle2030.ts  briefing e marcos do ciclo da Copa 2030
  standings.ts  classificação dos grupos e chaveamento
  injuries.ts   desfalques e penalidades de escalação
  format.ts     mensagens pt-BR (menu, pré-jogo, gol, fim de jogo)
  details.ts    escalação, estatísticas e substituições/VAR
  scorers.ts    artilharia da edição
  cards.ts      ranking de cartões da edição
  penalties.ts  decisões por pênaltis e campanha nas disputas
  goaltimes.ts  distribuição de gols por faixa de minuto
  h2h.ts        confronto direto entre seleções
  streaks.ts    sequências atuais (vitórias, invencibilidade, gols)
  venues.ts     público por estádio
  trivia.ts     curiosidades do elenco
  live.ts       partidas ao vivo
  highlights.ts melhores momentos por jogo
  confederations.ts desempenho por confederação FIFA
  tourneyinfo.ts informações oficiais da Copa
  selecao.ts    hub 360° da Seleção Brasileira (agenda, eliminatórias e notícias)
  squad.ts      elenco oficial FIFA
  oracle.ts     oráculo da chave e post-mortem do Brasil com IA
  analysis.ts   análise da partida com IA (LiteLLM do cluster) + mapa de calor de intensidade
  metrics.ts    Brier/Log Loss/RPS/calibração/backtest temporal e recorte do Brasil
  teamperformance.ts desempenho esperado x real por seleção (ranking e raio-X jogo a jogo)
  upsets.ts     zebras e surpresas do modelo jogo a jogo (ranking e recorte por seleção)
  brazil.ts     métricas agregadas da campanha brasileira
  homologation.ts gates de homologação (FIFA/forecast/telegram dry-run)
  operations.ts saúde do polling/FIFA/Telegram, cache, heartbeat e alertas
  db.ts         cache + snapshots imutáveis de previsão + telemetria operacional em SQLite
  state.ts      dedup (gols/pré-jogo/fim/cartões/VAR já postados)
  charts.ts     cards PNG via QuickChart (artilharia, cartões, mapa de calor, chave, etc.)
  telegram.ts   sendMessage / sendPhoto; envio estrito para gols/escalações com foto
  engine.ts     orquestração: menu, poll ao vivo, replay
  cli.ts        entrypoint
```

O `track` usa `data/state.json` para não repetir alertas entre execuções —
seguro rodar via cron/serviço contínuo. Cache de API, telemetria e snapshots
ficam em `data/wc.db` (SQLite), compartilhado entre execuções e reinícios.

As previsões publicadas são gravadas em `prediction_snapshots` com chave
`evento + versão do modelo`; uma previsão posterior nunca sobrescreve a primeira.
O resultado apenas completa o snapshot para avaliação. O comando `metrics`
também calcula um backtest cronológico em que cada jogo enxerga somente partidas
anteriores.
