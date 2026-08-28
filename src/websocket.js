import WebSocket from 'ws';
import { Whisper, sendChatMessage, sh} from './eventsChat.js';
import { readTokenFromFile, readBotConfig } from './files.js';
import { shoutoutList} from './shoutout.js';
import { refreshToken } from './auth.js';
import { command } from './commandsMod.js';

let CLIENT_ID = process.env.CLIENT_ID;
let BOT_USER_ID = readBotConfig('botId');
let CHAT_CHANNEL_USER_ID = readBotConfig('broadcasterId');
const EVENTSUB_WEBSOCKET_URL = 'wss://eventsub.wss.twitch.tv/ws';

var websocketSessionID;

let currentWebSocket = null; 

function getOAuthToken() {
    return readTokenFromFile('access_token');
}

export function startWS() {
    if (currentWebSocket) {
        currentWebSocket.close();
    }
    currentWebSocket = new WebSocket(EVENTSUB_WEBSOCKET_URL);
    currentWebSocket.on('error', console.error);
    currentWebSocket.on('open', () => {
        console.log('Conexão websocket estabelecida com: ' + EVENTSUB_WEBSOCKET_URL);
    });
    currentWebSocket.on('message', (data) => {
        try {
            const message = JSON.parse(data.toString());
            handleWebSocketMessage(message);
            handleWsRaid(message)
        } catch (error) {
            console.error("Erro ao analisar mensagem JSON do WebSocket:", error);
        }
    });
    currentWebSocket.on('close', (code, reason) => {
        console.warn(`⚠️ Conexão WebSocket fechada (Código: ${code}). Tentando reconectar em 5 segundos...`);

        setTimeout(() => {
            startWS();
        }, 5000);
    });

    return currentWebSocket;
}
export function reloadWS() {
console.log("Forçando reconexão manual do WebSocket");
    
    if (currentWebSocket) {
        currentWebSocket.removeAllListeners('close');
        currentWebSocket.close();
        currentWebSocket = null;
    }

    return startWS();
}
export function stopWS(){
    console.log('Finalizando conexão com o WebSocket');

    if(currentWebSocket){
        currentWebSocket.removeAllListeners('close')
        currentWebSocket.close()
        currentWebSocket = null
    }
}
function handleWebSocketMessage(data) {
    switch (data.metadata.message_type) {
        case 'session_welcome':
            websocketSessionID = data.payload.session.id;
            registerListenersChat().catch((error) => {
                console.error('Falha ao registrar os eventos da Twitch:', error.message);
            });
            break;
            
        case 'notification':
            switch (data.metadata.subscription_type) {
                case 'channel.chat.message':
                    console.log(`<${data.payload.event.chatter_user_login}>[${data.payload.event.chatter_user_id}]: ${data.payload.event.message.text}`);
                    //Vai sair daqui
                    if (data.payload.event.chatter_user_id == '616740684') {
                        Whisper('1532117587', 'Testando whisper');
                    }
                    //Vai ser refatorado
                    const usuarioAtual = data.payload.event.chatter_user_login.toLowerCase();
                    if (shoutoutList.includes(usuarioAtual)) {
                        
                        const index = shoutoutList.indexOf(usuarioAtual);
                        if (index > -1) {
                            shoutoutList.splice(index, 1); 
                        }
                        
                        console.log(`🎉 Streamer parceiro chegou no chat: [${usuarioAtual}]<${data.payload.event.chatter_user_id}>. `);
                        sh(data.payload.event.chatter_user_id, usuarioAtual);
                    }
                    if (data.payload.event.chatter_user_login == 'erick_barb' || data.payload.event.chatter_user_login == 'jessynhaa_') {
                        command(data.payload.event.message.text)
                    }
                    break;
            }
            break;
    }
}
function handleWsRaid(data){
switch (data.metadata.message_type) {
        case 'session_welcome':
            websocketSessionID = data.payload.session.id;
            registerListenesRaid().catch((error) => {
                console.error('Falha ao registrar os eventos da Twitch:', error.message);
            });
            break;
        case 'notification':
            switch (data.metadata.subscription_type) {
                case 'channel.raid':
                    console.log(`🚀 Raid recebida de: ${data.payload.event.from_broadcaster_user_login} (${data.payload.event.from_broadcaster_user_id})`);
                    sh(data.payload.event.from_broadcaster_user_id, data.payload.event.from_broadcaster_user_login);
                    break;
            }
            break;
    }
}
async function registerListenesRaid() {
    try {
        const response = await fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer ' + getOAuthToken(),
                'Client-Id': CLIENT_ID,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                type: 'channel.raid',
                version: '1',
                condition: {
                    to_broadcaster_user_id: CHAT_CHANNEL_USER_ID,
                },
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
            console.error('Erro 401 ao registrar os eventos:', data || response.statusText);
            await refreshToken();
            return;
        }

        if (response.status !== 202) {
            console.error('Falha na conexão ' + response.status);
            console.error(data || { message: response.statusText });
            return;
        }

        console.log(`Conectado a channel.raid [${data?.data?.[0]?.id || 'sem id'}]`);
    }catch(error){
        console.log('Erro ao se conectar ao channel.raid')
    }
}
async function registerListenersChat() {
    try {
        const response = await fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer ' + getOAuthToken(),
                'Client-Id': CLIENT_ID,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                type: 'channel.chat.message',
                version: '1',
                condition: {
                    broadcaster_user_id: CHAT_CHANNEL_USER_ID,
                    user_id: BOT_USER_ID
                },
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
            console.error('Erro 401 ao registrar os eventos.');
            await refreshToken();
            return;
        }

        if (response.status !== 202) {
            console.error('Falha na conexão ' + response.status);
            console.error(data || { message: response.statusText });
            return;
        }

        console.log(`Conectado a channel.chat.message [${data?.data?.[0]?.id || 'sem id'}]`);
    } catch (error) {
        console.error('Não foi possível registrar os eventos da Twitch:', error.message);
    }
}