# MOB 1.2 — Densidade visual e fluxo mobile contínuo

**Escopo:** ANDON Web Industrial — Dashboard operacional, Hub, BI e Prioridades.  
**Base:** main SHA `86e691223f086e81f0174f1116742bbea69c791a` (30/11/2026).  
**Motivação:** evidência visual enviada pelo usuário: navegação do Dashboard fragmentada em linhas separadas, relógio deslocado da área de título, seta de paginação desnecessária no celular e cards de máquinas com densidade excessivamente baixa.

## Implementação proposta nesta branch

| Módulo | Telefone (<640px) | Tablet (640–1023px) | Desktop (>=1024px) |
| --- | --- | --- | --- |
| Dashboard: cabeçalho | Título e relógio na mesma linha; controles acessíveis por rolagem horizontal em linha única; idioma em ícone com rótulo acessível | Layout existente com ajustes responsivos | Layout de três zonas preservado |
| Indicadores gerais | Sete indicadores preservados; tiles menores, duas colunas, último tile ocupa largura inteira | 2–4 colunas | 4–7 colunas |
| Cards de máquina | Duas colunas; número, nome, prioridade, 3 pontos semânticos (máquina/ANDON/programação), motivo/grupo de chamado, tempo e nota de operador acessível; card inteiro navega | Grade normal em 2–3 colunas, card de leitura integral | Cards industriais completos existentes |
| Paginação de máquina | **Todas as máquinas**, percorridas verticalmente, sem seta, independentemente de quantos blocos de 15 existam | Todas as páginas empilhadas verticalmente, sem seta | Paginação existente e botão de avanço preservados |
| BI | Quatro filtros em grade 2×2 com alvo de toque de 44px | Layout existente 2×2 | Quatro filtros lado a lado |
| Prioridades | Quatro métricas principais em duas colunas, mantendo nomes e contadores | Layout existente | Quatro colunas |
| Hub | Cards em coluna única mas com menor altura, textos completos, permissões e ícones; cabeçalho condensado | Layout existente | Cards completos com ritmo original |

## Invariantes

- Nenhuma exclusão de botão, navegação, dado, indicador ou coluna crítica de histórico.
- Informação crítica permanece visível no card mobile: identidade de máquina, condição de falha, presença de chamado, modo de produção, prioridade, setor/grupo de chamado e tempo de falha/atendimento.
- Um mesmo card apresenta painel compacto no mobile e layout expandido em sm+; não duplica hooks nem faz requisições adicionais de API.
- Texto detalhado e estado de acessibilidade preservados com `aria-label`, `title` e navegação ao detalhamento. Notas do operador continuam abrindo modal.
- Controle de permissão continua delegado ao provedor, rotas e API existentes.
- Nada altera o banco de dados, os KPIs, o significado das prioridades ou o ciclo de chamados.
- O Dashboard em telas grandes mantém a paginação e retorno automático existentes.

## Matriz de aceite obrigatória

1. Larguras: **320, 360, 390, 430, 768, 1024 e 1366px**, em orientação retrato/paisagem quando aplicável.
2. Testar **16, 17 e 31 máquinas**, inclusive com prioridades P1–Pn, verificando última máquina acessível por rolagem sem salto/paginação no celular.
3. Conferir falha e sem falha, ANDON livre/aberto/em atendimento/acompanhamento, produção programada/fora, máquina com nome longo e chamado com setor e grupo extenso.
4. Conferir card inteiro com destino correto, abertura do modal de nota do operador, persistência de botões de idioma, som, tema, módulo e configurações conforme permissões.
5. Confirmar que **nenhuma página** apresenta rolagem horizontal do documento em 320px, que filtros BI permanecem legíveis e que navegação desktop não foi modificada.
6. Executar lint/build e suíte de regressão (inclui `tests/mobileVisualDensity.test.ts`). Validar no navegador com API de homologação.

## Status

**Implementação na branch de refinamento; ainda não homologada fisicamente.** A integração à `main` depende de validação CI e autorização específica. Não interpretar esta documentação como aceite de implantação industrial.
