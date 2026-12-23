import express from 'express';
import session from 'express-session';
import crypto from 'crypto';
import {OauthTokenKick, OnKick} from './auth.js';
import kickWebhookRouter from './webhook.js';

export const app = express();
export let PORT = 3001;
export let REDIRECT_URI = `http://localhost:${PORT}`;

let CLIENT = process.env.CLIENT_ID_KICK; 
const SCOPE = 'user:read channel:read channel:write chat:write ads:read events:subscribe streamkey:read';

  app.use(session({
    secret: 'batata-doce',
    resave: false,
    saveUninitialized: true,
    cookie: {secure: false}
  }));

  app.use('/webhook', kickWebhookRouter);
  app.use(express.json());
  app.use(express.urlencoded({extended: true}));

  app.get('/login', (req, res) => {
    const state = crypto.randomBytes(16).toString('hex');
    const code_verifier = crypto.randomBytes(32).toString('base64url');
    const code_challenge = crypto
        .createHash('sha256')
        .update(code_verifier)
        .digest('base64url');

    req.session.code_verifier = code_verifier;
    req.session.state = state;

    const kickLoginUrl = `https://id.kick.com/oauth/authorize?` +
        `response_type=code` +
        `&client_id=${CLIENT}` +
        `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
        `&scope=${encodeURIComponent(SCOPE)}` +
        `&code_challenge=${code_challenge}` +
        `&code_challenge_method=S256` +
        `&state=${state}`;

    res.redirect(kickLoginUrl);
  });

  app.get('/', async (req, res) => {
    const {code, state} = req.query;

    if (!code && !state) {
      return res.send('Servidor do Bot Kick ativo!');
    }

    if (!state || state !== req.session.state) {
      return res.status(400).send('Erro de segurança: State inválido.');
    }

    const savedVerifier = req.session.code_verifier;
    if (!savedVerifier) {
      return res.status(400).send('Sessão expirada ou Code Verifier ausente.');
    }

    try {
      return await OauthTokenKick(req, res);
    } catch (error) {
      console.error('Erro ao autenticar Kick:', error);
      if (!res.headersSent) {
        return res.status(500).send('Erro ao trocar token.');
      }
    }
  });

export function initRoutes() {
  if (!OnKick) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const server = app.listen(PORT);
    server.once('listening', () => {
      console.log(`🚀 Servidor local rodando em http://localhost:${PORT}`);

      const ngrokWebhookUrl = process.env.URL_WEBHOOK_KICK_NGROK;
      if (!ngrokWebhookUrl) {
        console.warn('⚠️ ATENÇÃO: Variable URL_WEBHOOK_KICK_NGROK não informada no .env. A subscription na Kick pode falhar.');
      }

      resolve(server);
    });
    server.once('error', reject);
  });
}