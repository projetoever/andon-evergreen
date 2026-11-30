# ANDON Web Industrial — Estudo de caso de engenharia

**Visão para clientes, profissionais e recrutadores** · **Edição:** 0.1 · **Revisão:** 30/11/2026  
**Contexto:** plataforma web industrial em canal piloto, desenvolvida no contexto da Ever Green. **Não confundir uma implementação em código com resultados de homologação em fábrica.**

## 1. O desafio: um problema de operação, dados e tecnologia

Uma ocorrência em máquina exige comunicação clara entre operação, manutenção e liderança. Em um processo fragmentado, podem ficar ambíguos: quando a ocorrência começou, quando foi atendida, quem participou, quando a máquina voltou à condição produtiva e quais dados são elegíveis para os indicadores.

A proposta do ANDON Web Industrial é **organizar esse ciclo em um fluxo rastreável**, com informações acessíveis conforme a função de cada pessoa, e preservar dados estruturados para avaliação posterior.

**Objetivo do projeto:** fornecer base tecnológica para visibilidade operacional, coordenação do atendimento e análises; não é possível afirmar redução percentual de parada, ROI ou ganho de produtividade sem medição de campo aprovada.

## 2. Produto e áreas funcionais

| Área | Capacidade exemplificada no código | Desafio de engenharia |
|---|---|---|
| ANDON operacional | Cards por máquina, setores, grupos, abertura de chamados e OS | Interação rápida e consistência entre terminais |
| Manutenção | Atendimento com múltiplos participantes, etapas, diagnósticos e retorno | Preservar tempos reais sem contar simultaneidade como várias paradas |
| Prioridades | Ranking configurável P1..Pn e programação independente | Permissão e concorrência entre usuários |
| Histórico | Cronologia unificada, filtros e detalhe por ocorrência/máquina | Rastreabilidade de alterações e dados históricos |
| ANDON BI | MTTA, MTTR, MTBF, disponibilidade, downtime e retornos | Fórmulas, coortes, elegibilidade, dados ausentes e auditabilidade |
| Hub e administração | Perfis, permissões, workstations, auditoria e exportações | Restringir ações na API, não só na interface |
| UX e suporte | Responsividade, idiomas e instalador Windows | Acessibilidade, testes, implantação controlada e suporte |

**Fontes para avaliação:** [fluxos de chamados](DOC1_FLUXOS_OPERACIONAIS_20261125.md), [dicionário de dados](DOC1_DICIONARIO_DADOS_20261125.md), [BI](DOC1_CONTRATO_BI_20261125.md), [rotas e telas](DOC1_MAPA_TELAS_NAVEGACAO_20261125.md), [segurança e acesso](DOC1_AUTORIZACAO_MODULOS_20261125.md).

## 3. Decisões técnicas centrais

### Fluxo de estados com verificação

O ciclo do chamado diferencia abertura, início do atendimento, acompanhamento pós-manutenção, finalização e cancelamento conforme regras da operação. Os estados evitam que um texto livre seja confundido com uma transição de negócio e criam base para auditoria.

### Tempo de parada não é soma de horas de técnicos

Quando dois profissionais atuam ao mesmo tempo, suas sessões individuais permitem rastrear a participação de ambos, mas não justificam dobrar a duração física do evento. Separar **tempo de atendimento individual** de **impacto físico** é uma decisão essencial para indicadores interpretáveis.

### Indicadores que distinguem ausência de dado de zero real

Uma taxa de retorno deve resultar em **0%** quando há chamados elegíveis concluídos e nenhum retorno observado. Quando não existe denominador válido, o sistema deve informar **“Sem amostra”**. O contrato de BI define as coortes, exclusões, amostra e limitações.

### Segurança e controle de acesso em camadas

Não basta esconder menus ou botões. A política de acesso precisa limitar leitura/escrita no backend por escopo, perfil e workstation, registrar operações relevantes e restringir exportações. A auditoria diferencia eventos de interface e mutações transacionais.

### Engenharia de implantação e manutenção do próprio software

A arquitetura desacopla frontend, API e persistência, utiliza migrations e fornece rotinas de instalação/diagnóstico em Windows, juntamente com testes automatizados. A versão implantada precisa ser identificada separadamente do commit mais recente no GitHub.

## 4. Arquitetura e stack verificados

```mermaid
flowchart LR
  OP["Operação e manutenção"] --> UI["React 19 + TypeScript + Vite"]
  UI --> API["Node.js + Fastify"]
  API --> DBL["Prisma"]
  DBL --> DB[("PostgreSQL")]
  CI["GitHub Actions / testes"] -.-> UI
  CI -.-> API
  OS["Windows / PowerShell"] -.-> API
```

**Interface:** React, TypeScript, Tailwind CSS e Recharts.  
**Backend e dados:** Fastify, Node.js, Prisma, PostgreSQL.  
**Entrega e qualidade:** GitHub Actions, scripts PowerShell, validações de backend, banco e compatibilidade Windows.

