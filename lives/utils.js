import { refreshToken } from './twitch/auth.js';
import {readTokenFromFile, readBotConfig, readTokenFromFileKick, saveBotName} from './files.js';
import { RefreshTokenKick } from './kick/auth.js';

const url = 'https://api.twitch.tv/helix/users';

export async function getStreamerByNameKick(streamerName){
  const token = readTokenFromFileKick('access_token');   
  const clientId = process.env.CLIENT_ID_KICK;
  const url = 'https://api.kick.com/public/v1/channels'
  const params = new URLSearchParams({ slug: streamerName });
  let response = await fetch(`${url}?${params.toString()}`, {
      method: 'GET',
      headers: {
      'Authorization': 'Bearer ' + token,
      'Client-Id': clientId
      }
  });
    if (response.status === 401) {
      console.warn("Token expirado ao buscar streamer. Tentando renovar");
      await RefreshTokenKick()
      return;
    }
    if (response.status === 404) {
      return;
    }
    if (response.status === 400) {
      return;
    }
    if (!response.ok) {
      const details = await response.text();
      sendLog(formatLog(details, 'error'), 'error');
    }
    const data = await response.json();
    return data.data?.[0] || null;
}

export async function getStreamerByName(streamer) {
  let clientId = process.env.CLIENT_ID;
  const login = typeof streamer === 'string' ? streamer.trim().toLowerCase() : '';
  if (!login || !/^[a-z0-9_]+$/.test(login)) {
    return null;
  }

  const params = new URLSearchParams({ login });
  let token = readTokenFromFile('access_token');
  
  let response = await fetch(`${url}?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Client-Id': clientId
    }
  });

  if (response.status === 401) {
    console.warn("Token expirado ao buscar streamer. Tentando renovar");
    await refreshToken()
    return;
  }

  if (response.status === 404) {
    return;
  }
  if (response.status === 400) {
    return;
  }
  if (!response.ok) {
    const details = await response.text();
    sendLog(formatLog(details, 'error'), 'error');
  }
  const data = await response.json();
  return data.data?.[0] || null;
}

export async function saveNameLogin() {
  const token = readTokenFromFile('access_token');
  if (!token) {
    sendLog(formatLog('Access token não encontrado.', 'error'), 'error');
    return null;
  }

  const url = 'https://id.twitch.tv/oauth2/userinfo';
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (response.status === 401) {
    console.warn("Token expirado ao buscar bot. Tentando renovar");
    const renewed = await refreshToken();
    if (renewed) {
      return await saveNameLogin();
    }
    return null;
  }

  if (!response.ok) {
    const details = await response.text();
    sendLog(formatLog(`Erro no /userinfo (${response.status}): ${details}`, 'error'), 'error');
    return null;
  }

  const data = await response.json();
  const botName = data.preferred_username;

  if (!botName) {
    sendLog(formatLog('preferred_username não retornado pelo /userinfo.', 'error'), 'error');
    return null;
  }

  saveBotName(botName);
  return botName;
}

export async function getBroadcasterId() {
  let streamername = readBotConfig('broadcasterName');
  let streamer = await getStreamerByName(streamername);
  if(streamername === ''){
    sendLog(formatLog('Preencha o nome do streamer', 'error'), 'error')
  }
  if (streamer === 400){
    return
  }
  if (!streamer) {
    console.warn(`Streamer '${streamername}' não foi encontrado.`);
  }else{
  return streamer.id;
  }
}

export async function getBotId(){
  let botname = readBotConfig('botName')
  let botdata = await getStreamerByName(botname)
  if (botname === ''){
      sendLog(formatLog('Preencha o nome do bot', 'error'), 'error')
      return
  }
  if (botdata === 400){
    return
  }
  if(!botdata){
    console.warn(`bot '${botname}' não foi encontrado.`);
  }else{
  return botdata.id;
  }
}

export function getTwitchEmoteUrl(emote, format = 'default', scale = '3.0', theme = 'dark') {
  if (!emote) {
    return '';
  }
  const emoteId = typeof emote === 'object' ? (emote.id || emote.emote_id) : null;

  if (!emoteId || typeof emoteId !== 'string') {
    return '';
  }
  const formats = Array.isArray(emote.format) ? emote.format : ['static'];

  let chosenFormat = format;
  if (format === 'default') {
    chosenFormat = formats.includes('animated') ? 'animated' : 'static';
  }
  return `https://static-cdn.jtvnw.net/emoticons/v2/${emoteId}/${chosenFormat}/${theme}/${scale}`;
}

export function sendChatMessage(username, message, source = 'twitch', color = null) {
  if (process.send) {
    process.send({
      //badges: badge,
      type: 'chat:message',
      username: username,
      message: message,
      source: source,
      color: color || '#000000'
    })
  }
}

/**
 * Envia um log para o dashboard
 */
export function sendLog(message, level = 'info') {
  if (process.send) {
    process.send({
      type: 'log',
      data: message,
      level: level
    })
  }
}

/**
 * Formata mensagem com timestamp
 */
export function formatLog(message, type = 'info') {
  const timestamp = new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
  const typeSymbol = {
    'info': 'ℹ️',
    'error': '❌',
    'warning': '⚠️',
    'success': '✅',
    'WebSocketInfo' : '⚙️',
    'WebSocketError': '❌'
  }[type] || 'ℹ️'
  
  return `[${timestamp}] ${typeSymbol} ${message}`
}

/**
 * Limpa caracteres especiais de um username
 */
export function sanitizeUsername(username) {
  return username.replace(/[^a-zA-Z0-9_]/g, '')
}

/**
 * Limpa uma mensagem para exibição segura
 */
export function sanitizeMessage(message) {
  return message
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

export function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}