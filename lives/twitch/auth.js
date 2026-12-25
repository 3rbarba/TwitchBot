import { getAuth } from '../app.js';
import { saveTokenToFile, readTokenFromFile, saveTimeStamp } from '../files.js';
import {delay, saveNameLogin} from '../utils.js';
import { REDIRECT_URI } from './routes.js';

export async function OauthToken(req, res) {
  const code = req.query.code; 

  if (!code) {
    return res.send('Erro: Nenhum código recebido da Twitch.');
  }
  
  const clientId = process.env.CLIENT_ID;
  const clientSecret = process.env.CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return res.status(500).send('Erro: CLIENT_ID ou CLIENT_SECRET não configurados no arquivo .env.');
  }

  const url = 'https://id.twitch.tv/oauth2/token';
  
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'authorization_code',
    code: code,
    redirect_uri: REDIRECT_URI
  });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });

    const textoOriginal = await response.text();
    if (!response.ok) {
      throw new Error(`Status ${response.status}. Detalhes: ${textoOriginal}`);
    }

    const data = JSON.parse(textoOriginal);
    
    console.log('\n==================================================\n');
    console.log(`User Access Token: ${data.access_token} \n`);
    console.log(`Refresh Token:     ${data.refresh_token} \n`);
    console.log(`Token Type:        ${data.token_type} \n`);
    console.log(`Expires In:        ${data.expires_in} \n`);
    console.log('==================================================\n');
    
    saveTokenToFile(data);
    saveTimeStamp(data.expires_in, 'twitch');
    getAuth();
    await saveNameLogin();
    
    return res.send(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Autenticado com Sucesso</title>
        <style>
          :root {
            --bg: #0f0e11;
            --bg-2: #1f1437;
            --panel: #1b1b20;
            --panel-soft: #221f2b;
            --line: rgba(255, 255, 255, 0.08);
            --text: #f0f1f6;
            --muted: #adadb8;
            --accent: #9146ff;
            --accent-strong: #772ce8;
            --danger: #ff5a5a;
            --shadow: rgba(0, 0, 0, 0.38);
          }
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          }
          body {
            position: relative;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            padding: 20px;
            overflow-x: hidden;
            background: linear-gradient(135deg, var(--bg) 0%, var(--bg-2) 100%);
            color: var(--text);
          }
          body::before,
          body::after {
            content: '';
            position: absolute;
            width: 300px;
            height: 300px;
            border-radius: 50%;
            background: var(--accent);
            filter: blur(150px);
            opacity: 0.14;
            pointer-events: none;
            z-index: 0;
          }
          body::before { top: 10%; left: 10%; }
          body::after { bottom: 10%; right: 10%; }
          .card {
            position: relative;
            z-index: 1;
            width: 100%;
            max-width: 480px;
            padding: 2.5rem 2rem;
            text-align: center;
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid var(--line);
            border-radius: 16px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.37);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
          }
          .logo-twitch {
            width: 64px;
            height: 64px;
            margin-bottom: 1.5rem;
            fill: var(--accent);
            filter: drop-shadow(0 0 12px rgba(145, 70, 255, 0.6));
          }
          h2 {
            margin-bottom: 0.75rem;
            font-size: 1.8rem;
            font-weight: 700;
            letter-spacing: -0.5px;
            color: #fff;
          }
          p {
            margin-bottom: 2rem;
            color: var(--muted);
            font-size: 0.95rem;
            line-height: 1.4;
          }
          .btn-twitch {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            width: 100%;
            padding: 0.85rem 1.5rem;
            border: none;
            border-radius: 8px;
            background: var(--accent);
            color: #000 !important;
            font-size: 1rem;
            font-weight: 600;
            text-decoration: none;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
            box-shadow: 0 4px 15px rgba(145, 70, 255, 0.3);
          }
          .btn-twitch:hover {
            background: var(--accent-strong);
            color: #fff !important;
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(180, 169, 197, 0.5);
          }
          .btn-twitch:active {
            transform: translateY(0);
          }
          .footer {
            margin-top: 2rem;
            width: 100%;
            font-size: 0.75rem;
            color: #9a9aa0;
          }
        </style>
      </head>
      <body>
        <div class="card">
          <svg class="logo-twitch" viewBox="0 0 24 24">
            <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/>
          </svg>
          <h2>Autenticado com Sucesso!</h2>
          <p>O BotJessynha foi vinculado com sucesso à sua conta da Twitch.</p>
          <a href="/" class="btn-twitch">Voltar ao Painel</a>
          <div class="footer">Gerenciador de Tokens OAuth2 • Localhost</div>
        </div>
      </body>
      </html>
    `);
      
  } catch (erro) {
    console.error("ERRO NO OAUTH:", erro.message);
    return res.status(500).send(`Erro na autenticação: ${erro.message}`);
  }
}

export async function refreshToken() {
  const clientId = process.env.CLIENT_ID;
  const clientSecret = process.env.CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error("Erro: CLIENT_ID ou CLIENT_SECRET não definidos no arquivo .env");
    return null;
  }

  console.log("Iniciando processo de renovação do token...");
  let oldRefreshToken = readTokenFromFile('refresh_token');
  const url = 'https://id.twitch.tv/oauth2/token';

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
    refresh_token: oldRefreshToken
  });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });

    const originalText = await response.text();
    if (!response.ok) {
      throw new Error(`Status ${response.status}. Detalhes: ${originalText}`);
    }

    const data = JSON.parse(originalText);
    const scopesFormatted = Array.isArray(data.scope) ? data.scope.join(', ') : (data.scope || 'N/A');

    console.log('\n==================================================\n');
    console.log('🎉 TOKENS ATUALIZADOS COM SUCESSO!\n');
    console.log(`User Access Token: ${data.access_token}\n`);
    console.log(`Refresh Token:     ${data.refresh_token}\n`);
    console.log(`Scopes:            ${scopesFormatted}\n`);
    console.log(`Token Type:        ${data.token_type}\n`);
    console.log(`Expires In:        ${data.expires_in}\n`);
    console.log('==================================================\n');

    saveTokenToFile(data);
    saveTimeStamp(data.expires_in, 'twitch');
    console.log('Aguardando 5s para recarregar')
    delay(5000)
    console.log('Recarregado')
    await getAuth()
    
    return data; 
  } catch (erro) {
    console.error(`Erro ao renovar token: ${erro.message}`);
    return null;
  }
}