[Arquitetura completa](ARQUITETURA.md) · [Instalação e limites](INSTALACAO.md) · [CI](../.github/workflows/pr-validate.yml).

## 5. Competências técnicas observáveis por quem avalia o projeto

| Competência | Onde encontrar evidências |
|---|---|
| Análise de requisitos industriais e modelagem de processo | [Fluxos](DOC1_FLUXOS_OPERACIONAIS_20261125.md), [matriz de rastreabilidade](entregavel/02_MATRIZ_RASTREABILIDADE.md) |
| Full-stack web e arquitetura cliente-servidor | [Código da interface](../src/), [API](../server/src/), [arquitetura](ARQUITETURA.md) |
| Modelagem de banco, transações e migrações | [Dicionário](DOC1_DICIONARIO_DADOS_20261125.md), [schema Prisma](../server/prisma/schema.prisma) |
| Segurança, perfis, trilha de auditoria | [ACL](DOC1_AUTORIZACAO_MODULOS_20261125.md), [implementação de segurança](../server/src/security/) |
| Engenharia de indicadores e confiabilidade dos dados | [Contrato BI](DOC1_CONTRATO_BI_20261125.md), [metodologia](BI_METODOLOGIA_E_QUALIDADE.md) |
| Experiência do usuário e acessibilidade de operação | [Mapa de telas](DOC1_MAPA_TELAS_NAVEGACAO_20261125.md), [MOB 1](MOB1_RESPONSIVE_ACCEPTANCE_20261125.md) |
| Testes, rastreabilidade e implantação | [Workflow CI](../.github/workflows/pr-validate.yml), [homologação](DOC1_HOMOLOGACAO_GUIADA_20261125.md), [instalador](../installer/) |
| Documentação, governança e entrega técnica | [Biblioteca M1](entregavel/README.md), [padrão editorial](entregavel/PADRAO_EDITORIAL_M1.md) |

**Para apresentação individual:** estas são competências que o **repositório** documenta. A atribuição de participação específica a uma pessoa deve corresponder às suas contribuições efetivas, comprováveis e liberadas para divulgação pelos responsáveis pelo projeto. O estudo de caso não reivindica autoria exclusiva de terceiros.

## 6. Qualidade, evolução e o que está comprovado

- O manifesto técnico identifica **`1.0.0-pilot.3`**, em canal de piloto.
- O GitHub registra código, testes e evolução por PRs; os relatórios DOC 1 consolidam funções, regras, riscos e evidências requeridas.
- A CI exercita build, PostgreSQL e regressões, além de scripts do instalador Windows.
- O marco de documentação M1 foi integrado à `main` pela [PR #657](https://github.com/projetoever/andon-evergreen/pull/657).
- A [PR #658](https://github.com/projetoever/andon-evergreen/pull/658) reúne runbook de HML, plano de capturas e transferência, ainda em rascunho na data desta revisão.
- A `main` incorpora correções de cadastro/CSRF e um refinamento posterior do Histórico Global (PENTE 3-H; commit `8520adbc07671984785dea45f5c86b29ecba4111`, em 30/11/2026). **O GitHub não prova, por si só, que o notebook ou uma fábrica já recebeu essa versão.**

**Não comprovado neste estudo:** desempenho de campo, taxas de redução de downtime, aceites físicos de Android/iOS, continuidade industrial, integrações produtivas com CLPs/ESP32, direito de distribuir código e liberação comercial.

## 7. Evolução documental e demonstração visual

A próxima entrega é reunir screenshots reais do ambiente **de homologação**, com dados sintéticos, metadados de versão e revisão de privacidade. Não publicar interfaces de clientes ou nomes de equipamentos sem autorização. As capturas serão usadas para um conjunto de manuais ilustrados de Operação, Manutenção, Prioridades, BI, Administração, Mobile e TI.

A documentação M1 fornece [roteiros de homologação](DOC1_HOMOLOGACAO_GUIADA_20261125.md), [manuais-base](entregavel/README.md) e [modelos de relatório](entregavel/PADRAO_EDITORIAL_M1.md).

## 8. Uso em portfólios e direitos

Este material é apropriado para demonstrar **raciocínio de engenharia, entendimento de processos industriais e decisões técnicas verificáveis**. A identidade corporativa Ever Green e quaisquer direitos de código, marca, imagens ou clientes precisam ser respeitados.

Este repositório não apresenta uma licença de software explícita. Sua disponibilidade pública não autoriza automaticamente uso ou redistribuição por terceiros. Para clientes e interessados, o caminho correto é obter a autorização dos titulares e realizar avaliação técnica e jurídica antes de usar o software.

---

[Voltar à apresentação](../README.md) · [Resumo em inglês](PORTFOLIO_CASE_STUDY_EN.md) · [Índice técnico](README.md)
