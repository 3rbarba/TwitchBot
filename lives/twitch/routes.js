import express from 'express';
import session from 'express-session';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { OauthToken } from './auth.js';
import { addArrayStreamer, ArrayStreamers, removeArrayStreamer } from './shoutout.js';

export const app = express();
export let PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.././public');
export let PORT = 3000;
export let REDIRECT_URI = `http://localhost:${PORT}`;

let CLIENT = process.env.CLIENT_ID; 
let STATE = crypto.randomBytes(16).toString('hex');
const SCOPE = 'clips:edit user:bot user:read:chat user:write:chat channel:bot channel:read:ads moderator:manage:shoutouts moderator:manage:announcements';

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
  try {
    if (req.method === 'GET') {
      return res.json(ArrayStreamers());
    }
    if (req.method === 'POST') {
      const { user, action } = req.body || {};
      if (typeof user !== 'string' || !user.trim()) {
        return res.status(400).json({ error: 'Informe um nome de streamer válido.' });
      }

      if (action === 'add') {
        return res.json({ success: true, streamers: addArrayStreamer(user) });
      }
      if (action === 'remove') {
        return res.json({ success: true, streamers: removeArrayStreamer(user) });
      }
      return res.status(400).json({ error: 'Ação de shoutout inválida.' });
    }
    return res.sendStatus(405);
  } catch (error) {
    console.error('Erro ao processar a lista de shoutouts:', error);
    return res.status(500).json({ error: 'Não foi possível atualizar a lista de shoutouts.' });
  }
});
app.get('/', (req, res) => {
  if (req.query.error) {
    return res.status(400).send(`Erro na autenticação: ${req.query.error_description || req.query.error}`);
  }
  if (!req.query.code) {
    return res.sendFile(path.join(PUBLIC_DIR, 'painel.html'));
  }
  return OauthToken(req, res);
});
export async function initRoute() {
  return new Promise((resolve, reject) => {
    const server = app.listen(PORT);
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}