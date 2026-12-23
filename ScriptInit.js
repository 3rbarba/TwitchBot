import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.dirname(fileURLToPath(import.meta.url));
const packageInfo = JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf8'));
const appName = packageInfo.productName || packageInfo.name;
const appDataParent = process.platform === 'win32'
  ? process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  : process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Application Support')
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
const userDataDirectory = process.env.CHICKBOT_USER_DATA_DIR || path.join(appDataParent, appName);
const configPath = path.join(userDataDirectory, 'bot.config');
const envPath = path.join(userDataDirectory, '.env');

fs.mkdirSync(userDataDirectory, { recursive: true });

if (!fs.existsSync(configPath)) {
  const config = [
    "#Coloque o nome da conta que você deseja usar como bot.",
    "#TWITCH",
    "BOT_NAME=''",
    "BROADCASTER_NAME=''",
    "TIMESTAMP_EXPIRE='0'",
    "#KICK",
    "BOT_NAME_KICK=''",
    "BROADCASTER_NAME_KICK=''",
    "TIMESTAMP_EXPIRE_KICK='0'",
    "#DISCORD",
    "URL_WEBHOOK_DISCORD=''",
    "URL_WEBHOOK_DISCORD_CLIP=''",
    ''
  ].join('\n');

  fs.writeFileSync(configPath, config, 'utf8');
  console.log('Arquivo bot.config criado. Preencha os IDs do bot e do canal antes de iniciar.');
}

if (!fs.existsSync(envPath)) {
  const env = [
    '##Coloque o client id e client secret da sua aplicação da twitch',
    '##Não precisa alterar o client id e client secret, eles são gerados automaticamente pelo bot',
    '##Para gerar o client id e client secret, acesse: https://dev.twitch.tv/console/apps',
    'CLIENT_ID=',
    'CLIENT_SECRET=',
    'CLIENT_ID_KICK=',
    'CLIENT_SECRET_KICK=',
    'URL_WEBHOOK_KICK_NGROK=',
    ''
  ].join('\n');

  fs.writeFileSync(envPath, env, 'utf8');
  console.log('Arquivo .env criado. Preencha CLIENT_ID e CLIENT_SECRET antes de iniciar.');
}