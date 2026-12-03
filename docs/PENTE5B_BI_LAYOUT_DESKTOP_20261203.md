# PENTE 5-B — BI: diagramação desktop e altura dos gráficos (03/12/2026)

## Evidência e diagnóstico
Captura do monitor de 22 polegadas: o seletor de áreas destinado ao mobile aparece junto das abas de desktop; filtros, KPIs e resumo executivo deixam pouco espaço para os gráficos da Visão Geral. O grid anterior reservava três linhas explícitas, mas uma nota opcional de início da medição pode introduzir outro item. A área do gráfico também permitia encolher até zero.

## Alterações
- Navegação exclusiva por largura CSS: seletor até 639px; abas horizontais a partir de 640px, em grade a partir de 1024px.
- Desktop (1024px ou mais): coluna flexível, conteúdo superior com altura natural e três painéis gráficos com mínimo de 19rem. Área interna do gráfico, incluindo controles de modo, com mínimo de 13,5rem. Rolagem vertical do workspace quando a altura não for suficiente.
- Compactação seletiva para viewport desktop com altura de até 896px (56rem): espaçamentos, filtros, abas, cards de KPI e resumo. Mantém ajuda contextual, valores, alertas de amostra baixa, comparativos e textos; não reduz o zoom nem corta o resumo para encaixar.
- Notas de medição e estados de carregamento seguem o fluxo; temas, ferramentas de gráfico e demais módulos preservados. A compactação não é aplicada abaixo de 1024px.
- Nenhuma mudança nas fórmulas, API, consultas, filtros, permissões, exportação, paleta de gráficos, banco ou sistema industrial.

## Validação
- Teste estático integrado à suíte test:ui existente.
- Teste de geometria em Chromium e Firefox com CSS compilado e estrutura representativa do BI (fixture de apresentação, não execução de dados reais). Casos 1366×650, 1666×820, 1920×950, 390×844, 800×700; nota de medição, textos longos, exclusividade de navegação, largura, altura mínima, acesso por rolagem e empilhamento mobile. Capturas publicadas na CI.
- Homologação no notebook: atualizar após merge autorizado e backup; conferir monitor de 22 polegadas, 100% de zoom, tema claro/escuro, filtros e gráficos com diferentes amostras; confirmar controles de expansão e demais abas. Em janelas muito baixas a rolagem é intencional.
- Não atualizar o servidor industrial nesta etapa.
