import express from 'express';
import crypto from 'node:crypto';
import { sendChatMessage, getStreamerByNameKick } from '.././utils.js';
import { readBotConfig, readTokenFromFileKick } from '.././files.js';
import ngrok from '@ngrok/ngrok';
import {OnKick} from "./auth.js";

const router = express.Router();

const KICK_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAq/+l1WnlRrGSolDMA+A8
6rAhMbQGmQ2SapVcGM3zq8ANXjnhDWocMqfWcTd95btDydITa10kDvHzw9WQOqp2
MZI7ZyrfzJuz5nhTPCiJwTwnEtWft7nV14BYRDHvlfqPUaZ+1KR4OCaO/wWIk/rQ
L/TjY0M70gse8rlBkbo2a8rKhu69RQTRsoaf4DVhDPEeSeI5jVrRDGAMGL3cGuyY
6CLKGdjVEM78g3JfYOvDU/RvfqD7L89TZ3iN94jrmWdGz34JNlEI5hqK8dd7C5EF
BEbZ5jgB8s8ReQV8H+MkuffjdAj3ajDDX3DOJMIut1lBrUVD1AaSrGCKHooWoL2e
twIDAQAB
-----END PUBLIC KEY-----`;

function verifySignature(publicKey, payload, signatureBase64) {
  try {
    return crypto.verify(
      'sha256',
      Buffer.from(payload),
      publicKey,
      Buffer.from(signatureBase64, 'base64')
    );
  } catch {
    return false;
  }
}

router.post('/kick', express.raw({ type: 'application/json' }), (req, res) => {
  const signature = req.headers['kick-signature'] || req.headers['x-kick-signature'] || req.headers['Kick-Signature'];
  const rawBody = req.body;

  res.status(200).send('OK');

  if (!rawBody || rawBody.length === 0) {
    console.log('Webhook recebido sem conteúdo (Ping).');
    return;
  }

  if (signature && !verifySignature(KICK_PUBLIC_KEY, rawBody, signature)) {
    console.warn('Falha de validação da assinatura do Webhook da Kick');
    return;
  }
  try {
    const data = JSON.parse(rawBody.toString('utf8'));
    const eventData = data.event || data;
    const sender = eventData.sender?.username || 'Anônimo';
    const color = eventData.sender?.identity?.username_color || '#00FF00';
    const content = eventData.content || '';

    if (content) {
      sendChatMessage(sender, content, 'kick', color);
    }
  } catch (err) {
    console.error('Erro ao parsear JSON do webhook:', err);
  }
});

export async function subscription() {
  try {
    const token = readTokenFromFileKick('access_token'); 
    const clientId = process.env.CLIENT_ID_KICK;
    const streamerName = readBotConfig('broadcasterNameKick');
    const streamerData = await getStreamerByNameKick(streamerName);
    if (!streamerData) {
      console.log('Streamer não encontrado na Kick.');
      return;
    }
    const broadcasterId = streamerData.broadcaster_user_id;
    const url = 'https://api.kick.com/public/v1/events/subscriptions';
    
    const checkResponse = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Client-Id': clientId,
        'Content-Type': 'application/json'
      }
    });
    const checkData = await checkResponse.json();
    const existingSubs = Array.isArray(checkData.data) ? checkData.data : [];
    if (existingSubs.length > 0) {
      console.log(`Encontradas ${existingSubs.length} subscriptions ativas. Removendo...`);
      
      for (const sub of existingSubs) {
        const deleteUrl = `${url}?id=${sub.id}`;
        const deleteResponse = await fetch(deleteUrl, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Client-Id': clientId,
            'Content-Type': 'application/json'
          },

        });
        if(!deleteResponse.ok){
          console.error(`Erro ao apagar subscription ${sub.id}:`, deleteResponse.status);
          console.log(deleteUrl)
          console.log(deleteResponse)
        }
      }
    }
    const payload = {
      "broadcaster_user_id": broadcasterId,
      "events": [
        {
          "name": "chat.message.sent",
          "version": 1
        }
      ],
      "method": "webhook"
    };
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Client-Id': clientId,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('A API da Kick recusou a subscription:', response.status, data);
      return;
    }
    console.log('Nova subscription criada com sucesso!');
    return data;

  } catch (error) {
    console.error('Falha crítica ao gerenciar subscriptions na Kick:', error);
  }
}
export async function forwardToApp() {
  try {
    await ngrok.authtoken(process.env.NGROK_AUTHTOKEN);
    const forwarder = await ngrok.forward({
      addr: 3001
    });
    const novaUrl = forwarder.url(); 
    if (!novaUrl) {
      throw new Error("O ngrok não retornou uma URL válida.");
    }
    return novaUrl;
  } catch (error) {
    console.error("Erro ao iniciar o túnel Ngrok:", error.message);
  }
}
export default router;