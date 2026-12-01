# PENTE 3-I — Histórico Global didático e ajuda contextual

Data: 30/11/2026. Escopo: apenas apresentação do histórico e rótulos dos indicadores, sem alteração de dados ou indicadores.

## Problema documentado
O bloco **Participação nos indicadores do BI** estava difícil de compreender para liderança/manutenção: mostrava códigos `maintenance`, `mechanical_failure`, `include`, políticas de abertura pouco claras, e resultados como “candidato; verificar período” sem explicar motivo ou alcance. Os demais blocos não forneciam uma forma consistente de abrir explicações pelo celular/teclado.

## Solução
- `HistoryInfoButton`: botão de interrogação com popup Radix acessível por clique/toque/teclado; foco visível, `aria-label`, conteúdo legível/rolável e largura responsiva. Escape e clique fora fecham conforme Popover. Cores usam superfície `popover` e token de foreground em light/dark. Sem depender de hover.
- Resumo de todos os chamados: ajuda para os totais filtrados, distribuição por situação/categoria e origem real/teste.
- Página de consulta: ajuda para cabeçalho, filtros, lista paginada, resumo do selecionado e os campos de OS/abertura/finalização/movimentação/tipo/classificação/criticidade.
- Detalhe do chamado: ajuda de evolução operacional, espera/atendimento/acompanhamento/total, parada, intervalos, impacto por programação, participação e retorno dos mantenedores, episódios de falha, notas, auditoria e critérios BI.
- BI por chamado: organiza **contexto registrado** (origem com/sem snapshot de Grupo, política original, responsabilidade, classificação, tratamento analítico) e **evidências por KPI** (BI operacional, MTTA, MTTR, MTBF, parada física, disponibilidade, horas técnicas e taxa de retorno). Cada KPI expõe status e justificativa curta; botão ? explica significado e pré-condições.
- Interpretação de códigos conhecidos sem inventar diagnóstico nem classificar abertura sem snapshot como necessariamente “botão direto”. Chaves não conhecidas permanecem exibidas sem suposição.
- Rótulos explícitos: “Fora da candidatura”, “Possível participação”, “A confirmar no BI”, “Evidência registrada”, “Não comprovado”. **Não significa contabilizado**.
- Glossário e explicações PT/EN/zh-TW. Mesmas regras e verdicts de `buildBiCallTrace` preservados. O Histórico Global contextualiza; apenas o BI calcula KPIs agregados.

## Preservações
Não altera SQL, endpoints, banco, migrações, auditoria, permissões, sessão, CSRF, exportações, cálculos, fórmulas, MTTR/MTBF/MTTA/disponibilidade, elegibilidade real, tempo de máquinas, regras de Grupos ou chamados. Somente componentes e catálogo de traduções.

## Critérios de validação
1. Testes de regressão `pente3HistoryContextHelp.test.ts`, `pente5BiHistoryTraceability.test.ts` e suíte do Histórico Global.
2. CI Windows, PostgreSQL isolado, backend, frontend/SSR e navegador desktop/mobile.
3. Inspeção em notebook: abrir ajuda por mouse/teclado/toque, fechar com Esc ou fora, acompanhar a tela em light/dark, 360px/mobile, PT/EN/ZH, com dados ausentes e snapshots legados, Grupo Setup/corretivo, chamados cancelados/teste.
4. Conferir que o usuário ainda enxerga códigos brutos não mapeados (sem tradução inventada) e que a participação real não é afirmada no histórico.
5. Não mesclar sem autorização explícita. Servidor industrial não será atualizado.
