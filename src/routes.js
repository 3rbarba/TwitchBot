import express from 'express';
import session from 'express-session';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { saveCodeTwitch, SHOUTOUT_FILE } from './files.js';
import { OauthToken } from './auth.js';
import { addArrayStreamer, removeArrayStreamer } from './shoutout.js'; 

export const app = express();
export let PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');
export let PORT = 3000;
export let REDIRECT_URI = `http://localhost:${PORT}`;

let CLIENT = process.env.CLIENT_ID; 
let STATE = crypto.randomBytes(16).toString('hex');
const SCOPE = 'user:bot channel:bot user:read:chat user:write:chat moderator:manage:shoutouts moderator:manage:announcements';

app.use(express.json()); 
app.use(express.static(PUBLIC_DIR, { index: false }));
app.use(session({
  secret: 'batata-doce',
  resave: false,
  saveUninitialized: true
}));

const twitchLoginUrl = `https://id.twitch.tv/oauth2/authorize?response_type=code&client_id=${CLIENT}&redirect_uri=${REDIRECT_URI}&scope=${encodeURIComponent(SCOPE)}&state=${STATE}%3D%3D`;
app.get('/bot-twitch', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'login.html'));

});
app.get('/api/twitch-url', (req, res) => {
  res.json({ url: twitchLoginUrl });
});
app.get('/shoutout', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'shoutout.html'));
});
app.all('/api/shoutouts', (req, res) => {
  if (!fs.existsSync(SHOUTOUT_FILE)) {
    fs.writeFileSync(SHOUTOUT_FILE, JSON.stringify([]));
  }
  if (req.method === 'GET') {
    const dadosAtuais = JSON.parse(fs.readFileSync(SHOUTOUT_FILE, 'utf8'));
    return res.json(dadosAtuais);
  }
  if (req.method === 'POST') {
    const { user, action } = req.body;

    if (action === 'add') {
      addArrayStreamer(user);
    } else if (action === 'remove') {
      const dadosAtuais = JSON.parse(fs.readFileSync(SHOUTOUT_FILE, 'utf8'));
      const index = dadosAtuais.indexOf(user);
      if (index > -1) {
        dadosAtuais.splice(index, 1);
        fs.writeFileSync(SHOUTOUT_FILE, JSON.stringify(dadosAtuais, null, 2));
        removeArrayStreamer(user);
      }
    }
    return res.sendStatus(200);
  }
});
app.get('/', (req, res) => {
  if (req.query.error) {
    return res.status(400).send(`Erro na autenticação: ${req.query.error_description || req.query.error}`);
  }
  if (!req.query.code) {
    return res.sendFile(path.join(PUBLIC_DIR, 'painel.html'));
  }
  saveCodeTwitch(req.query.code);
  return OauthToken(req, res);
});
export async function initRoute() {
  return app.listen(PORT, () => {
    //console.log(``);
  });
}