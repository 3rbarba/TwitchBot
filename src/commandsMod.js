import { sendChatMessage, sh } from "./eventsChat.js";
import { refreshToken } from "./auth.js";
import { addArrayStreamer, ArrayStreamers, removeArrayStreamer, shoutoutList } from "./shoutout.js";
import { getStreamerByName } from "./utils.js";
import { reloadWS, stopWS } from "./websocket.js";

export async function command(msg){
    if (msg.toLowerCase().includes('?ping')){
        sendChatMessage("/me pong 🍆");
    }
    if(msg.toLowerCase().includes('?refresh')){
        refreshToken()
        sendChatMessage('/me token recarregado')
    }
    //comandos com 2 args
    const [commandName, arg1, arg2] = msg.trim().toLowerCase().split(/\s+/);

    switch (commandName) {
        case '?reconnect':
            reloadWS();
            break;
        case '?stop':
            stopWS();
            break;
        case '?streamer': {
            const streamerFormated = (arg2 || '').replace(/^@/, '');

            switch (arg1) {
                case 'add':
                    if (!streamerFormated) {
                        sendChatMessage('Informe o nome do streamer.');
                        return;
                    }
                    addArrayStreamer(streamerFormated);
                    sendChatMessage(`Streamer @${streamerFormated} adicionado com sucesso!`);
                    break;
                case 'remove':
                    if (!streamerFormated) {
                        sendChatMessage('Informe o nome do streamer.');
                        return;
                    }
                    removeArrayStreamer(streamerFormated);
                    sendChatMessage(`Streamer @${streamerFormated} removido com sucesso!`);
                    break;
                case 'lista':
                    await ArrayStreamers();
                    await sendChatMessage(`A lista de streamers parceiros: ${shoutoutList.join(', ')}`);
                    break;
                case 'autosh':
                    await sendChatMessage('Os streamers que ainda estão na lista de shoutout são: ' + shoutoutList.join(', '));
                    break;
                default:
                    sendChatMessage('Comando incorreto, utilize: ?streamer <add|remove> <streamer>');
            }
            break;
        }
        case '?sh':
        case '!sh':
        case '?s2': {
            const streamer = (arg1 || '').replace(/^@/, '');

            if (!streamer) {
                sendChatMessage('Informe o nome do streamer.');
                return;
            }

            const streamerData = await getStreamerByName(streamer);
            if (!streamerData) {
                sendChatMessage(`Streamer @${streamer} não encontrado.`);
                return;
            }

            await sh(streamerData.id, streamerData.display_name);
            break;
        }
    }

}