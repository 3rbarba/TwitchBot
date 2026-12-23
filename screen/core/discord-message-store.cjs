const fs = require('node:fs')
const path = require('node:path')

const DEFAULT_MESSAGES = {
  version: 1,
  liveStart: {
    content: '# LIVE ON! 🔴 #\n  || @everyone ||',
    title: '** A LIVE DE {streamer} COMEÇOU **',
    description: 'A LIVE MAIS LEGAL DA TWITCH COMEÇOU, CORRA PARA NÃO PERDER',
    footer: ''
  },
  liveEnd: {
    content: '# LIVE OFF! ⚪ #',
    title: 'A LIVE TERMINOU',
    description: 'VOCÊ NÃO CONSEGUIU ACOMPANHAR A LIVE DE {streamer} HOJE',
    footer: 'AINDA DA TEMPO DE SEGUIR'
  }
}

const FIELD_LIMITS = {
  content: 2000,
  title: 256,
  description: 4096,
  footer: 2048
}
const MAX_EMBED_CHARACTERS = 5800

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function normalizeMessages(value) {
  if (!isObject(value)) {
    throw new TypeError('As mensagens do Discord devem ser um objeto JSON.')
  }

  const messages = { version: 1 }
  for (const eventName of ['liveStart', 'liveEnd']) {
    const eventMessages = value[eventName] === undefined ? {} : value[eventName]
    if (!isObject(eventMessages)) {
      throw new TypeError(`As mensagens de ${eventName} devem ser um objeto.`)
    }

    messages[eventName] = {}
    for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
      const fieldValue = eventMessages[field] === undefined
        ? DEFAULT_MESSAGES[eventName][field]
        : eventMessages[field]
      if (typeof fieldValue !== 'string') {
        throw new TypeError(`O campo ${eventName}.${field} deve ser um texto.`)
      }
      if (fieldValue.length > limit) {
        throw new RangeError(`O campo ${eventName}.${field} excede o limite de ${limit} caracteres.`)
      }
      messages[eventName][field] = fieldValue
    }

    const embedCharacters = ['title', 'description', 'footer']
      .reduce((total, field) => total + messages[eventName][field].length, 0)
    if (embedCharacters > MAX_EMBED_CHARACTERS) {
      throw new RangeError(`As mensagens de ${eventName} excedem o limite combinado do embed do Discord.`)
    }
  }

  return messages
}

function renderDiscordMessage(template, streamerName) {
  return template.replaceAll('{streamer}', streamerName || 'Streamer')
}

function createDiscordMessageStore(filePath) {
  if (typeof filePath !== 'string' || filePath.length === 0) {
    throw new TypeError('O caminho do arquivo de mensagens é obrigatório.')
  }

  function write(messages) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`

    try {
      fs.writeFileSync(temporaryPath, `${JSON.stringify(messages, null, 2)}\n`, { flag: 'wx' })
      fs.renameSync(temporaryPath, filePath)
    } catch (error) {
      try {
        fs.rmSync(temporaryPath, { force: true })
      } catch (cleanupError) {
        console.error('Não foi possível remover o arquivo temporário de mensagens:', cleanupError)
      }
      throw error
    }
  }

  function read() {
    if (!fs.existsSync(filePath)) {
      const defaults = normalizeMessages(DEFAULT_MESSAGES)
      write(defaults)
      return defaults
    }

    let parsed
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    } catch (error) {
      throw new Error(`Não foi possível ler as mensagens do Discord em ${filePath}: ${error.message}`)
    }

    const messages = normalizeMessages(parsed)
    if (JSON.stringify(parsed) !== JSON.stringify(messages)) {
      write(messages)
    }
    return messages
  }

  function save(value) {
    const messages = normalizeMessages(value)
    write(messages)
    return messages
  }

  return { filePath, read, save }
}

module.exports = { createDiscordMessageStore, normalizeMessages, renderDiscordMessage }