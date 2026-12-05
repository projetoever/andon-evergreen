# MOB 2.1 — instalação visível e diagnóstico de confiança HTTPS mobile

Data: 04/12/2026. Base: `2fc73d917fbc69625d2bb686cf69803387af3202`.

## Problema informado

O botão MOB 2 não apareceu no smartphone e o HTTPS continua marcado como não confiável. A causa real do TLS depende da inspeção do certificado apresentado pelo servidor e da confiança do aparelho; não pode ser determinada pelo código do frontend.

## Alterações

- Card de instalação no Hub; ajuda inline dentro do login central obrigatório e na tela de erro inicial, sem diálogo sobreposto nem alteração de autorização.
- Ícone de instalação na toolbar do Dashboard ANDON, exclusivo mobile. Detecção por plataforma ou viewport estreito; nenhuma alteração da grade/carrossel desktop.
- Mensagem sobre contexto inseguro, sem afirmar indevidamente que HTTPS inválido é HTTP. JS não comprova a cadeia TLS do dispositivo; confirme no navegador.
- Menu oficial 14 > 4: diagnóstico somente leitura com SAN, validade, impressão SHA-256 do certificado servidor, host e portas do frontend/API.
- Menu 14 > 5: exportação assistida da **CA pública de laboratório mkcert** já existente, somente Windows cliente e com autorização explícita. Verificação criptográfica de assinatura do certificado configurado, CA raiz, validade e SAN do host. O arquivo DER .cer não contém chave privada; não há overwrite, publicação web, instalação de CA, troca de transporte ou restart.
- Testes de assinatura e SAN reais, rejeição de CA errada/chave, entrada mobile no Hub/login/Dashboard.

## Procedimento operacional

1. No host instalado, confira o SHA na opção 6 (saúde); use a versão atualizada.
2. Execute menu 14 > 4 sem parar os serviços. Anote host canônico, SAN, validade, emissor, portas e SHA-256 do certificado servidor. No telefone, abra as URLs indicadas do frontend e API no Wi-Fi autorizado. Identifique o código exato do aviso (CA, nome/host ou validade). Não ignore avisos nem instale CAs desconhecidas.
3. Se o SAN não contém o IP/nome usado, utilize o host canônico válido ou solicite reemissão para o endereço estável, usando o assistente de rede 14 > 3 com janela de implantação. Não troque HTTP/HTTPS, DNS, portas ou firewall para mascarar falhas.
4. Se a causa é CA não confiável: em produção, a TI deve distribuir a CA corporativa por canal gerenciado ou emitir certificado de autoridade confiável no nome DNS autorizado. Em laboratório Windows cliente, 14 > 5 permite exportar a CA pública **após consentimento**; confira a impressão SHA-256 da CA separadamente por canal confiável. Instalar uma CA raiz amplia a confiança do dispositivo; use apenas aparelhos de teste autorizados. Nunca compartilhe rootCA-key.pem ou a chave do servidor.
5. Android: configurações de segurança/credenciais > instalar certificado de CA; caminho varia conforme fabricante. iOS: instalar perfil de certificado e habilitar confiança SSL/TLS em Ajustes > Geral > Sobre > Ajustes de Confiança de Certificados. A TI deve remover a CA de teste ao fim da homologação. Não instale CA desconhecida obtida via uma conexão com alerta.
6. Após validar HTTPS sem alerta nas duas portas, reabra Hub ou ANDON e teste o botão, instalação, abertura pelo ícone e nova sessão/workstation conforme regras existentes.

## Limitações

Não foi instalado certificado em aparelho real e não foi inspecionado o certificado atualmente servido pela instalação do usuário. O CI não comprova confiança no celular nem instalação nativa. Sem serviço offline, sem mudanças em API, banco, credenciais ou permissões. O servidor produtivo continua sob política de TI e exige autorização de implantação.

Referências: https://github.com/FiloSottile/mkcert ; https://support.apple.com/en-us/102390 ; https://support.google.com/pixelphone/answer/2844832 ; https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
