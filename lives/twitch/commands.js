import { sendChatMessage, sh, createClip } from "../chatevents.js";
import { refreshToken } from "./auth.js";
import { addArrayStreamer, ArrayStreamers, removeArrayStreamer, shoutoutList } from "./shoutout.js";
import { getStreamerByName } from "../utils.js";
import { reloadWS, stopWS } from "./websocket.js";
import { isTwitchModuleEnabled } from "./module-settings.js";

export async function commandMods(msg){
    if (msg.toLowerCase().includes('?ping')){
        await sendChatMessage("/me pong");
    }
    if(msg.toLowerCase().includes('?refresh')){
        refreshToken()
        await sendChatMessage('/me token recarregado')
    }
    if(msg.toLowerCase().includes('?clipe' || '?clip' || '?clipar' || '!clip' || '!clipe' || '!clipar')){
        const title = msg.trim().split(/\s+/).slice(1).join(' ');
        createClip(title)
    }
    const [commandName, arg1, arg2] = msg.trim().toLowerCase().split(/\s+/);
    switch (commandName) {
        case '?reconectar':
        case '?reconnect':
            reloadWS();
            await sendChatMessage('/me reconectado')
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
                    try {
                        addArrayStreamer(streamerFormated);
                        await sendChatMessage(`Streamer @${streamerFormated} adicionado com sucesso!`);
                    } catch (error) {
                        console.error('Erro ao adicionar streamer pelo chat:', error);
                        await sendChatMessage('Não foi possível salvar o streamer.');
                    }
                    break;
                case 'remove':
                    if (!streamerFormated) {
                        sendChatMessage('Informe o nome do streamer.');
                        return;
                    }
                    try {
                        removeArrayStreamer(streamerFormated);
                        await sendChatMessage(`Streamer @${streamerFormated} removido com sucesso!`);
                    } catch (error) {
                        console.error('Erro ao remover streamer pelo chat:', error);
                        await sendChatMessage('Não foi possível atualizar a lista de streamers.');
                    }
                    break;
                case 'lista':
                    await ArrayStreamers();
                    await sendChatMessage(`A lista de streamers parceiros: ${shoutoutList.join(', ')}`);
                    break;
                case 'autosh':
                    await sendChatMessage('Os streamers que ainda estão na lista de shoutout são: ' + shoutoutList.join(', '));
                    break;
                default:
                    sendChatMessage('Comando incorreto, utilize: ?streamer <add|remove|lista|autosh> <streamer>');
            }
            break;
        }
        case '?sh':
        case '!sh':
        case '?s2': {
            if (!isTwitchModuleEnabled('manualShoutout')) {
                break;
            }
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
export function commandViewers(msg) {
    const lowerMsg = msg.toLowerCase();
    if (lowerMsg.includes('?clipe') || lowerMsg.includes('?clip') || lowerMsg.includes('?clipar') || lowerMsg.includes('!clip') || lowerMsg.includes('!clipe') || lowerMsg.includes('!clipar')) {
        const title = msg.trim().split(/\s+/).slice(1).join(' ');
        createClip(title);
    }
}