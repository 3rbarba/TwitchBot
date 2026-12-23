const DEFAULT_TWITCH_MODULES = {
  announceShoutout: true,
  clipDiscordAnnouncement: true,
  liveDiscordAnnouncement: true,
  clipCreation: true,
  shoutoutQueue: true,
  automaticShoutout: true,
  manualShoutout: true
}

let twitchModules = { ...DEFAULT_TWITCH_MODULES }

export function configureTwitchModules(settings) {
  twitchModules = Object.fromEntries(
    Object.keys(DEFAULT_TWITCH_MODULES).map((moduleName) => [
      moduleName,
      settings[moduleName] === true
    ])
  )
}

export function isTwitchModuleEnabled(moduleName) {
  if (!Object.hasOwn(twitchModules, moduleName)) {
    throw new TypeError(`Módulo Twitch desconhecido: ${moduleName}`)
  }
  return twitchModules[moduleName]
}
