import { refreshToken } from "./auth.js";
import { readBotConfig, readTokenFromFile } from "./files.js";
import { queueShoutouts } from "./shoutout.js";

export async function tasks() {
    async function taskToken() {
        try {
            await checkRefreshToken();
        } catch (error) {
            console.error("Erro na task de checar os tokens", error);
        } finally {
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
    shoutoutQueue();
    taskToken();
    taskLiveOn();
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
            console.log("Token expirado ou próximo de expirar. Executando renovação...");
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
    let streamername = 'jessynhaa_';
    let link = readBotConfig('discWebHook');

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
                "content": "# LIVE ON! 🔴 #\n  || @everyone ||",
                "embeds": [
                    {
                        "title": "** A LIVE DA JESSYNHA COMEÇOU **",
                        "description": "A LIVE MAIS LEGAL DA TWITCH COMEÇOU, CORRA PARA NÃO PERDER",
                        "color": 5814783,
                        "fields": [
                        {
                                "name": "TWITCH",
                                "value": "[CLIQUE AQUI PARA NÃO PERDER MAIS](https://www.twitch.tv/jessynhaa_)",
                                "inline": true
                            },
                            {
                            "name": "KICK",
                            "value": "[CLIQUE AQUI PARA ACESSAR A KICK](https://kick.com/)",
                            "inline": false
                            }
                        ],
                        "image": {
                            "url": imgLive
                        },
                        "timestamp": new Date().toISOString(),
                        "footer": {
                            "text": "APROVEITA E SEGUE",
                            "icon_url": "https://static-cdn.jtvnw.net/jtv_user_pictures/0871471d-c9b9-4e8b-9756-e97cf73f909b-profile_image-70x70.png"
                        }
                    }
                ]
            };
        }
    } else {
        if (live) {
            live = false;
            triggerWebhook = true;
            msg = {
                "content": "LIVE OFF! ⚪",
                "embeds": [
                    {
                        "title": "A LIVE TERMINOU",
                        "description": "VOCÊ NÃO CONSEGUIU ACOMPANHA A LIVE DA JESSYNHA HOJE",
                        "color": 15548997,
                        "fields": [
                            {
                                "name": "TWITCH",
                                "value": "[CLIQUE AQUI PARA NÃO PERDER MAIS](https://www.twitch.tv/jessynhaa_)",
                                "inline": true
                            },
                            {
                            "name": "KICK",
                            "value": "[CLIQUE AQUI PARA ACESSAR A KICK](https://kick.com/)",
                            "inline": false
                            }
                        ],
                        "timestamp": new Date().toISOString(),
                        "footer": {
                            "text": "AINDA DA TEMPO DE SEGUIR",
                            "icon_url": "https://static-cdn.jtvnw.net/jtv_user_pictures/0871471d-c9b9-4e8b-9756-e97cf73f909b-profile_image-70x70.png"
                        }
                    }
                ]
            };
        }
    }
    //console.log(res);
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
