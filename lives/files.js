import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectDirectory = path.join(__dirname, '..');
const userDataDirectory = process.env.CHICKBOT_USER_DATA_DIR;
const configDirectory = userDataDirectory || projectDirectory;
dotenv.config({ path: path.join(configDirectory, '.env') });

export const DATA_DIR = userDataDirectory
  ? path.join(userDataDirectory, 'data')
  : path.join(projectDirectory, 'data');
export const SHOUTOUT_FILE = path.join(DATA_DIR, 'shoutouts.json');
export const MESSAGES_FILE = process.env.CHICKBOT_MESSAGES_FILE || path.join(DATA_DIR, 'messages.json');
const configFilePath = path.join(configDirectory, 'bot.config');

fs.mkdirSync(DATA_DIR, { recursive: true });


export function saveTokenToFileKick(token) {
  const filePath = path.join(DATA_DIR, 'tokenkick.json');
  fs.writeFileSync(filePath, JSON.stringify(token, null, 2));
}
export function readTokenFromFileKick(type) {
  const filePath = path.join(DATA_DIR, 'tokenkick.json');
  if (fs.existsSync(filePath)) {
    const tokenData = fs.readFileSync(filePath, 'utf-8');
    if (type === 'access_token') {
      return JSON.parse(tokenData).access_token;
    } 
    else if (type === 'refresh_token') {
      return JSON.parse(tokenData).refresh_token;
    } 
    else if (type === 'expires_in') {
      return JSON.parse(tokenData).expires_in;
    } 
    else if (type=== 'expire_in_refresh'){
      return JSON.parse(tokenData).refresh_expires_in
    }
    else {
      return JSON.parse(tokenData);
    }
  }
  return null;
}

export function saveTokenToFile(token) {
  const filePath = path.join(DATA_DIR, 'token.json');
  fs.writeFileSync(filePath, JSON.stringify(token, null, 2));
}
export function readTokenFromFile(type) {
  const filePath = path.join(DATA_DIR, 'token.json');
  if (fs.existsSync(filePath)) {
    const tokenData = fs.readFileSync(filePath, 'utf-8');
    if (type === 'access_token') {
      return JSON.parse(tokenData).access_token;
    } 
    else if (type === 'refresh_token') {
      return JSON.parse(tokenData).refresh_token;
    } 
    else if (type === 'expires_in') {
      return JSON.parse(tokenData).expires_in;
    } 
    else {
      return JSON.parse(tokenData);
    }
  }
  return null;
}
export function saveBotName(botName) {
  try {
    let content = '';
    if (fs.existsSync(configFilePath)) {
      content = fs.readFileSync(configFilePath, 'utf-8');
    }
    const lines = content.split('\n');
    let updated = false;
    const newLines = lines.map(line => {
      if (line.startsWith('BOT_NAME=')) {
        updated = true;
        return `BOT_NAME='${botName}'`;
      }
      return line;
    });
    if (!updated) {
      newLines.push(`BOT_NAME='${botName}'`);
    }
    fs.writeFileSync(configFilePath, newLines.join('\n'), 'utf-8');
  } catch (erro) {
    console.error("Erro ao salvar o nome do bot:", erro.message);
  }
}
export function readBotConfig(type) {
  if (!fs.existsSync(configFilePath)) {
    return null;
  }
  try {
    const content = fs.readFileSync(configFilePath, 'utf-8');
    const lines = content.split('\n');

    for (let line of lines) {
      if (type === 'broadcasterName' && line.startsWith('BROADCASTER_NAME=')) {
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if (type === 'botName' && line.startsWith('BOT_NAME=')) {
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if(type === 'timeStamp' && line.startsWith('TIMESTAMP_EXPIRE=')){
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
       if(type === 'timeStampKick' && line.startsWith('TIMESTAMP_EXPIRE_KICK=')){
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if(type === 'broadcasterNameKick' && line.startsWith('BROADCASTER_NAME_KICK=')){
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if(type === 'discWebHook' && line.startsWith('URL_WEBHOOK_DISCORD=')){
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if(type === 'webhookUrlClip' && line.startsWith('URL_WEBHOOK_DISCORD_CLIP')){
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
    }
  } catch (erro) {
    console.error("Erro ao ler bot.config:", erro.message);
  }
  return null;
}
export function saveTimeStamp(timeValue, live) {
  try {
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const receivedTime = Number(timeValue);
    const expirationTimestamp = currentTimestamp + receivedTime;

    if (!fs.existsSync(configFilePath)) {
      return;
    }

    const content = fs.readFileSync(configFilePath, 'utf-8');
    const lines = content.split('\n');
    let updated = false;
    let targetKey = '';

    if (live === 'twitch') {
      targetKey = 'TIMESTAMP_EXPIRE';
    } else if (live === 'kick') {
      targetKey = 'TIMESTAMP_EXPIRE_KICK';
    } else {
      return;
    }

    const newLines = lines.map(line => {
      if (line.startsWith(`${targetKey}=`)) {
        updated = true;
        return `${targetKey}='${expirationTimestamp}'`;
      }
      return line;
    });

    if (!updated) {
      newLines.push(`${targetKey}='${expirationTimestamp}'`);
    }

    fs.writeFileSync(configFilePath, newLines.join('\n'), 'utf-8');
  } catch (erro) {
    console.error("Erro ao salvar o timestamp:", erro.message);
  }
}
