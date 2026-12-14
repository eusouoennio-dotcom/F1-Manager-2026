# F1 Manager 2026 — Multiplayer local (primeira etapa)

Este servidor permite criar uma sala para até dois jogadores na mesma rede Wi-Fi.

## Requisitos
- Node.js 18 ou superior instalado no computador.
- Os celulares e o computador conectados ao mesmo roteador Wi-Fi.

## Iniciar
1. Baixe/clique em **Code > Download ZIP** no repositório e extraia a pasta.
2. Abra o terminal dentro da pasta extraída.
3. Execute `npm install`.
4. Execute `npm start`.
5. O terminal mostrará um endereço como `http://192.168.0.10:3001`.
6. Abra esse endereço nos dois celulares. Não use o link público do GitHub Pages para a sala local.
7. Um jogador cria a sala e envia o código ao outro.

Se o Windows perguntar sobre o Firewall, permita acesso à rede privada. Não exponha a porta do servidor à internet.

## Estado desta versão
Implementado: servidor HTTP local, conexão WebSocket, criação/entrada em sala, limite de dois jogadores, presença e estado "pronto" sincronizados.

Ainda não implementado: compartilhamento de equipes/mercado/desenvolvimento e integração da simulação de corrida. A sala libera o estado de ambos prontos, mas ainda não inicia uma corrida multiplayer. O modo carreira individual permanece separado.

O GitHub Pages continua servindo a versão pública do jogo. Para partidas locais, use o endereço local exibido pelo servidor no computador.
