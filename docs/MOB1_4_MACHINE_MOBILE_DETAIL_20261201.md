# MOB 1.4 — Detalhe da Máquina e legibilidade do Dashboard mobile

**Data:** 01/12/2026. **Escopo:** ajustes visuais exclusivamente em celulares com largura inferior a 640 px; versão de referência: `main` após hotfix MOB 1.3 (`73667d02a887b11282676f910cc98bb9abfe6e6b`).

## Diagnóstico

A captura do detalhamento da máquina enviada pelo usuário mostra: cabeçalho dividido em três faixas, relógio separado da identificação, ações quebradas em duas linhas, selo de estado e programação repetidos visualmente e quatro cartões de condição/horários/falha empilhados antes do início dos detalhes do chamado. No Dashboard mobile, os textos dos cards resumidos e indicadores ainda estavam menores que o ideal.

## Mudanças

- **Cabeçalho da máquina:** hora junto à identificação via posicionamento restrito a `max-sm`, preservando apenas um `ClockDisplay`; as ações (módulos conforme permissão, som, histórico e fixar/desbloquear tela) entram numa linha rolável, com alvo de toque de 44 px e rótulos acessíveis. Nome e ID completos permanecem.
- **Status da máquina:** cartão de condição operacional ocupando a largura; horários de última mudança e início de falha lado a lado no celular; duração total da falha em destaque compacto. Tooltip e relógios continuam funcionais e com as mesmas fontes de verdade.
- **Chamado atual:** título/ID bem distribuídos, métricas e informações em duas colunas, texto de criticidade sem repetir o próprio nome na faixa mobile. Quatro tempos, motivo, especialidade, timestamps e descrições são preservados.
- **Programação de produção e setores:** controle de programação segue como duas opções visíveis e tocáveis; setores/grupos mantêm mesmos handlers, diferenciação de estados e cores, com altura mobile de 56 px.
- **Dashboard geral:** fontes dos sete indicadores e dos cards resumidos de máquina levemente maiores apenas no celular. Não alterou número de cards, paginação desktop, layout de carrossel ou prioridade P1–Pn.

## Segurança e não-regressão

- Nenhuma mudança de backend, banco, permissões, endpoints, chamados, tempos de domínio ou regras dos KPIs.
- Variantes novas são restritas a `max-sm` ou a elementos que já possuem `sm:hidden`. Desktop e tablet (>=640 px) devem conservar layout e proporções anteriores.
- Continua obrigatório validar 320/360/390/430/475/768/1024/1366 px, sem rolagem horizontal da página; rolagem horizontal dos **controles** é intencional no celular.
- Validar machineStatus running/stopped, andonStatus none/open/in_progress/post_maintenance, productionMode scheduled/not_scheduled, nomes extensos, OS obrigatória, modais de atendimento/conclusão e tela fixada.

**Situação:** desenvolvido em branch específica, requer CI e homologação visual no celular. Não representa aprovação para merge ou atualização do servidor industrial.
