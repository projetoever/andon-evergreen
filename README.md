# ANDON Web Industrial

**Gestão visual de ocorrências industriais, atendimento de manutenção e indicadores confiáveis.**

Plataforma web para acompanhar máquinas, organizar chamados de operação e manutenção, registrar o atendimento de múltiplos técnicos e transformar o histórico em informação para decisão. A arquitetura combina interface responsiva, API, banco relacional e implantação controlada em rede local.

**English:** Industrial Andon and maintenance workflow platform built with React, TypeScript, Fastify, Prisma and PostgreSQL. A technical case study in shop-floor operations, access control, traceability, reliability analytics and Windows-based deployment.

**Estado público do projeto:** piloto em evolução. O repositório demonstra arquitetura, funcionalidades e testes automatizados; **não representa certificação, implantação fabril homologada, SLA ou autorização de distribuição comercial**.

[**Conheça o estudo de caso**](docs/PORTFOLIO_ESTUDO_DE_CASO.md) · [**English case study**](docs/PORTFOLIO_CASE_STUDY_EN.md) · [**Documentação técnica**](docs/README.md) · [**Plano de homologação**](docs/DOC1_HOMOLOGACAO_GUIADA_20261125.md)

## O problema que o projeto aborda

No chão de fábrica, ocorrências técnicas exigem rapidez, comunicação clara e histórico confiável. Sem um fluxo unificado, é difícil saber **qual máquina precisa de atendimento, quem está atuando, há quanto tempo e se a produção foi efetivamente impactada**.

O ANDON Web Industrial organiza essas informações para operação, manutenção, liderança e administração, com regras explícitas de acesso, rastreabilidade e interpretação dos dados.

## Visão dos módulos

| Módulo | O que permite fazer |
|---|---|
| **ANDON** | Visualizar máquinas, estados, setores, grupos de chamados e prioridades na interface operacional |
| **Atendimento de manutenção** | Registrar OS conforme política, iniciar/encerrar participação de técnicos, acompanhar fases e finalização |
| **Histórico Global e por máquina** | Consultar a cronologia, filtros, participantes, tempos e impacto de parada |
| **Prioridades** | Ordenar máquinas de P1 a Pn e administrar condições de produção programada sob autorização |
| **ANDON BI** | Explorar MTTA, MTTR, MTBF, disponibilidade, downtime, retornos e qualidade dos dados |
| **Hub e administração** | Navegação por permissões, gestão de usuários/estações, configurações e auditoria |
| **Mobile / idiomas** | Layout responsivo e apresentação em português, inglês e chinês tradicional |

*Escopo descrito a partir do código e da documentação atual. Funcionalidade implementada e CI aprovada não equivalem a teste em navegador/dispositivo real ou aceite de instalação.*

## Decisões de engenharia que merecem destaque

- **Rastreabilidade de ponta a ponta:** estados explícitos do chamado, registros de alterações, histórico e identificação das participações.
- **Múltiplos técnicos sem distorcer indicadores:** as sessões individuais são diferentes do tempo físico de parada da máquina.
- **BI com critérios verificáveis:** coortes de elegibilidade, dados ausentes, distinção entre **0% observado** e **“Sem amostra”**, filtros e gráficos exploráveis.
- **Segurança além de esconder botões:** permissões e escopo de acesso tratados também na API; auditoria de ações e exportações.
- **Integração entre TI e operação industrial:** frontend web, API, PostgreSQL, scripts Windows, Health, backup e testes de regressão.
- **Documentação como parte do produto:** dicionário de dados, fluxos, matrizes, critérios de homologação e modelos de manual controlados por revisão.

O [estudo de caso técnico](docs/PORTFOLIO_ESTUDO_DE_CASO.md) relaciona essas decisões com problemas concretos e referências de código, sem divulgar dados de instalações industriais.

## Arquitetura resumida

```mermaid
flowchart LR
  U["Operação · manutenção · liderança"] --> W["Frontend React / TypeScript"]
  W --> A["API Node.js / Fastify"]
  A --> O["Prisma ORM"]
  O --> DB[("PostgreSQL")]
  W --> M["Hub · ANDON · BI · Histórico · Prioridades"]
  CI["Testes e CI GitHub Actions"] -.-> W
  CI -.-> A
  I["Instalação e suporte Windows"] -.-> A
  I -.-> DB
```

| Camada | Tecnologias principais |
|---|---|
| Interface | React 19, TypeScript, Vite, Tailwind CSS, Recharts |
| Backend | Node.js, Fastify, TypeScript |
| Persistência | PostgreSQL, Prisma e migrations |
| Qualidade | GitHub Actions, testes automatizados, verificações de regressão |
| Implantação controlada | Windows PowerShell, scripts de instalação e suporte, Docker em ambientes previstos |

