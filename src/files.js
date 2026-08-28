import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

export const DATA_DIR = path.join(__dirname, '../data');
export const SHOUTOUT_FILE = path.join(DATA_DIR, 'shoutouts.json');
const configFilePath = path.join(__dirname, '../bot.config');

fs.mkdirSync(DATA_DIR, { recursive: true });

export function saveTokenToFile(token) {
  const filePath = path.join(DATA_DIR, 'token.json');
  fs.writeFileSync(filePath, JSON.stringify(token, null, 2));
  //console.log(`Token salvo em ${filePath}`);
}

export function saveCodeTwitch(code) {
  const filePath = path.join(DATA_DIR, 'code.json');
  fs.writeFileSync(filePath, JSON.stringify({ code }, null, 2));
  //console.log(`Código: ${code} salvo em ${filePath}`);
}

export function readCodeFromFile() {
  const filePath = path.join(DATA_DIR, 'code.json');
  if (fs.existsSync(filePath)) {
    const codeData = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(codeData).code;
  }
  return null;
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
export function readBotConfig(type) {
  if (!fs.existsSync(configFilePath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(configFilePath, 'utf-8');
    const lines = content.split('\n');

    for (let line of lines) {
      if (type === 'botId' && line.startsWith('BOT_ID=')) {
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if (type === 'broadcasterId' && line.startsWith('BROADCASTER_ID=')) {
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if (type === 'botName' && line.startsWith('BOT_NAME=')) {
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if(type === 'timeStamp' && line.startsWith('TIMESTAMP_EXPIRE=')){
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
      if(type === 'discWebHook' && line.startsWith('URL_WEBHOOK_DISCORD=')){
        return line.split('=')[1].replace(/['"]/g, '').trim();
      }
    }
  } catch (erro) {
    console.error("Erro ao ler bot.config:", erro.message);
  }
  return null;
}

export function saveTimeStamp(timeValue) {
  try {
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const receivedTime = Number(timeValue);
    const expirationTimestamp = currentTimestamp + receivedTime;

    console.log(`Timestamp atual: ${currentTimestamp}`);
    console.log(`Valor recebido na função: ${timeValue}`);
    console.log(`Timestamp de expiração: ${expirationTimestamp}`);

    if (!fs.existsSync(configFilePath)) {
      return;
    }

    const content = fs.readFileSync(configFilePath, 'utf-8');
    const lines = content.split('\n');
    let updated = false;
    const newLines = lines.map(line => {
      if (line.startsWith('TIMESTAMP_EXPIRE=')) {
        updated = true;
        return `TIMESTAMP_EXPIRE='${expirationTimestamp}'`;
      }
      return line;
    });
    if (!updated) {
      newLines.push(`TIMESTAMP_EXPIRE='${expirationTimestamp}'`);
    }
    fs.writeFileSync(configFilePath, newLines.join('\n'), 'utf-8');
    console.log("Timestamp atualizado com sucesso no bot.config!");
  } catch (erro) {
    console.error("Erro ao salvar o timestamp:", erro.message);
  }
}