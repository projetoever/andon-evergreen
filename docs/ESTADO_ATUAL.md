# Estado atual — ANDON Web Industrial

## Atualização de referência de repositório — 30/11/2026

- **Último commit da `main` auditado nesta revisão:** `8520adbc07671984785dea45f5c86b29ecba4111`, incorporando refinamento de História Global e linha do tempo operacional (PENTE 3-H). O commit anterior, `11dc9092435c77f909f43b196c11666b699c7f87`, corrigiu o token CSRF na edição de máquinas (PENTE 5-B); `11bb5a557dfa3f3208f82dcd1a019d967d1e1270` havia integrado o botão de salvar no cadastro de máquinas. A versão instalada no notebook/servidor segue não verificada por esta revisão.
- **Marco documental M1:** integrado por squash na [PR #657](https://github.com/projetoever/andon-evergreen/pull/657), commit `630737c559cb93f6283eb77d9c1b77d66b731c54`.
- **Fase 4 documental:** [PR #658](https://github.com/projetoever/andon-evergreen/pull/658) em *draft*, com CI verde no seu HEAD `d8e297c685973881a82085e4d66794b5d1bf83f7`; ainda não mesclada na data desta revisão.
- **Versão do manifesto da aplicação:** `1.0.0-pilot.3` (canal piloto), não promovida automaticamente porque a `main` recebeu commits. Nem o SHA do servidor industrial nem o do notebook foi verificado por esta atualização editorial.
- **HML:** DOC1-QA-H01..H28 definidos, mas execução com evidência em notebook/dispositivo real continua pendente neste conjunto documental. Não alegar resultados de fábrica ou ROI sem estudo aprovado.
- **Apresentação externa:** [estudo de caso técnico](PORTFOLIO_ESTUDO_DE_CASO.md) e [versão resumida em inglês](PORTFOLIO_CASE_STUDY_EN.md) preparados em PR documental de vitrine; nenhuma licença comercial ou autorização pessoal foi presumida.

A seção abaixo é o **registro histórico do baseline de 25/11/2026**, preservado para rastreabilidade. Para o estado de cada commit posterior à data acima, consultar o [histórico de commits](https://github.com/projetoever/andon-evergreen/commits/main) e o código correspondente, não inferir implantação.

---


**Revisão documental:** 25/11/2026 · **Canal:** piloto `1.0.0-pilot.3`  
**Fonte verificada:** `main@6018335c6f085757a0fd35faed8a2893f4f03e0a`.  
**Importante:** versão de código integrado **não** significa que este SHA esteja instalado ou homologado no notebook/servidor industrial. Veja [DOC 1](DOC1_MARCO_20261125.md).

## Arquitetura efetiva da linha piloto
- Web frontend via Hub e módulos ANDON, Histórico, Prioridades, BI e painéis administrativos.
- Backend Node.js/Fastify + Prisma com PostgreSQL persistente.
- Controle de usuários, sessão, permissões, escopo de máquinas e workstations; ações protegidas no servidor.
- Operações industriais registradas em histórico e eventos auditáveis.
- Instalador Windows do piloto, Health, scripts de atualização e recuperação documentados; `release-manifest.json` é a fonte da versão de instalação (`1.0.0-pilot.3`).
- Configurações de rede, PostgreSQL e transporte variam por perfil e ambiente; não extrapolar HTTPS de laboratório para fábrica.

## Funcionalidades presentes no código da main
1. **ANDON operacional:** máquinas, setores/grupos, chamados e OS conforme política, múltiplos técnicos, atendimento/acompanhamento/encerramento e histórico.
2. **Dashboard:** cards com setor e grupo, status e rótulos de máquinas mais legíveis; destaques configuráveis de prioridades P1..Pn.
3. **Prioridades:** sequência, visão de programação independente do rank, operação sujeita a permissão, concorrência e auditoria.
4. **Histórico Global:** filtros, navegação, identificação dos participantes, tempos individuais e indicadores de parada.
5. **BI:** indicadores com regras de elegibilidade/coortes, filtros, visuais interativos e estados de falta de amostra; gráficos revisados para leitura/contraste.
6. **Hub/Admin/Auditoria:** menus conforme autorização, configuração, `audit.read` e `audit.export`, log central e exports protegidos.
7. **Mobile (MOB 1):** refinamento responsivo integrado, ainda **sem aceite funcional comprovado em aparelhos reais**.

Os detalhes e PRs estão em [Matriz DOC 1](DOC1_MATRIZ_FUNCIONAL_20261125.md); os critérios de integridade em [Metodologia BI](BI_METODOLOGIA_E_QUALIDADE.md). A documentação REFINE e PENTE mais antiga permanece como registro de evolução, não é automaticamente o estado final da main.

## Distinção de estados
- **Integrado:** código mesclado em main; SHA de referência acima.
- **CI:** último workflow da PR MOB 1 [45724520894](https://github.com/projetoever/andon-evergreen/actions/runs/45724520894) consta como `success`; executar novamente os gates pertinentes se o SHA de release mudar.
- **Homologação:** ainda precisa completar cenários DOC1-H01..H12 no notebook e dispositivos reais.
- **Implantação fabril:** não inferida e não realizada nesta atualização documental.
- **Comercialização:** requer aceite de segurança, suporte, licença/direitos e pacote documentado.

## Próximos gates
Revisar mudanças paralelas, congelar o SHA candidato, validar backup e restaurabilidade em ambiente isolado, homologar por perfil/módulo, construir manuais com screenshots dessa versão, gerar release notes e entregável com código após autorização. A documentação pública evita segredos e topologia interna de clientes.
