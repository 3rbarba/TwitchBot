import WebSocket from 'ws';
import { AnnounceChat, sh } from '../chatevents.js';
import { readTokenFromFile } from '../files.js';
import { shoutoutList } from './shoutout.js';
import { commandMods, commandViewers } from './commands.js';
import { getBroadcasterId, formatLog, sendLog, getTwitchEmoteUrl, getBotId } from '../utils.js';
import { isTwitchModuleEnabled } from './module-settings.js';

const EVENTSUB_WEBSOCKET_URL = 'wss://eventsub.wss.twitch.tv/ws?keepalive_timeout_seconds=180';
let CLIENT_ID = process.env.CLIENT_ID;
let BOT_USER_ID = null;
let CHAT_CHANNEL_USER_ID = null;
let websocketSessionID;
let currentWebSocket = null; 

function getOAuthToken() {
    return readTokenFromFile('access_token');
}

export async function startWS() {
    if (!CHAT_CHANNEL_USER_ID) {
        CHAT_CHANNEL_USER_ID = await getBroadcasterId();
    }
    if(!BOT_USER_ID){
        BOT_USER_ID = await getBotId();
        
    }
    if (currentWebSocket === null) {
        currentWebSocket = new WebSocket(EVENTSUB_WEBSOCKET_URL);
    }
    
    currentWebSocket.on('error', console.error);

    currentWebSocket.on('open', () => {
        sendLog(formatLog(`Conexão websocket estabelecida com: ${EVENTSUB_WEBSOCKET_URL}`, 'success'), 'success');
    });
    
    currentWebSocket.on('message', (data) => {
        const rawMessage = data.toString().trim();
        if (!rawMessage) return;

        let message;
        try {
            // 1. Passo do Parse isolado
            message = JSON.parse(rawMessage);
        } catch (parseError) {
            sendLog(formatLog(`Erro ao analisar JSON do WebSocket: ${parseError.message}`, 'WebSocketError'), 'error');
            return;
        }

        try {
            // 2. Passo do tratamento da mensagem isolado
            handleWebSocket(message);
        } catch (handlerError) {
            // Isso vai mostrar exatamente qual linha ou função dentro do handleWebSocket quebrou
            console.error("Erro interno ao processar evento do WebSocket:", handlerError);
            sendLog(formatLog(`Erro ao processar evento: ${handlerError.message}`, 'WebSocketError'), 'error');
        }
    });

    currentWebSocket.on('close', (code, reason) => {
        sendLog(formatLog(`Conexão WebSocket fechada (Código: ${code}). Tentando reconectar em 5 segundos`, 'WebSocketInfo'), 'info');
        setTimeout(() => {
            startWS();
        }, 5000);
    });

    return currentWebSocket;
}

export function reloadWS() {
    console.log("Reconectando com WebSocket");
    
    if (currentWebSocket) {
        currentWebSocket.removeAllListeners('close');
        currentWebSocket.close();
        currentWebSocket = null;
    }

    return startWS();
}

export function stopWS() {
    console.log('Finalizando conexão com o WebSocket');

    if (currentWebSocket) {
        currentWebSocket.removeAllListeners('close');
        currentWebSocket.close();
        currentWebSocket = null;
    }
}

function needReconnect(url) {
    new WebSocket(url).on('message', (data) => {
        try {
            const message = JSON.parse(data.toString());
            sendLog(formatLog(`Reconectando com WebSocket: ${url}`, 'WebSocketInfo'), 'info');
            handleWebSocket(message);
        } catch (error) {
            console.error("Erro ao analisar mensagem JSON do WebSocket:", error);
        }
    });
}

