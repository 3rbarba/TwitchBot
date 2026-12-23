import { readTokenFromFile, readBotConfig, readTokenFromFileKick } from './files.js';
import { queueShoutouts, shoutoutList } from './twitch/shoutout.js';
import { getBroadcasterId, formatLog, sendLog, getBotId, getStreamerByNameKick, delay } from './utils.js';
import { isTwitchModuleEnabled } from './twitch/module-settings.js';

let clientId = process.env.CLIENT_ID;

async function getResponseError(response) {
    const text = await response.text();
    if (!text) {
        return { status: response.status, message: response.statusText };
    }

    try {
        return JSON.parse(text);
    } catch {
        if (response.status !== 400 ){
        return { status: response.status, message: text };
        }
    }
}
export async function sendChatMessage(chatMessage) {
    let response = await fetch('https://api.twitch.tv/helix/chat/messages', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + await readTokenFromFile('access_token'),
            'Client-Id': clientId,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            broadcaster_id: await getBroadcasterId(),
            sender_id: await getBotId(),
            message: chatMessage
        })
    });
    if (!response.ok) {
        if(response.status === 400){
            console.log(await getBotId())
        }
        let data = await getResponseError(response);
        sendLog(formatLog(`Failed to send chat message \n${data}`, 'error'), 'info');
        console.error(data);
    } else {
        sendLog(formatLog(`Sent chat message: ${chatMessage}`, 'info'), 'info');
    }
}

export async function sh(userid, username) {
    let response = await fetch('https://api.twitch.tv/helix/chat/shoutouts', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + readTokenFromFile('access_token'),
            'Client-Id': clientId,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
            from_broadcaster_id: await getBroadcasterId(),
            to_broadcaster_id: userid,
            moderator_id: await getBotId()
        })
    });
    if (response.status === 429) {
        console.log("Erro ao dá shoutout. Adicionando de volta à fila de shoutouts");
        console.log(response)
        let data = await getResponseError(response);
        if(data.message === 'Too many announcements for this channel.' && isTwitchModuleEnabled('shoutoutQueue')){
            queueShoutouts('insert', userid)
            sendLog(formatLog(`Shoutout de ${username} adicionado de volta à fila de shoutouts devido a limite de shoutouts atingido.`, 'info'),'info')
        }
        return;
    }
    if(response.status === 400){
        sendLog(formatLog(`Erro ao dá shoutout de ${username}. ${response.message}`, 'error'),'error')
    }
    if (!response.ok) {
        sendLog(formatLog(`Falha ao enviar shoutout para ${username}: ${response.message}`, 'error'), 'error');
        console.log(response)
    } else {
        if (isTwitchModuleEnabled('announceShoutout')) {
            AnnounceChat(`Confira o de ${username} <3 Acesse: https://twitch.tv/${username}`)
        }
        sendLog(formatLog(`${username} recebeu um shoutout. ainda restam na lista: ${shoutoutList}`, 'info'))
    }
}
export async function AnnounceChat(message) {
    let response = await fetch('https://api.twitch.tv/helix/chat/announcements', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + readTokenFromFile('access_token'),
            'Client-Id': clientId,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            broadcaster_id: await getBroadcasterId(),
            moderator_id: await getBotId(),
            message: message
        })
    });
    
    if (!response.ok) {
        let data = await getResponseError(response);
        sendLog(formatLog(`Falha ao enviar anuncio: ${data}`, 'error'), 'error');
    }
}
export async function Whisper(UserId, Mensagem) {
    let response = await fetch('https://api.twitch.tv/helix/whispers', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + readTokenFromFile('access_token'),
            'Client-Id': clientId,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            from_user_id: await getBotId(),
            to_user_id: UserId,
            message: Mensagem
        })
    });
    
    if (!response.ok) {
        let data = await getResponseError(response);
        sendLog(formatLog(`Falha ao enviar whisper para ${UserId}: ${data}`, 'error'), 'error');
    }
}
export async function createClip(title = ' ') {
    if (!isTwitchModuleEnabled('clipCreation')) {
        sendLog(formatLog('Criação de clips desativada nos módulos da Twitch.', 'info'), 'info');
        return;
    }

    const announceClipInDiscord = isTwitchModuleEnabled('clipDiscordAnnouncement');
    const link = announceClipInDiscord ? readBotConfig('webhookUrlClip') : null;
     if (announceClipInDiscord && !link) {
        sendLog(formatLog('URL do webhook (webhookUrlClip) não foi encontrada na configuração.', 'error'), 'error');
    } 
    let response = await fetch(`https://api.twitch.tv/helix/clips`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + await readTokenFromFile('access_token'),
            'Client-Id': clientId
        },
        body: JSON.stringify({
            broadcaster_id: await getBroadcasterId(),
            title: title,
            duration: 40
        })
    });
    if (!response.ok) {
        if(response.status === 400){
            if (response.message === 'The title did not pass AutoMod checks.'){
                sendChatMessage('Titulo barrado pelo automod, tente novamente com outro titulo.')
            }
        }
        let errorData = await getResponseError(response);
        sendLog(formatLog(`Create clipe => Falha ao criar clip: ${errorData.message}`, 'error'), 'error');
        return;
    } 
    const clipData = await response.json();
    const clipInfo = clipData.data?.[0];
    if (!clipInfo) {
        sendLog(formatLog('Twitch não retornou dados do clipe criado.', 'error'), 'error');
        return;
    }

    let streamername = readBotConfig('broadcasterName');
    const urlAcesso = `https://www.twitch.tv/${streamername}/clip/${clipInfo.id}`;
    await sendChatMessage ('/me Criando clipe.')
    delay(40000)
    if (announceClipInDiscord && link) {
        try {
            const webhookResponse = await fetch(link, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    content: `${title === " " ? "Confira esse clipe" : title}: ${urlAcesso}`
                })
            });
            if (!webhookResponse.ok) {
                throw new Error(`Discord respondeu com HTTP ${webhookResponse.status}.`);
            }
        } catch (err) {
            sendLog(formatLog(`Erro ao enviar o clipe para o webhook: ${err.message}`, 'error'), 'error');
        }
    }
        await sendChatMessage(`Clip criado com sucesso! Acesse: ${urlAcesso}`);
        sendLog(formatLog(`Criando clip: ${title} | URL de edição: ${clipInfo.edit_url} | URL de acesso: ${urlAcesso}`, 'success'), 'info');
    }


export async function sendChatMessageKick(message){
    const streamerdataKick = await getStreamerByNameKick(readBotConfig('broadcasterNameKick'));
    const broadcasterKick = streamerdataKick.broadcaster_user_id;
    const tokenKick = readTokenFromFileKick('access_token');   
    const clientIdKick = process.env.CLIENT_ID_KICK;
    const url = "https://api.kick.com/public/v1/chat"

    const params = URLSearchParams({ 
        broadcaster_user_id: broadcasterKick,
        content: message,
        type: 'user'
    });
        let response = await fetch(`${url}?${params.toString()}`, {
        method: 'GET',
        headers: {
        'Authorization': 'Bearer ' + tokenKick,
        'Client-Id': clientIdKick
        }
    });
    if (!response.ok) {
        let data = await getResponseError(response);
        sendLog(formatLog(`Failed to send chat message \n${data}`, 'error'), 'info');
        console.error(data);
    } else {
        sendLog(formatLog(`Sent chat message: ${chatMessage}`, 'info'), 'info');
    }
} 