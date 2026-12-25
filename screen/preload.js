const { contextBridge, ipcRenderer } = require('electron/renderer')

contextBridge.exposeInMainWorld('api', {
  carregarConfig: () => ipcRenderer.invoke('config:carregar'),
  onConfigUpdated: (callback) => ipcRenderer.on('config:atualizada', () => callback()),
  salvarConfig: (config) => ipcRenderer.invoke('config:salvar', config),
  redefinirConfiguracoes: () => ipcRenderer.invoke('config:redefinir'),
  obterVersao: () => ipcRenderer.invoke('app:version'),
  verificarAtualizacoes: () => ipcRenderer.invoke('updates:check'),
  carregarModulos: () => ipcRenderer.invoke('modules:read'),
  definirModuloRede: (network, enabled) => ipcRenderer.invoke('modules:set-network', network, enabled),
  definirModuloTwitch: (moduleName, enabled) => ipcRenderer.invoke('modules:set-twitch', moduleName, enabled),
  carregarMensagensDiscord: () => ipcRenderer.invoke('discord-messages:read'),
  salvarMensagensDiscord: (messages) => ipcRenderer.invoke('discord-messages:save', messages),
  iniciarBot: () => ipcRenderer.invoke('bot:iniciar'),
  pararBot: () => ipcRenderer.invoke('bot:parar'),
  obterStatusBot: () => ipcRenderer.invoke('bot:status'),
  onBotStatus: (callback) => ipcRenderer.on('bot:status', (event, status) => callback(status)),
  abrirLocalhost: () => ipcRenderer.invoke('app:abrir-localhost'),
  abrirLogs: () => ipcRenderer.invoke('logs:abrir'),
  listarLogs: () => ipcRenderer.invoke('logs:listar'),
  lerLog: (filename) => ipcRenderer.invoke('logs:ler', filename),
  criarChatOverlay: () => ipcRenderer.invoke('chat:criar-overlay'),
  fecharChatOverlay: () => ipcRenderer.invoke('chat:fechar-overlay'),
  toggleChatOverlay: (enable) => ipcRenderer.invoke('chat:toggle-overlay', enable),
  toggleClickThrough: (enable) => ipcRenderer.invoke('chat:toggle-click-through', enable),
  onChatMessage: (callback) => ipcRenderer.on('chat:message', (event, data) => callback(data))
})
contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    on: (channel, callback) => {
      const validChannels = ['chat:message'];
      if (validChannels.includes(channel)) {
        //mensagens
        ipcRenderer.on(channel, (event, ...args) => callback(...args));
      }else{
        //logs
        ipcRenderer.on(channel, (event, data) => callback(event, data))
      }
    },
    invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
    off: (channel, callback) => ipcRenderer.off(channel, callback)
  }
})