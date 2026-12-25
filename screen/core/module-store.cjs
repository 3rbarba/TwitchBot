const fs = require('node:fs')
const path = require('node:path')

const DEFAULT_SETTINGS = {
  version: 2,
  networks: {
    twitch: true,
    youtube: false,
    kick: false
  },
  twitchModules: {
    announceShoutout: true,
    clipDiscordAnnouncement: true,
    liveDiscordAnnouncement: true,
    clipCreation: true,
    shoutoutQueue: true,
    automaticShoutout: true,
    manualShoutout: true
  }
}

const NETWORKS = new Set(Object.keys(DEFAULT_SETTINGS.networks))
const TWITCH_MODULES = new Set(Object.keys(DEFAULT_SETTINGS.twitchModules))

function normalizeSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('O arquivo de módulos deve conter um objeto JSON.')
  }
  if (value.networks !== undefined && (!value.networks || typeof value.networks !== 'object' || Array.isArray(value.networks))) {
    throw new TypeError('A propriedade networks deve conter um objeto.')
  }
  if (value.twitchModules !== undefined && (!value.twitchModules || typeof value.twitchModules !== 'object' || Array.isArray(value.twitchModules))) {
    throw new TypeError('A propriedade twitchModules deve conter um objeto.')
  }

  const networks = value && typeof value === 'object' && value.networks && typeof value.networks === 'object'
    ? value.networks
    : {}
  const twitchModules = value.twitchModules || {}

  return {
    version: 2,
    networks: Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS.networks).map(([network, defaultValue]) => [
        network,
        typeof networks[network] === 'boolean' ? networks[network] : defaultValue
      ])
    ),
    twitchModules: Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS.twitchModules).map(([moduleName, defaultValue]) => [
        moduleName,
        typeof twitchModules[moduleName] === 'boolean' ? twitchModules[moduleName] : defaultValue
      ])
    )
  }
}

function createModuleStore(filePath) {
  if (typeof filePath !== 'string' || filePath.length === 0) {
    throw new TypeError('O caminho do arquivo de módulos é obrigatório.')
  }

  function write(settings) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`

    try {
      fs.writeFileSync(temporaryPath, `${JSON.stringify(settings, null, 2)}\n`, { flag: 'wx' })
      fs.renameSync(temporaryPath, filePath)
    } catch (error) {
      try {
        fs.rmSync(temporaryPath, { force: true })
      } catch (cleanupError) {
        console.error('Não foi possível remover o arquivo temporário de módulos:', cleanupError)
      }
      throw error
    }
  }

  function read() {
    if (!fs.existsSync(filePath)) {
      const defaults = normalizeSettings(DEFAULT_SETTINGS)
      write(defaults)
      return defaults
    }

    let parsed
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    } catch (error) {
      throw new Error(`Não foi possível ler as configurações dos módulos em ${filePath}: ${error.message}`)
    }

    const settings = normalizeSettings(parsed)
    if (JSON.stringify(parsed) !== JSON.stringify(settings)) {
      write(settings)
    }
    return settings
  }

  function setNetwork(network, enabled) {
    if (!NETWORKS.has(network)) {
      throw new TypeError(`Rede desconhecida: ${network}`)
    }
    if (typeof enabled !== 'boolean') {
      throw new TypeError('O estado da rede deve ser booleano.')
    }

    const settings = read()
    settings.networks[network] = enabled
    write(settings)
    return settings
  }

  function setTwitchModule(moduleName, enabled) {
    if (!TWITCH_MODULES.has(moduleName)) {
      throw new TypeError(`Módulo Twitch desconhecido: ${moduleName}`)
    }
    if (typeof enabled !== 'boolean') {
      throw new TypeError('O estado do módulo deve ser booleano.')
    }

    const settings = read()
    settings.twitchModules[moduleName] = enabled
    write(settings)
    return settings
  }

  function reset() {
    const defaults = normalizeSettings(DEFAULT_SETTINGS)
    write(defaults)
    return defaults
  }

  return { filePath, read, reset, setNetwork, setTwitchModule }
}

module.exports = { createModuleStore }
