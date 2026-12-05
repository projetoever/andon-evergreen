# MOB 2 — ANDON App: instalação no smartphone

**Data:** 04/12/2026. **Base:** main `ba0470fcc87d612d3c9e531456051d66ff564940`. **Escopo:** interface de instalação PWA/atalho do ANDON, não um APK nativo.

## Entrega

- No Hub, em smartphone/tablet identificável, um card compacto oferece **Instalar ANDON** ou **Criar atalho** quando a conexão não for segura. Desktop não recebe esse card.
- Manifesto local com nome ANDON Web Industrial, nome curto ANDON, `start_url: /hub`, `scope: /`, `display: standalone`.
- Ícones PNG locais de 180, 192 e 512 px, derivados da geometria e das cores do favicon oficial; manifesto inclui também o SVG original. Os PNG são derivados raster, não substituem o SVG oficial.
- Android: aciona o prompt de instalação nativo se disponibilizado pelo navegador e apresenta instruções do menu como fallback.
- iPhone/iPad: instruções de Compartilhar > Adicionar à Tela de Início > Abrir como App da Web (quando disponível).
- Se o navegador informar instalação ou modo standalone, o card é omitido.
- Traduções PT-BR, EN e zh-TW; operação no mesmo host/origem do Hub, sem serviços externos.

## Segurança e rede

A instalação PWA exige HTTPS confiável na rede local (localhost/loopback possui exceções de desenvolvimento); um IP privado via HTTP não deve ser tratado como origem segura. Atalhos HTTP dependem do navegador. Não redirecionar, alterar portas, desabilitar validação de certificado nem importar certificados automaticamente. Usar a infraestrutura TLS oficial do ANDON e certificado válido/confiável para o nome ou IP efetivamente utilizado pelo telefone. Em instalação legada HTTP, manter a operação atual.

Não é implantado service worker, Cache Storage, sincronização offline nem armazenamento de credenciais. O ANDON permanece online, exige os mesmos controles de workstation, autenticação, escopo e permissões. Uma instalação pode exigir novo login/admissão conforme o navegador e o sistema operacional. Não habilita notificações push nem acesso remoto fora da rede. O servidor precisa estar acessível pelo smartphone.

## Aceite

1. Conferir manifesto e PNGs no runtime compilado, MIME correto, dimensões e decodificação.
2. Chrome Android em HTTPS confiável: abrir Hub, tocar Instalar ANDON, confirmar instalação, voltar à tela inicial, abrir o ícone e verificar Hub em standalone.
3. iPhone/iPad Safari: criar app na tela inicial seguindo as instruções; conferir logo, abertura e autenticação.
4. HTTP legado: verificar botão Criar atalho e orientação sem prometer instalação nativa.
5. Negar/cancelar instalação, abrir guia manual, reabrir Hub e confirmar que não há alterações de sessão, permissões ou chamados.
6. Desligar conectividade com o servidor em ambiente de homologação: não exibir dados operacionais falsamente atuais, nem permitir ações offline.
7. Comparar Hub desktop e telas do ANDON antes/depois; não adicionar controles ao Dashboard desktop.
8. CI: testes unitários de manifesto e PNG, regressão de navegador com evento de instalação simulado. O CI não substitui instalação física em Android/iOS.

Referências: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable ; https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios

**Estado:** implementação em branch; merge depende de aprovação. Nenhuma alteração no servidor instalado.
