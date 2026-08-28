import fs from 'fs'; 
import { sh } from './eventsChat.js';
import { SHOUTOUT_FILE } from './files.js';
import { getStreamerByName } from './utils.js';

export let shoutoutList = []; 

export async function ArrayStreamers() {
  try {
    if (!fs.existsSync(SHOUTOUT_FILE)) {
      fs.writeFileSync(SHOUTOUT_FILE, JSON.stringify([]));
    }
    shoutoutList = JSON.parse(fs.readFileSync(SHOUTOUT_FILE, 'utf8'));
    console.log("Lista de streamer shoutout", shoutoutList);
  } catch (erro) {
    console.error("Erro ao ler o arquivo de shoutouts:", erro.message);
  }
}
export async function addArrayStreamer(name) {
  try {
    const nomeFormatado = name.toLowerCase().trim();

    if (!shoutoutList.includes(nomeFormatado)) {
      shoutoutList.push(nomeFormatado);

      fs.writeFileSync(SHOUTOUT_FILE, JSON.stringify(shoutoutList, null, 2));
      console.log(`${nomeFormatado} adicionado com sucesso e salvo no arquivo!`);
    } else {
      console.log(`${nomeFormatado} já está na lista.`);
    }
  } catch (erro) {
    console.error("Erro ao adicionar streamer no arquivo:", erro.message);
  }
}
export function removeArrayStreamer(nome) {
  try {
    const nomeFormatado = nome.toLowerCase().trim();
    if (shoutoutList.includes(nomeFormatado)) {
      
      shoutoutList = shoutoutList.filter(streamer => streamer !== nomeFormatado);
      fs.writeFileSync(SHOUTOUT_FILE, JSON.stringify(shoutoutList, null, 2));
      console.log(`${nomeFormatado} removido com sucesso e atualizado no arquivo!`);
    } else {
      console.log(`${nomeFormatado} não foi encontrado na lista para remoção.`);
    }
  } catch (erro) {
    console.error("Erro ao remover streamer do arquivo:", erro.message);
  }
}

const shoutoutQueue = [];
export async function queueShoutouts(InsertOrGet, name) {
  const nomeFormatado = name ? name.toLowerCase().trim() : '';

  if (InsertOrGet === 'insert') {
    if (nomeFormatado && !shoutoutQueue.includes(nomeFormatado)) {
      shoutoutQueue.push(nomeFormatado);
      console.log(`${nomeFormatado} entrou na fila de shoutouts.`);
    }
  } else if (InsertOrGet === 'get' || InsertOrGet === 'remove') {
    if (shoutoutQueue.length === 0) {
      return;
    }
    const index = nomeFormatado ? shoutoutQueue.indexOf(nomeFormatado) : 0;
    if (index === -1) {
      return;
    }
    const streamerName = shoutoutQueue.splice(index, 1)[0];
    const streamerData = await getStreamerByName(streamerName);

    console.log(`O streamer ${streamerName} saiu da fila. Ainda restam: ${shoutoutQueue}`);
    if (streamerData) {
      await sh(streamerData.id, streamerData.display_name);
    }
  }
}
