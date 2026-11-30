# PENTE 3-H — Histórico Global orientado à leitura operacional

**Data:** 30/11/2026 · **Escopo:** consulta global `/history` e seus componentes de apresentação.

## Problema observado no notebook
Captura enviada pelo operador em 30/11/2026: a linha do tempo mistura `calls.open`, `calls.attend`, `calls.finishMaintenance`, `calls.finish` e entrada/saída de técnico às ações reais de abertura/atendimento/fechamento. Códigos de fonte (`call_opened_stopped`) e classificação (`mechanical_failure`) são exibidos sem contexto; os blocos extensos exigem rolagem para identificar a evolução da ocorrência.

## Ajuste funcional (somente leitura)
- **Primeiro: evolução operacional.** Novo modelo determinístico `buildHistoryMilestones` em `src/utils/globalHistoryTimeline.ts` usa unicamente datas existentes. Mostra abertura, atendimento, conclusão, acompanhamento distinto, chegada adicional comprovada, intervalos físicos, diagnóstico efetivamente revisado e encerramento/cancelamento.
- **Evita duplicatas de apresentação**, não do banco: eventos auditados não são repetidos na cronologia. Entrada/saída da mesma sessão coincidente com início de atendimento, fechamento ou transição de acompanhamento permanece na sessão técnica detalhada, sem nova linha artificial. Eventos de falha/impacto são conceitos distintos; quando o impacto físico já está explícito na cronologia, os episódios de falha permanecem na seção própria.
- **Auditoria acessível:** seção expansível com ação, ator, resultado, código bruto, timestamp e alerta de truncamento (>200); não remove registros nem simula acesso a dados ausentes. Os resultados e fontes conhecidos ganham rótulos interpretáveis, mantendo os códigos originais como `title` ou `code`.
- **Tempos por fase:** 4 cartões (espera, atendimento, acompanhamento, tempo total) sem barras de magnitudes sobrepostas. Parada fica no bloco de impacto operacional. Valor desconhecido permanece `—`; retorno à manutenção exibe contagem real quando informada.
- **Participação:** total por pessoa e por fase continua imediatamente visível, sessões detalhadas expandíveis. Não somar pessoa-minutos ao tempo de máquina.
- **Impacto e episódios:** total de parada atribuído permanece visível; decomposição por programação e intervalos, assim como falhas físicas individuais, ficam em detalhes acessíveis. Ausência de cobertura de produção não vira zero.
- **Notas e diagnóstico:** só mostra campos efetivamente preenchidos, preserva texto do usuário e revisões auditadas (antes/depois) sem inventar classificação.
- **Lista e cabeçalho:** mostra Grupo + opção do snapshot; classificação de catálogo (ou rótulo nativo conhecido); remove ID repetido dos cards mas conserva ID integral no detalhe e no tooltip; remove duplicação de Máquina/Origem/Última movimentação e corrige criticidade traduzida no detalhe.
- **BI:** preserva a ficha completa de elegibilidade, mas torna-a expansível e separada da narrativa operacional. Não faz inferência de elegibilidade efetiva.

## Contrato de segurança/integridade
- Os DTOs, as consultas, a filtragem SQL por `machineScope`, `history.read`, sessão, workstation, totais, lista, paginação, CSV de página e CSV auditado **não foram alterados**.
- Sem mudanças em PostgreSQL/migrations, endpoints, fluxos de chamados, técnicos, eventos físicos, tempos oficiais ou indicadores do BI.
- Valores com horário inválido não ganham horário inventado. Auditoria truncada permanece expressamente identificada.
- Criticidade, título, tradução PT/EN/zh-TW e rótulos de origem são somente apresentação.
- Testes: `tests/pente3HistoryOperationalTimeline.test.ts` para ordenação/duplicidades/retornos, impacto, cancelamento e preservação de trilhas; mais suíte existente.
- Homologação visual obrigatória no notebook: chamado real, cancelado, sem técnicos, múltiplos técnicos, acompanhamento, parada real, programação incompleta, revisão diagnóstica e auditoria >200; desktop/mobile e PT/EN/zh-TW.

**Gate:** PR isolada; sem merge automático na `main`. O servidor industrial não deve ser atualizado antes da homologação.