function handleWebSocket(data) {
    switch (data.metadata.message_type) {
        case 'session_welcome':
            websocketSessionID = data.payload.session.id;
            registerAllListeners().catch((error) => {
                sendLog(formatLog('falha ao registrar eventos', 'WebSocketError'), 'error');
            });
            break;
        case 'session_reconnect':
            websocketSessionID = data.payload.session.id;
            needReconnect(data.payload.session.reconnect_url);
            sendLog(formatLog('Foi solicitado a reconexão com WebSocket. Reconectando', 'WebSocketInfo'), 'info');
            registerAllListeners().catch((error) => {
                sendLog(console.error('Falha ao registrar os eventos da Twitch:', error.message),'error');
            });
            break;
        case 'notification':
            switch (data.metadata.subscription_type) {
                case 'channel.chat.message':
                    if (process.send) {
                        process.send({
                            type: 'chat:message',
                            username: data.payload.event.chatter_user_login,
                            message: data.payload.event.message.text,
                            source: 'twitch - ' + (data.payload.event.source_broadcaster_user_login !== null ? data.payload.event.source_broadcaster_user_login : data.payload.event.broadcaster_user_login),
                            //badge: data.payload.event.badges.map(badge => `${badge.set_id}/${badge.id}`).join(', '),
                            color: data.payload.event.color
                        });
                    }

                    
/*                     const event = data.payload.event;

                    // Para pegar os badges formatados (ex: "moderator/1, subscriber/12")
                    const badgesList = event.badges ? event.badges.map(b => `${b.set_id}/${b.id}`).join(', ') : 'nenhum';

// Para ler o primeiro fragmento
const firstFragment = event.message.fragments[0];

// Guarda o objeto do emote de forma limpa (pode ser undefined se for apenas texto)
const currentEmote = firstFragment?.emote;

console.log(
  `TWITCH->[${event.chatter_user_login}]: ${event.message.text}\n` +
  `emote: ${JSON.stringify(currentEmote)}\n` +
  // Correção dos logs: evita quebrar se o ID ou format forem nulos
  `https://jtvnw.net${currentEmote?.id || ''}/${JSON.stringify(currentEmote?.format || [])}/\n` +
  `text: ${firstFragment?.text}\n` +
  `mention: ${JSON.stringify(firstFragment?.mention)}\n` +
  `badges: ${badgesList}`
);

// SÓ chama a função se o fragmento realmente contiver um emote
if (currentEmote) {
  // Passa o OBJETO real, sem JSON.stringify
  const emoteUrl = getTwitchEmoteUrl(currentEmote); 
  console.log(`[CHICKBOT] URL do Emote Gerada: ${emoteUrl}`);
  
  // Guarde ou use a 'emoteUrl' aqui conforme a lógica do seu bot...
} else {
  console.log("[CHICKBOT] O primeiro fragmento da mensagem não é um emote.");
} */

                    const usuarioAtual = data.payload.event.chatter_user_login.toLowerCase();
                    if (isTwitchModuleEnabled('automaticShoutout') && shoutoutList.includes(usuarioAtual)) {
                        const index = shoutoutList.indexOf(usuarioAtual);
                        if (index > -1) {
                            shoutoutList.splice(index, 1); 
                        }
                        sendLog(formatLog(`\n 🎉 Streamer parceiro chegou no chat: [${usuarioAtual}]<${data.payload.event.chatter_user_id}>.`, 'success'),'info');
                        sh(data.payload.event.chatter_user_id, usuarioAtual);
                    }
                    if (data.payload.event.badges?.some(badge => badge.set_id === 'moderator' || badge.set_id === 'broadcaster' || badge.set_id === 'lead_moderator') || data.payload.event.chatter_user_login === 'erick_barb') {
                        commandMods(data.payload.event.message.text); 
                    }else{
                        commandViewers(data.payload.event.message.text)
                    }
                    break;

                case 'channel.raid':    
                    sendLog(formatLog(`🚀 Raid recebida de: ${data.payload.event.from_broadcaster_user_login} (${data.payload.event.from_broadcaster_user_id})`, 'WebSocketInfo'), 'info');
                    if (isTwitchModuleEnabled('automaticShoutout')) {
                        sh(data.payload.event.from_broadcaster_user_id, data.payload.event.from_broadcaster_user_login);
                    }
                    break;
                case 'channel.ad_break.begin':
                    sendLog(formatLog('Vai iniciar um anuncio agora', 'WebSocketInfo'), 'info');
                    AnnounceChat(`Vai começar um anuncio de ${data.payload.event.duration_seconds}. Fica com a gente`);
            }
            break;
    }
}

async function subscribeEvent(type, version, condition) {
    const response = await fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + getOAuthToken(),
            'Client-Id': CLIENT_ID,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            type,
            version,
            condition,
            transport: {
                method: 'websocket',
                session_id: websocketSessionID
            }
        })
    });

    const responseText = await response.text();
    let data = null;
    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = { message: responseText };
        }
    }

    if (response.status === 401) {
        sendLog(formatLog(`Erro 401 ao registrar ${type}: ${JSON.stringify(data || response.statusText)}`, 'WebSocketError'), 'error');
        return false;
    }
    if (response.status !== 202 && response.status !== 403) {
        sendLog(formatLog(`Falha ao registrar ${type}: ${response.status} ${JSON.stringify(data || response.statusText)}`, 'WebSocketError'), 'error');
        return false;
    }

    sendLog(formatLog(`${type} [${data?.data?.[0]?.id ? `${data.data[0].id} Conectado` : 'Sem conexão'}]`, 'success'), 'success');
    //console.log(`${type} [${data?.data?.[0]?.id ? `${data.data[0].id} Conectado` : 'Sem conexão'}]`);
    return true;
}

async function registerAllListeners() {
    try {
        await subscribeEvent('channel.chat.message', '1', {
            broadcaster_user_id: CHAT_CHANNEL_USER_ID,
            user_id: BOT_USER_ID
        });
        await subscribeEvent('channel.raid', '1', {
            to_broadcaster_user_id: CHAT_CHANNEL_USER_ID
        });
        await subscribeEvent('channel.ad_break.begin', '1', {
            broadcaster_user_id: CHAT_CHANNEL_USER_ID,
            user_id: BOT_USER_ID
        });
    } catch (error) {
        sendLog(formatLog(`Não foi possível registrar os eventos da Twitch: ${error.message}`, 'WebSocketError'), 'error');
    }
}