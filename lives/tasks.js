import { refreshToken } from "./twitch/auth.js";
import { ArrayStreamers, queueShoutouts } from "./twitch/shoutout.js";
import { MESSAGES_FILE, readBotConfig, readTokenFromFile } from "./files.js";
import { RefreshTokenKick } from "./kick/auth.js";
import { isTwitchModuleEnabled } from "./twitch/module-settings.js";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createDiscordMessageStore, renderDiscordMessage } = require("../screen/core/discord-message-store.cjs");
const discordMessageStore = createDiscordMessageStore(MESSAGES_FILE);

export async function tasks({ twitchEnabled = true, kickEnabled = true } = {}) {
    async function taskToken() {
        if (twitchEnabled) {
            try {
                await checkRefreshToken();
            } catch (error) {
                console.error("Erro ao verificar o token da Twitch:", error);
            }
        }
        if (kickEnabled) {
            try {
                await checkRefreshTokenKick();
            } catch (error) {
                console.error("Erro ao verificar o token da Kick:", error);
            }
        }
        if (twitchEnabled || kickEnabled) {
            setTimeout(taskToken, 300000);
        }
    }
    async function taskLiveOn() {
        try{
            await sendDiscordWebHook()
        }catch(error){
            console.error("Erro na task de enviar mensagem no Discord:", error.message);
        }finally{
            setTimeout(taskLiveOn, 60000);
        }
    }
    async function shoutoutQueue() {
        try{
            await queueShoutouts('get', ' ')
        }catch(error){
            console.error("Erro ao iniciar a task da fila de shoutouts")
        }finally{
            setTimeout(shoutoutQueue, 120000);
        }
    }
    if (twitchEnabled) {
        if (isTwitchModuleEnabled('shoutoutQueue')) {
            shoutoutQueue();
        }
        if (isTwitchModuleEnabled('liveDiscordAnnouncement')) {
            taskLiveOn();
        }
    }
    taskToken();
}
async function checkRefreshTokenKick() {
    try {
        const timeStampNow = Math.floor(Date.now() / 1000);
        const timeStampExpireStr = readBotConfig('timeStampKick');
        if (!timeStampExpireStr) {
            console.log("Nenhum timestamp de expiração encontrado. Renovando token...");
            await RefreshTokenKick();
            return;
        }
        const timeStampInt = parseInt(timeStampExpireStr, 10);
        const timeStampExpire = timeStampInt - 100
        
        if (timeStampNow >= timeStampExpire) {
            console.log("Token expirado ou próximo de expirar. Executando renovação...");
            await RefreshTokenKick();
        }
    } catch (erro) {
        console.error("Erro ao verificar renovação do token:", erro.message);
    }
}
async function checkRefreshToken() {
    try {
        const timeStampNow = Math.floor(Date.now() / 1000);
        const timeStampExpireStr = readBotConfig('timeStamp');
        if (!timeStampExpireStr) {
            console.log("Nenhum timestamp de expiração encontrado. Renovando token...");
            await refreshToken();
            return;
        }
        const timeStampInt = parseInt(timeStampExpireStr, 10);
        const timeStampExpire = timeStampInt - 1000
        
        if (timeStampNow >= timeStampExpire) {
            console.log("Token expirado ou próximo de expirar.");
            await refreshToken();
        }
    } catch (erro) {
        console.error("Erro ao verificar renovação do token:", erro.message);
    }
}
const clientId = process.env.CLIENT_ID;
let live = false;
async function sendDiscordWebHook() {
    let msg;
    let streamername = readBotConfig('broadcasterName');
    let kickName = readBotConfig('broadcasterNameKick');
    let link = readBotConfig('discWebHook');
    const messages = discordMessageStore.read();
    const twitchUrl = streamername ? `https://www.twitch.tv/${encodeURIComponent(streamername)}` : 'https://www.twitch.tv';
    const kickUrl = kickName ? `https://kick.com/${encodeURIComponent(kickName)}` : 'https://kick.com';

    let response = await fetch(`https://api.twitch.tv/helix/streams?user_login=${streamername}`, {
        method: 'GET',
        headers: {
            'Authorization': 'Bearer ' + readTokenFromFile('access_token'),
            'Client-Id': clientId,
        }
    });

    const responseData = await response.text();
    let res = {};
    try {
        res = responseData ? JSON.parse(responseData) : {};
    } catch (error) {
        console.error('Resposta inválida da Twitch ao consultar a live:', error.message);
        return;
    }
    if (!response.ok && response.status != 401) {
        console.error('Falha ao consultar a live:', response.status, res);
        return;
    }
    const streams = Array.isArray(res.data) ? res.data : [];
    let triggerWebhook = false;
    if (streams.length > 0) {
        const streamInfo = streams[0];
        const imgLive = streamInfo.thumbnail_url
            ? streamInfo.thumbnail_url.replace('{width}', '1280').replace('{height}', '720')
            : '';
        if (!live) { 
            live = true; 
            triggerWebhook = true;
            msg = {
                "content": renderDiscordMessage(messages.liveStart.content, streamername),
                "embeds": [
                    {
                        ...(messages.liveStart.title ? { "title": renderDiscordMessage(messages.liveStart.title, streamername) } : {}),
                        ...(messages.liveStart.description ? { "description": renderDiscordMessage(messages.liveStart.description, streamername) } : {}),
                        "color": 5814783,
                        "fields": [
                        {
                                "name": "TWITCH",
                                "value": `[CLIQUE AQUI PARA ACESSAR A TWITCH](${twitchUrl})`,
                                "inline": true
                            },
                            {
                            "name": "KICK",
                            "value": `[CLIQUE AQUI PARA ACESSAR A KICK](${kickUrl})`,
                            "inline": false
                            }
                        ],
                        "image": {
                            "url": imgLive
                        },
                        "timestamp": new Date().toISOString(),
                        ...(messages.liveStart.footer ? { "footer": {
                            "text": renderDiscordMessage(messages.liveStart.footer, streamername),
                            "icon_url": "https://static-cdn.jtvnw.net/jtv_user_pictures/0871471d-c9b9-4e8b-9756-e97cf73f909b-profile_image-70x70.png"
                        } } : {})
                    }
                ]
            };
        }
    } else {
        if (live) {
            ArrayStreamers();
            live = false;
            triggerWebhook = true;
            msg = {
                "content": renderDiscordMessage(messages.liveEnd.content, streamername),
                "embeds": [
                    {
                        ...(messages.liveEnd.title ? { "title": renderDiscordMessage(messages.liveEnd.title, streamername) } : {}),
                        ...(messages.liveEnd.description ? { "description": renderDiscordMessage(messages.liveEnd.description, streamername) } : {}),
                        "color": 15548997,
                        "fields": [
                            {
                                "name": "TWITCH",
                                "value": `[CLIQUE AQUI PARA ACESSAR A TWITCH](${twitchUrl})`,
                                "inline": true
                            },
                            {
                            "name": "KICK",
                            "value": `[CLIQUE AQUI PARA ACESSAR A KICK](${kickUrl})`,
                            "inline": false
                            }
                        ],
                        "timestamp": new Date().toISOString(),
                        ...(messages.liveEnd.footer ? { "footer": {
                            "text": renderDiscordMessage(messages.liveEnd.footer, streamername),
                            "icon_url": "https://static-cdn.jtvnw.net/jtv_user_pictures/0871471d-c9b9-4e8b-9756-e97cf73f909b-profile_image-70x70.png"
                        } } : {})
                    }
                ]
            };
        }
    }
    if (triggerWebhook && msg) {
        await fetch(link, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(msg) 
        });
    }
}
