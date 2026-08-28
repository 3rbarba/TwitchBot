import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(projectDir, 'bot.config');
const envPath = path.join(projectDir, '.env');

if (!fs.existsSync(configPath)) {
  const config = [
    "BOT_NAME=''",
    "BOT_ID=''",
    "BROADCASTER_ID=''",
    "TIMESTAMP_EXPIRE='0'",
    "URL_WEBHOOK_DISCORD=''",
    ''
  ].join('\n');

  fs.writeFileSync(configPath, config, 'utf8');
  console.log('Arquivo bot.config criado. Preencha os IDs do bot e do canal antes de iniciar.');
} else {
  //console.log('Arquivo bot.config já existe.');
}

if (!fs.existsSync(envPath)) {
  const env = [
    'CLIENT_ID=',
    'CLIENT_SECRET=',
    ''
  ].join('\n');

  fs.writeFileSync(envPath, env, 'utf8');
  console.log('Arquivo .env criado. Preencha CLIENT_ID e CLIENT_SECRET antes de iniciar.');
} else {
  //console.log('Arquivo .env já existe.');
}