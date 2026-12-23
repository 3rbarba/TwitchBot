# Bot

Bot para Twitch com comandos de chat, shoutouts automáticos, integração com EventSub WebSocket e painel web local.

## Requisitos

- Node.js 18 ou superior
- Uma aplicação criada no [Twitch Developer Console](https://dev.twitch.tv/console)
- Conta da Twitch com as permissões necessárias para o bot

## Configuração

Ao executar `npm start`, o projeto cria automaticamente um arquivo `.env` na raiz caso ele ainda não exista. Preencha as credenciais da sua aplicação Twitch:

```env
CLIENT_ID=seu_client_id
CLIENT_SECRET=seu_client_secret
```

Configure na aplicação da Twitch a URL de redirecionamento:

```text
http://localhost:3000
```

Ao executar `npm start`, o projeto cria automaticamente o arquivo `bot.config` na raiz caso ele ainda não exista. Preencha os dados do bot e do canal antes de usar o bot:

```text
BOT_NAME='NomeDoBot'
BOT_ID='id_do_bot'
BROADCASTER_ID='id_do_canal'
TIMESTAMP_EXPIRE='0'
URL_WEBHOOK_DISCORD='url_opcional_do_webhook'
```

Se o arquivo já existir, ele será preservado e não será sobrescrito. `bot.config` e `.env` não devem ser publicados, pois contêm configurações e credenciais locais.

## Instalação e execução

Na raiz do projeto, execute:

```bash
npm install
npm start
```

O comando `npm start` inicia o aplicativo. Configure as contas e integrações pela janela Configurações antes de autenticar o bot.

Depois, abra no navegador:

```text
http://localhost:3000/bot-twitch
```

Autorize o bot com a Twitch. Os tokens serão salvos localmente em `data/token.json`. Ao iniciar novamente, o bot valida o token e tenta renová-lo quando necessário.

## Comandos do chat

Os comandos são aceitos para os usuários autorizados no código do bot.

| Comando | Função |
| --- | --- |
| `?ping` | Responde `pong`. |
| `?refresh` | Solicita a renovação do token OAuth. |
| `?reconnect` | Reconecta o WebSocket do EventSub. |
| `?stop` | Encerra a conexão atual do WebSocket. |
| `?sh nome` | Envia um shoutout para um canal. Também aceita `!sh nome` e `?s2 nome`. |
| `?streamer add nome` | Adiciona um streamer à lista de shoutouts automáticos. |
| `?streamer remove nome` | Remove um streamer da lista. |
| `?streamer lista` | Mostra os streamers cadastrados. |
| `?streamer autosh` | Mostra os streamers que ainda aguardam shoutout. |

Também é possível gerenciar a lista pela página `/shoutout`.

## Shoutouts automáticos

Quando um streamer cadastrado entra no chat, o bot remove o nome da lista e envia um shoutout. Shoutouts que recebem `429 Too Many Requests` são colocados novamente em uma fila e tentados pela tarefa periódica.

## Estrutura principal

```text
src/app.js          Inicialização, validação do token e tarefas
src/auth.js         OAuth e renovação de tokens
src/commandsMod.js  Comandos de chat
src/eventsChat.js   Mensagens, shoutouts e anúncios
src/files.js        Leitura e gravação dos arquivos locais
src/routes.js       Servidor Express e rotas do painel
src/shoutout.js     Lista e fila de shoutouts
src/tasks.js        Tarefas periódicas
src/utils.js        Consultas à API da Twitch
src/websocket.js    Conexão e inscrições do EventSub
public/             Páginas e estilos do painel
```

## Dados locais

O aplicativo salva configurações, credenciais, tokens OAuth, módulos, mensagens do Discord, shoutouts e logs na pasta de dados do usuário do Electron (no Windows, normalmente `%APPDATA%\\chickbot`). As mensagens de início e fim da live podem ser editadas em Twitch → Mensagens e ficam em `messages.json`; o marcador `{streamer}` é substituído pelo nome configurado do canal. Na primeira execução, arquivos legados de `data/`, `logs/`, `.env` e `bot.config` são copiados para essa pasta sem substituir arquivos já existentes. Nunca compartilhe tokens ou o conteúdo do `.env`.

## Atualizações automáticas

O aplicativo instalado pelo `Setup.exe` Squirrel para Windows verifica atualizações ao iniciar e periodicamente usando o serviço `update.electronjs.org`. Quando uma nova versão é baixada, o aplicativo solicita que o usuário reinicie para instalá-la; a cópia distribuída em ZIP não se atualiza automaticamente. Esse fluxo exige que o repositório `3rbarba/TwitchBot` seja público e que as versões sejam publicadas como GitHub Releases com os artefatos Squirrel gerados pelo Electron Forge.

Para publicar uma atualização:

1. Incremente a versão em `package.json`.
2. Crie um token do GitHub com permissão de escrita no conteúdo do repositório e defina-o na variável de ambiente `GITHUB_TOKEN`.
3. Execute `npm run publish` para gerar e publicar os artefatos no GitHub Releases.

Cada release precisa ter uma versão maior que a instalada pelos usuários. Não publique somente o instalador `.exe`: os arquivos `RELEASES` e `*-full.nupkg` também são necessários para as atualizações do Windows.

## Rotas web

- `/`: painel principal.
- `/bot-twitch`: tela de autenticação da Twitch.
- `/shoutout`: gerenciamento visual da lista de shoutouts.
- `/api/shoutouts`: API local para consultar e alterar a lista.

## Licença

Este projeto está licenciado sob a [MIT License](LICENSE).
