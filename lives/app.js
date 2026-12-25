import { readTokenFromFile, readTokenFromFileKick, SHOUTOUT_FILE } from "./files.js";
import { refreshToken } from "./twitch/auth.js";
import { startWS } from "./twitch/websocket.js";
import { ArrayStreamers } from "./twitch/shoutout.js";
import { initRoute, PORT } from "./twitch/routes.js";
import { tasks } from "./tasks.js";
import { initRoutes } from "./kick/routes.js";
import { forwardToApp, subscription } from "./kick/webhook.js";
import { setKickEnabled } from "./kick/auth.js";
import { configureTwitchModules } from "./twitch/module-settings.js";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {saveNameLogin} from "./utils.js";

const require = createRequire(import.meta.url);
const { createModuleStore } = require("../screen/core/module-store.cjs");
const { getUnreadyNetworks } = require("../screen/core/bot-readiness.cjs");
const USER_DATA_DIR = process.env.CHICKBOT_USER_DATA_DIR;
const MODULES_FILE = process.env.CHICKBOT_MODULES_FILE
  || (USER_DATA_DIR
    ? path.join(USER_DATA_DIR, "modules.json")
    : path.join(path.dirname(fileURLToPath(import.meta.url)), "../data/modules.json"));
const moduleStore = createModuleStore(MODULES_FILE);

process.on('message', async (message) => {
  if (message === 'START_BOT') {
    console.log('Sinal recebido: iniciando bot');
    await startBotSequence();
  }
});

if (!process.send) {
  startBotSequence();
}
async function startBotSequence() {    
  try {
    const { networks, twitchModules } = moduleStore.read();
    configureTwitchModules(twitchModules);
    setKickEnabled(networks.kick);
    console.log(`Arquivo ativo de shoutouts: ${SHOUTOUT_FILE}`);
    await saveNameLogin();
    await initRoute();
    ArrayStreamers();
    if (process.send) {
      process.send({ type: 'bot:ready' });
    }
    if (networks.kick) {
      await initRoutes();
      if (process.send) {
        process.send({ type: 'bot:kick-ready' });
      }
    }

    const authenticatedNetworks = await getAuth(networks);
    if (authenticatedNetworks.twitch || authenticatedNetworks.kick) {
      tasks({
        twitchEnabled: authenticatedNetworks.twitch,
        kickEnabled: authenticatedNetworks.kick
      });
    }
    const unreadyNetworks = getUnreadyNetworks(networks, authenticatedNetworks);
    if (unreadyNetworks.length > 0) {
      const networkNames = { twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube' };
      const message = `Não foi possível autenticar os módulos ativos: ${unreadyNetworks.map((network) => networkNames[network] || network).join(', ')}. Verifique as configurações e os tokens.`;
      console.error(message);
      if (process.send) {
        process.send({ type: 'bot:modules-error', message });
      }
    } else if (process.send) {
      process.send({ type: 'bot:online' });
    }
  } catch (error) {
    console.error('Falha crítica na sequência de inicialização do bot:', error);
    if (process.send) {
      process.send({ type: 'bot:error', message: error instanceof Error ? error.message : String(error) });
    }
  }
}
export async function getAuth(networks = moduleStore.read().networks) {
  const authenticatedNetworks = { twitch: false, kick: false };

  if (networks.kick) {
    const authTokenKC = readTokenFromFileKick('access_token');
    if (!authTokenKC) {
      console.warn('Nenhum token de autenticação encontrado para a Kick. Configure a conta antes de ativar a rede.');
    } else {
      try {
        const responseKC = await fetch('https://id.kick.com/oauth/token/introspect', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${authTokenKC}`
          }
        });

        if (responseKC.ok) {
          await subscription();
          await forwardToApp();
          authenticatedNetworks.kick = true;
        } else {
          console.error('Falha ao validar o token da Kick. Status: ' + responseKC.status);
        }
      } catch (error) {
        console.error('Falha ao iniciar a integração com a Kick:', error);
      }
    }
  }

  if (!networks.twitch) {
    console.log('Módulo Twitch desativado.');
    return authenticatedNetworks;
  }

  const authToken = readTokenFromFile('access_token');
  if (!authToken) {
    console.warn(`Nenhum token de autenticação encontrado para a Twitch. Configure em: http://localhost:${PORT}/bot-twitch`);
    return authenticatedNetworks;
  }

  try {
    const responseTW = await fetch('https://id.twitch.tv/oauth2/validate', {
        method: 'GET',
        headers: {
            'Authorization': 'OAuth ' + authToken
        }
    });

    if (responseTW.status === 200) {
        console.log('Token da Twitch validado com sucesso.');
        await saveNameLogin();
        await startWS();
        authenticatedNetworks.twitch = true;
    }
    else if (responseTW.status === 400) {
        const data = await responseTW.json();
        console.error('Token da Twitch inválido (/oauth2/validate status 400):', data);
    }
    else if (responseTW.status === 401) {
        console.error('Token da Twitch expirado (401). Tentando renovar...');
        const renewedToken = await refreshToken();
        if (!renewedToken) {
            console.warn('Não foi possível renovar o token da Twitch automaticamente. Configure em: http://localhost:${PORT}/bot-twitch');
        }
    }
    else {
        console.error('Falha ao validar o token da Twitch. Status: ' + responseTW.status);
    }
  } catch (error) {
    console.error('Falha ao iniciar a integração com a Twitch:', error);
  }

  return authenticatedNetworks;
}