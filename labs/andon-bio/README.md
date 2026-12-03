# ANDON BIO 2A — laboratório isolado
Data: 03/12/2026. Base: main@bd5dabe435d5567eb88c6bd8581d194b34699437.
Não é componente produtivo, não utiliza SDK nem USB, não coleta biometria, não acessa API ANDON, banco, sessão ou rede industrial. Não incorporar ao instalador. Identidades e amostras são strings fictícias em memória do navegador. Não há autenticação real, criptografia de templates, assinaturas de agente ou controle de acesso administrativo real; os desafios e políticas são uma simulação de contrato e comportamento, não prova de segurança.
## Executar com Node 22
Na raiz do repositório: `node --test labs/andon-bio/core.test.mjs` e `node labs/andon-bio/serve.mjs`. Acessar http://127.0.0.1:8095. Ctrl+C encerra. Nenhum npm install. Não usar proxy nem publicar. Recarregar limpa os dados.
## Roteiro
1. Cadastrar A com amostra A; B com amostra B. Login 1:1 A funciona, B não possui permissão Hub.
2. Iniciar A e adicionar B por 1:N; encerrar A. Encerrar B individualmente deve falhar (último mantenedor).
3. Simular leitura desconhecida, baixa qualidade, falha de dedo vivo, timeout, desconexão, estação bloqueada e revogação.
4. Conferir auditoria sem amostras. Reiniciar laboratório.
## Contrato e próximos passos
createMockProvider representa capture, verify, identify, connected. A implementação futura C# terá contrato de transporte explícito, health/cancel, SDK e LFD reais; assincronismo e erros de hardware precisam ser homologados. createLab modela emissão/consumo de desafio com contexto, ACL, revogação e atendimento múltiplo. Não reutilizar como autenticação produtiva. Em BIO 3/4, implementar agente assinado, autenticação mútua, autorização e consumo atômico no Fastify/Prisma, vinculados a usuário/workstation/máquina/chamado/ação e sessão, proteção de templates e limites de tentativas. Reusar domínios centralVerifiedTechnicianAttendance, sharedAttendanceDomain, centralTechnicianEnd e demais serviços reais após revisão. Não alterar KPIs.
UI é protótipo responsivo independente inspirado na identidade do produto; não injeta rotas em /hub/admin ou /andon/admin. A paridade visual e traduções PT/EN/ZH serão feitas na integração real.
## Evidência
19 verificações do núcleo executadas no ambiente de desenvolvimento com as mesmas funções JavaScript serializadas neste pacote; executar a suíte Node no checkout para reproduzir. Interface e servidor loopback ainda requerem smoke test local. Hardware, licença de redistribuição, precisão FAR/FRR, LFD, driver, reconexão real e Windows permanecem pendentes. Merge somente após autorização.
