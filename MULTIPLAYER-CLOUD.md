# F1 Manager 2026 — Multiplayer pela internet

## Arquitetura
- O jogo principal continua publicado no GitHub Pages.
- Os jogadores abrem o mesmo link em seus próprios celulares ou computadores.
- As salas e conexões WebSocket ficam em um Cloudflare Worker com Durable Objects.
- Nenhum computador dos jogadores funciona como servidor.
- O modo carreira individual permanece independente.

## Backend incluído
O Worker está em `multiplayer-cloudflare/`. Ele fornece:
- endpoint de saúde em `/health`;
- criação de sala com código curto em `/ws?mode=create&name=...`;
- entrada por código em `/ws?mode=join&room=ABC123&name=...`;
- até dois jogadores por sala;
- sincronização de presença e estado pronto;
- conexão WebSocket persistente por sala.

## Publicação
A publicação exige uma conta Cloudflare e autorização do repositório GitHub pelo titular da conta. Por segurança, não coloque senhas, tokens ou chaves privadas no código ou nesta conversa. Um responsável pela conta deve fazer a autorização e a publicação.

1. Acesse o painel Cloudflare e abra **Workers & Pages**.
2. Crie um Worker a partir do repositório GitHub `eusouoennio-dotcom/F1-Manager-2026`.
3. Configure o diretório raiz como `multiplayer-cloudflare`.
4. Use o arquivo `wrangler.jsonc` para a configuração do Worker e Durable Object.
5. Publique e copie o endereço `*.workers.dev` gerado.
6. Teste o endereço acrescentando `/health`; a resposta esperada contém `{"ok":true}`.

O Cloudflare permite conectar o repositório GitHub e publicar automaticamente a cada atualização. Consulte a documentação oficial: https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/

## Estado e limitações
Esta é a primeira camada de salas online: criação, entrada, presença e pronto. Ainda não sincroniza carreira, equipes, mercado de pilotos, calendário, estratégias ou resultados de corrida. Esses recursos precisam de um protocolo de estado de carreira e integração com o simulador do jogo antes de serem liberados.

O endereço público do Worker ainda precisa ser associado à tela Multiplayer do jogo após a publicação. Não informe um endereço fictício nem considere o multiplayer online ativo antes desse teste.