[Arquitetura em detalhe](docs/ARQUITETURA.md) · [Contrato de indicadores BI](docs/DOC1_CONTRATO_BI_20261125.md) · [Fluxos operacionais](docs/DOC1_FLUXOS_OPERACIONAIS_20261125.md)

## Demonstração visual

As **capturas reais e sanitizadas** das telas estão sendo preparadas para o conjunto de manuais ilustrados. Elas serão publicadas aqui apenas depois de conferir a versão de interface, o perfil de acesso e a ausência de dados internos. Não utilizamos mockups como se fossem evidência de homologação.

Enquanto isso, confira o [mapa das telas e navegação](docs/DOC1_MAPA_TELAS_NAVEGACAO_20261125.md) e o [plano de capturas](https://github.com/projetoever/andon-evergreen/pull/658), atualmente em revisão documental.

## Documentação para cada público

| Público | Comece por |
|---|---|
| Gestores e possíveis clientes | [Estudo de caso](docs/PORTFOLIO_ESTUDO_DE_CASO.md), [notas da evolução](docs/entregavel/01_RELEASE_NOTES.md) |
| Recrutadores e profissionais de tecnologia | [Decisões e competências demonstradas](docs/PORTFOLIO_ESTUDO_DE_CASO.md), [English case study](docs/PORTFOLIO_CASE_STUDY_EN.md) |
| Engenheiros e desenvolvedores | [Índice técnico](docs/README.md), [modelo de dados](docs/DOC1_DICIONARIO_DADOS_20261125.md), [arquitetura](docs/ARQUITETURA.md) |
| Operação e manutenção | [Manuais-base de pré-entrega](docs/entregavel/README.md), [fluxos](docs/DOC1_FLUXOS_OPERACIONAIS_20261125.md) |
| TI e homologação | [Instalação](docs/INSTALACAO.md), [casos de teste](docs/DOC1_HOMOLOGACAO_GUIADA_20261125.md), [termo de aceite](docs/entregavel/20_ACEITE_TERMO_E_FORMULARIOS.md) |

O [README técnico anterior](docs/README_TECNICO_HISTORICO_20261130.md) foi preservado como registro histórico; pode descrever condições antigas e **não substitui** o código, o manifesto e a documentação vigente.

## Qualidade, versão e limites

O arquivo [`release-manifest.json`](release-manifest.json) identifica o canal como **`1.0.0-pilot.3`**. O desenvolvimento continua em `main`; um novo commit não significa que aquela versão esteja instalada na fábrica.

As [rotinas de CI](.github/workflows/pr-validate.yml) exercitam build, PostgreSQL e regressões de fluxo, além da compatibilidade do instalador Windows PowerShell 5.1. Elas **não substituem** ensaios de usabilidade, dispositivos físicos, restauração real e aprovação industrial.

**Situação de referência:** documentação M1 integrada à `main`; evolução de funções e correções continua. Consulte [estado técnico](docs/ESTADO_ATUAL.md), [histórico de mudanças](https://github.com/projetoever/andon-evergreen/commits/main) e [pull requests](https://github.com/projetoever/andon-evergreen/pulls).

## Explorar ou avaliar tecnicamente

- Para examinar a solução, comece pela arquitetura, pelo fluxo do chamado e pelos testes. A leitura do código não requer instalação.
- Para executar uma cópia isolada, use [instruções técnicas](docs/INSTALACAO.md) e os scripts disponíveis **somente em ambiente autorizado e com dados sintéticos**.
- Não conecte a instância de avaliação a equipamentos, PLCs, bancos ou redes industriais reais.
- Questões de manutenção, instalação, licença e uso em cliente exigem avaliação do escopo e autorização específica.

## Autoria, portfólio e direitos

Este repositório documenta um projeto de engenharia de software aplicado ao contexto industrial da **Ever Green**. Ele pode apoiar a apresentação de **competências e contribuições técnicas comprováveis** em portfólios e processos seletivos; essa apresentação não deve ser confundida com reivindicação de autoria exclusiva, propriedade intelectual ou permissão de comercialização.

**Licença:** não há licença de software explicitamente publicada neste repositório na data da revisão editorial. A visibilidade pública do código, por si só, **não concede autorização de copiar, modificar ou redistribuir**. Qualquer uso ou contribuição externa depende de condições definidas pelos titulares dos direitos. Informações e capturas de clientes devem ser divulgadas somente com autorização.

[Orientações para publicação e metadados do repositório](docs/PORTFOLIO_PUBLICACAO_GITHUB.md)

---

**ANDON Web Industrial** — visibilidade para agir, rastreabilidade para aprender e dados para melhorar.
