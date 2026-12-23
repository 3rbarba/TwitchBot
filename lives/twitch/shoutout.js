import fs from 'fs';
import path from 'path';
import { sh } from '../chatevents.js';
import { SHOUTOUT_FILE } from '../files.js';
import { getStreamerByName } from '../utils.js';
import { isTwitchModuleEnabled } from './module-settings.js';

export let shoutoutList = [];

function readStreamerList() {
  if (!fs.existsSync(SHOUTOUT_FILE)) {
    fs.mkdirSync(path.dirname(SHOUTOUT_FILE), { recursive: true });
    fs.writeFileSync(SHOUTOUT_FILE, '[]', 'utf8');
  }

  const streamers = JSON.parse(fs.readFileSync(SHOUTOUT_FILE, 'utf8'));
  if (!Array.isArray(streamers) || streamers.some(streamer => typeof streamer !== 'string')) {
    throw new Error(`Formato inválido no arquivo de shoutouts: ${SHOUTOUT_FILE}`);
  }

  return streamers.map(streamer => streamer.trim().toLowerCase()).filter(Boolean);
}

function writeStreamerList(streamers) {
  const temporaryFile = `${SHOUTOUT_FILE}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(SHOUTOUT_FILE), { recursive: true });
  try {
    fs.writeFileSync(temporaryFile, JSON.stringify(streamers, null, 2), 'utf8');
    fs.renameSync(temporaryFile, SHOUTOUT_FILE);
  } catch (error) {
    if (fs.existsSync(temporaryFile)) {
      fs.unlinkSync(temporaryFile);
    }
    throw error;
  }
}

function normalizeStreamerName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new TypeError('O nome do streamer precisa ser uma string não vazia.');
  }
  return name.trim().toLowerCase();
}

export function ArrayStreamers() {
  shoutoutList = readStreamerList();
  return shoutoutList;
}

export function addArrayStreamer(name) {
  const nomeFormatado = normalizeStreamerName(name);
  const streamers = readStreamerList();

  if (!streamers.includes(nomeFormatado)) {
    streamers.push(nomeFormatado);
    writeStreamerList(streamers);
    console.log(`${nomeFormatado} adicionado com sucesso e salvo no arquivo!`);
  }
  shoutoutList = streamers;
  return shoutoutList;
}

export function removeArrayStreamer(name) {
  const nomeFormatado = normalizeStreamerName(name);
  const streamers = readStreamerList().filter(streamer => streamer !== nomeFormatado);

  writeStreamerList(streamers);
  shoutoutList = streamers;
  return shoutoutList;
}

const shoutoutQueue = [];
export async function queueShoutouts(InsertOrGet, name) {
  if (!isTwitchModuleEnabled('shoutoutQueue')) {
    return;
  }

  const nomeFormatado = name ? name.toLowerCase().trim() : '';

  if (InsertOrGet === 'insert') {
    if (nomeFormatado && !shoutoutQueue.includes(nomeFormatado)) {
      shoutoutQueue.push(nomeFormatado);
      console.log(`\n ${nomeFormatado} entrou na fila de shoutouts.`);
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
