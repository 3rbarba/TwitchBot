import { readTokenFromFile } from "./files.js";
import { refreshToken } from "./auth.js";
import { startWS } from "./websocket.js";
import { ArrayStreamers } from "./shoutout.js";
import { initRoute, PORT } from "./routes.js";
import { tasks } from "./tasks.js";

let authToken = readTokenFromFile('access_token');

(async () => {
    try {
        await getAuth();
    } catch (error) {
        console.error('Falha ao iniciar o bot:', error);
        await initRoute();
    }
})();
export async function getAuth() {
    if (!authToken) {
        console.warn(`Nenhum token de autenticação encontrado. A autenticação da Twitch será necessária configure o bot em: http://localhost:${PORT}/bot-twitch`);
        await initRoute();  
        return;
    }
    let response = await fetch('https://id.twitch.tv/oauth2/validate', {
        method: 'GET',
        headers: {
            'Authorization': 'OAuth ' + authToken
        }
    });
    if (response.status === 200) {
        console.log('Token validado com sucesso.');
        startWS();
        await ArrayStreamers();
        await initRoute();
        tasks()
    }
    else if (response.status === 400) {
        let data = await response.json();
        console.error('Token inválido. /oauth2/validate retornou status ' + response.status);
        console.error(data);
        await initRoute();
    }
    else if (response.status === 401) {
        console.error('Erro 401 ao validar o token.');
        const renewedToken = await refreshToken();
        if (!renewedToken) {
            await initRoute();
        }
    }
    else {
        console.error('Falha ao validar o token. Status: ' + response.status);
        await initRoute();
    }
}
