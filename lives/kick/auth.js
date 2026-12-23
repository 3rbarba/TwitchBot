import { REDIRECT_URI } from './routes.js';
import { saveTokenToFileKick, readTokenFromFileKick, saveTimeStamp } from '.././files.js'
export let OnKick = false;

export function setKickEnabled(enabled) {
    OnKick = enabled;
}

export async function OauthTokenKick(req, res) {
    if(OnKick){
    const code = req.query.code;
    const clientId = process.env.CLIENT_ID_KICK;
    const clientSecret = process.env.CLIENT_SECRET_KICK;
    
    if (!code) {
        return res.status(400).send('Erro: Nenhum código recebido.');
    }
    if (!clientId || !clientSecret) {
        return res.status(500).send('Erro: CLIENT_ID ou CLIENT_SECRET não configurados no arquivo .env.');
    }
    
    const url = `https://id.kick.com/oauth/token`;
    const bodyParams = new URLSearchParams({
        code: code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'client_credentials',
        code_verifier: req.session.code_verifier
    });

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: bodyParams.toString() 
    });
    
    const textoOriginal = await response.text();
    
    if (!response.ok) {
        console.error('Erro na resposta da API do Kick:', textoOriginal);
        return res.status(response.status).send(`Erro ao trocar token na API do Kick: ${textoOriginal}`);
    }

    const data = JSON.parse(textoOriginal);
    console.log('\n==================================================');
    console.log(`User Access Token: ${data.access_token}`);
    console.log(`Refresh Token:     ${data.refresh_token}`);
    console.log(`Token Type:        ${data.token_type}`);
    console.log(`Expires In:        ${data.expires_in}`);
    console.log(`Scopes:            ${data.scope}`);


    saveTokenToFileKick(data);
    saveTimeStamp(data.expires_in, 'kick')
    return res.status(200).send('token gerado.');
}
    else{
        console.log("Kick desabilitada");
    }
}

export async function RefreshTokenKick(req, res) {
    if(OnKick){
    const refresh_token = readTokenFromFileKick('access_token'); 
    const clientId = process.env.CLIENT_ID_KICK;
    const clientSecret = process.env.CLIENT_SECRET_KICK;
    
    if (!clientId || !clientSecret) {
        return res.status(500).send('Erro: CLIENT_ID ou CLIENT_SECRET não configurados no arquivo .env.');
    }
    
    const url = `https://id.kick.com/oauth/token`;
    const bodyParams = new URLSearchParams({
        refresh_token: refresh_token,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
    });
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: bodyParams.toString() 
    });
    
    const textoOriginal = await response.text();
    
    if (!response.ok) {
        console.error(`Erro na resposta da API do Kick: ${response.message}`);
    }

    const data = JSON.parse(textoOriginal);
    console.log('\n==================================================');
    console.log(`User Access Token: ${data.access_token}`);
    console.log(`Refresh Token:     ${data.refresh_token}`);
    console.log(`Token Type:        ${data.token_type}`);
    console.log(`Expires In:        ${data.expires_in}`);
    console.log(`Scopes:            ${data.scope}`);
    console.log('==================================================\n');
    
    saveTokenToFileKick(data);
    saveTimeStamp(data.expires_in, 'kick')
    console.log(`token renovado com sucesso`)
    }
}
