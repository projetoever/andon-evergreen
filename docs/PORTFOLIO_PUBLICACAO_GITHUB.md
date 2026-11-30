# Checklist — Apresentação pública e portfólio ANDON

**Revisão:** 30/11/2026 · **Estado:** proposta editorial, itens de configuração e direitos pendentes.  
**Escopo:** melhorar a experiência de recrutadores, engenheiros, interessados e possíveis clientes; não anunciar comercialização nem homologação que não ocorreu.

## 1. Metadados recomendados para “About” no GitHub

A descrição, os tópicos e o campo de site aparecem na página inicial do GitHub e devem ser preenchidos por quem tem permissão de manutenção do repositório.

**Descrição sugerida para colar no GitHub:**

> ANDON Web Industrial | Gestão visual e manutenção industrial, rastreabilidade de chamados, BI e controle de acesso. React, Fastify, Prisma e PostgreSQL.

**Topics sugeridos:** `andon`, `industrial-maintenance`, `manufacturing`, `react`, `typescript`, `fastify`, `postgresql`, `prisma`, `industrial-automation`, `data-analytics`.

**Homepage:** manter em branco até haver página pública autorizada. Não usar URL de servidor local, painel interno ou instalação de cliente. O GitHub não fornece um site de demonstração neste momento.

**GitHub social preview:** publicar depois de receber uma imagem/print sanitizado e aprovado; formato visual deve respeitar a marca e autorização da organização.

*Os metadados acima são sugestões. Não foram alterados diretamente na configuração do repositório pelo lote documental.*

## 2. O que apresentar primeiro

| Visitante | O que deve encontrar em menos de 1 minuto |
|---|---|
| Recrutador | Problema industrial, stack, competências, evidências de engenharia e estudo de caso |
| Profissional técnico | Arquitetura, modelos, acesso, BI, testes e limites |
| Cliente | Necessidade atendida, módulos, escopo, estágio de piloto e documentação de uso |
| Interessado/entusiasta | Explicação acessível do fluxo ANDON, tecnologias e evolução do produto |

A página inicial deve ser curta e encaminhar para o [estudo de caso](PORTFOLIO_ESTUDO_DE_CASO.md), o [resumo em inglês](PORTFOLIO_CASE_STUDY_EN.md) e a [documentação](README.md). O README técnico original fica preservado em [arquivo histórico](README_TECNICO_HISTORICO_20261130.md).

## 3. Segurança, direitos e imagens

- [ ] Confirmar titularidade de código, marca Ever Green, interface, ícones, dados e materiais de divulgação.
- [ ] Definir e publicar a licença **somente após decisão formal do titular dos direitos**. Um repositório público sem arquivo de licença não é automaticamente open source.
- [ ] Fazer uma verificação de segredos, certificados, tokens, credenciais, arquivos de configuração e históricos antes de promover o repositório como portfólio; gitignore isoladamente não remove histórico já publicado.
- [ ] Definir canal privado de reporte de falhas de segurança; evitar orientar pessoas a divulgar segredos ou vulnerabilidades em issues públicas.
- [ ] Não publicar screenshots com nomes de máquinas/equipamentos identificáveis, IPs, usuários, ordens de serviço ou rastros da fábrica sem autorização e sanitização.
- [ ] Separar funcionalidades **implementadas no código**, testes automatizados e comprovação de instalação/benefícios industriais.
- [ ] Para portfólio individual, registrar autoria e participação com evidências próprias e aprovação aplicável. Não atribuir projeto corporativo integralmente a uma pessoa sem comprovação.
- [ ] Não prometer percentuais de redução de paradas ou ROI sem relatório medido e aprovado.

## 4. Higiene do repositório

- [ ] Revisar PRs antigas em estado `draft`, inclusive as intituladas `CI ONLY` ou `NUNCA MERGIR`: classificá-las como histórico/experimento, encerrar somente após verificar dependências, referências e aprovação do responsável.
- [ ] Distinguir PR de documento de revisão de release e PR com mudança de código funcional; nenhuma PR de teste deve ganhar merge por engano.
- [ ] Quando aplicável, revisar templates de issue, política de segurança, política de contribuição e automações de scan. Não criar um arquivo de licença por inferência.
- [ ] Ao concluir imagens do produto, atualizar o README e os manuais com print sanitizado, legenda curta, versão e revisão.
- [ ] Rever periodicamente README, metadados e case study para não destacar estados de PR ou commits já superados.

## 5. Checklist de publicação editorial

- [ ] Índices e referências relativos sem 404.
- [ ] Linguagem clara e adequada a engenheiros, recrutadores e clientes.
- [ ] PT-BR como primário; resumo EN fiel e sem promessas extras.
- [ ] Correção técnica dos nomes de módulos, stack e status de release.
- [ ] Ausência de dados industriais novos não autorizados.
- [ ] CI aprovada para o SHA final, revisão da PR e merge autorizado.
- [ ] Metadados do GitHub aplicados manualmente por mantenedor.
- [ ] Atribuição profissional e direitos de uso aprovados antes de campanhas externas.

**Decisão editorial recomendada:** manter o repositório como portfólio de engenharia **com contextualização correta da participação e do estado do produto**, sem oferecer builds, suporte ou cópia de fonte como se já fossem direitos conferidos.
