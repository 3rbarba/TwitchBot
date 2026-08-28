import { readTokenFromFile, readBotConfig } from './files.js';
import { queueShoutouts, shoutoutList } from './shoutout.js';

let clientId = process.env.CLIENT_ID;
let broadcasterId = readBotConfig('broadcasterId');
let BotID = readBotConfig('botId');

async function getResponseError(response) {
    const text = await response.text();
    if (!text) {
        return { status: response.status, message: response.statusText };
    }

    try {
        return JSON.parse(text);
    } catch {
        return { status: response.status, message: text };
    }
}

export async function sendChatMessage(chatMessage) {
    let response = await fetch('https://api.twitch.tv/helix/chat/messages', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + readTokenFromFile('access_token'),
            'Client-Id': clientId,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            broadcaster_id: broadcasterId,
            sender_id: BotID,
            message: chatMessage
        })
    });

    if (!response.ok) {
        let data = await getResponseError(response);
        console.error("Failed to send chat message");
        console.error(data);
    } else {
        console.log("Sent chat message: " + chatMessage);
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
            from_broadcaster_id: broadcasterId,
            to_broadcaster_id: userid,
            moderator_id: BotID
        })
    });

    if (response.status === 429) {
        console.log("Erro ao dá shoutout. Adicionando de volta à fila de shoutouts");
        console.log(response)
        queueShoutouts('insert', userid);
        return;
    }
    if(response.status === 400){
        console.error('Não é possivel dá o shoutout')
    }
    if (!response.ok) {
        let data = await getResponseError(response);
        console.error("Faiou aqui");
        console.error(data);
    } else {
        AnnounceChat(username)
        console.log(`${username} recebeu um shoutout. ainda restam na lista: ${shoutoutList}`)
    }
}

export async function AnnounceChat(username) {
    let response = await fetch('https://api.twitch.tv/helix/chat/announcements', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + readTokenFromFile('access_token'),
            'Client-Id': clientId,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            broadcaster_id: broadcasterId,
            moderator_id: BotID,
            message: `Confira o canal de ${username} <3 Acesse: https://twitch.tv/${username}`
        })
    });
    
    if (!response.ok) {
        let data = await getResponseError(response);
        console.error("Failed to send announcement");
        console.error(data);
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
            from_user_id: BotID,
            to_user_id: UserId,
            message: Mensagem
        })
    });
    
    if (!response.ok) {
        let data = await getResponseError(response);
        console.error("Failed to send whisper");
        console.error(data);
    }
}