# HOTFIX — Watchdog global do Windows (03/12/2026)

## Evidência
Opção 4 do instalador 1.0.0-pilot.3, SHA informado bd5dabe435d5567eb88c6bd8581d194b34699437: tarefa ANDON - Watchdog Servicos em execução, portas 3001/8080/5432 em uso. O construtor de System.Threading.Mutex falhou com acesso negado para Global\ANDON_Runtime_Watchdog_1_0_0_pilot_1, antes da verificação de PostgreSQL.

## Causa e solução
As tarefas de boot/watchdog usam SYSTEM; o menu inicia o script sob a identidade do administrador. O construtor antigo pedia acesso amplo ao mutex existente com ACL padrão. A correção mantém o mesmo nome global, abre com Synchronize/Modify, cria com ACL explícita para SYSTEM e Administradores locais (SIDs independentes do idioma), sem conceder Everyone/Users nem alterar ACL de um objeto vivo. A criação concorrente reabre o objeto original. Um mutex antigo inacessível é tentado novamente por até 30 segundos; se persistir, a execução falha com diagnóstico claro e não ignora o bloqueio. A próxima execução após fechamento do último handle pode criar o objeto com as novas permissões.

A aquisição passa a ficar dentro do try/finally; só libera se adquiriu e só descarta handle não nulo. A checagem de saúde da opção 4 permanece obrigatória. Não altera banco, Docker, TLS, portas, tarefas existentes, regras de startup, serviços ou dados. Não termina processos para resolver concorrência.

## Validação
Teste Windows PowerShell 5.1 com mutex de nome aleatório, ACL legada restritiva e tarefa temporária SYSTEM real: confirma que administrador abre o mesmo mutex, não adquire durante posse SYSTEM e consegue adquirir depois da liberação. Não usa o mutex de produção. Limpeza da tarefa e dos handles em finally. CI completa e homologação no notebook após merge.

## Operação
Antes de atualizar, verificar saúde pela opção 6; não reinstalar nem apagar volumes. Após merge autorizado, usar opção 2 com backup confirmado, reabrir menu atualizado e verificar opção 4 enquanto watchdog automático roda. Validar opção 6, logs\watchdog.log e SHA efetivamente servido. Se houver mutex antigo ainda vivo, não encerrar processos indiscriminadamente; aguardar a instância anterior concluir ou usar parada/reinício planejado em janela de manutenção. Servidor industrial não alterado.
