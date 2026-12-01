# PENTE 3-I — Ajuda contextual e leitura didática do Histórico Global

Escopo: apresentação do módulo `/history`, sem gravação nem alteração de cálculo.

## Implementação
- `HistoryHelp`: controle único com botão “?”, Radix Popover, toque/clique/teclado, saída em portal, ajuste responsivo, contraste dos tokens do tema, cabeçalho e texto em PT/EN/ZH.
- Resumo global: explicações do total, distribuição por situação e por categoria; diferença entre lista paginada e universo autorizado.
- Filtros, ordenação e ficha de ocorrência: explicações separadas e curtas.
- Detalhes operacionais: ajuda em linha do tempo, tempos por fase, impacto de produção, sessões individuais, mantenedores, falhas, auditoria e critérios de BI.
- Ficha de BI: melhora de linguagem para origem, regra da abertura, responsabilidade, classificação e disposição; oito KPIs com estados simples e justificativas cautelosas. Falta de snapshot é **origem não comprovada** (não inferir botão direto). A ficha não afirma a participação efetiva de um único chamado.
- Mantidos os códigos originais em dados e logs. Valores desconhecidos não são zeros.

## Segurança e consistência
- `buildBiCallTrace` sem mudanças de regra; rotas, SQL, filtros autorizados, período, exportação, métricas e permissões preservados.
- Não alterar o PostgreSQL, auditoria, produção programada, Node-RED, CLP ou instalador.
- Popovers não contêm HTML externo; texto de ajuda é constante autorada, nunca exibido como HTML injetado.

## Aceite
1. Ajuda abre com clique/toque, Enter ou Espaço; fecha com Escape e ao selecionar fora.
2. Ajuda legível em desktop/mobile, dark/light, PT/EN/zh-TW; não depende de hover.
3. Todos os blocos importantes têm acesso contextual, sem excesso de texto em tela.
4. KPI não declara “contabilizado” sem comprovação de coorte e filtros.
5. CI verde; PR revisada; **pedir autorização do responsável antes de merge**.
6. Após merge, homologar em notebook com chamados reais, cancelados, legado sem snapshot, multi-mantenedores e dados incompletos.

