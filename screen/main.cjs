const { app, BrowserWindow, ipcMain } = require('electron/main')
const { autoUpdater, shell } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { spawn } = require('node:child_process')
const { updateElectronApp } = require('update-electron-app')
const { sendLogToRenderer, initLogFile, writeLog, openLogsFolder, getLogsList, readLogFile, sendChatMessage, setMainWindow } = require('./core/utils.cjs')
const { createModuleStore } = require('./core/module-store.cjs')
const { createDiscordMessageStore } = require('./core/discord-message-store.cjs')
const { resetSettingsFiles } = require('./core/settings-reset.cjs')
const { migrateLegacyUserData } = require('./core/user-data.cjs')
const {saveBotName} = require("../lives/files.js");

function handleSquirrelEvent () {
  if (process.platform !== 'win32' || process.argv.length <= 1) {
    return false
  }

  const squirrelEvent = process.argv[1]
  const updateExe = path.resolve(path.dirname(process.execPath), '..', 'Update.exe')
  const appExe = path.basename(process.execPath)

  switch (squirrelEvent) {
    case '--squirrel-install':
    case '--squirrel-updated':
      spawn(updateExe, ['--createShortcut', appExe], { detached: true }).unref()
      setTimeout(app.quit, 1000)
      return true
    case '--squirrel-uninstall':
      spawn(updateExe, ['--removeShortcut', appExe], { detached: true }).unref()
      setTimeout(app.quit, 1000)
      return true
    case '--squirrel-obsolete':
      app.quit()
      return true
    default:
      return false
  }
}

if (handleSquirrelEvent()) {
  return
}

let mainWindow = null
let botStatus = { ativo: false, estado: 'offline' }
let botProcess = null
let botPanelReady = false
let botKickPanelReady = false
let botStartupError = null
let moduleStore = null
let discordMessageStore = null
let updateCheckPromise = null

function createWindow () {
  const win = new BrowserWindow({
    icon: path.join(__dirname, 'icons/icon.png'),
    webPreferences: {
      nodeIntegration: true,
      webviewTag: true,
      preload: path.join(__dirname, 'preload.js'),
    },titleBarStyle: 'hidden',
      titleBarOverlay: {
    color: '#00000000',
    symbolColor: '#74b1be',
    height: 20
  }  
  })
  try{
  win.setBounds({ width: 1280, height: 800 })
  win.center()
  win.setBackgroundColor('#000000')
  win.setTitle('CHICK BOT - Painel de Controle')
  win.loadFile(path.join(__dirname, './styles/dashboard.html'))
  }catch(error){
    console.error(error)
  }

  // Adiciona menu context para abrir configurações (opcional)
  win.webContents.on('context-menu', (e) => {
    e.preventDefault()
  })

  mainWindow = win
  setMainWindow(win)
  return win
}
function notifyBotStatus() {
  botStatus.ativo = Boolean(botProcess)
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bot:status', {
      ativo: botStatus.ativo,
      estado: botStatus.estado,
      painelPronto: botPanelReady,
      kickPanelPronto: botKickPanelReady,
      erro: botStartupError
    })
  }
}

// Função para iniciar o bot
function startBot() {
  if (botProcess) {
    console.log('Bot já está em execução')
    sendLogToRenderer(mainWindow, 'Bot já está em execução', 'warning')
    writeLog('Bot já está em execução', 'warning')
    return
  }
  // Inicializa arquivo de log
  initLogFile()
  const botScriptPath = path.join(__dirname, '../lives/app.js')
  const childProcess = spawn(process.execPath, [botScriptPath], {
    cwd: path.join(__dirname, '..'),
    stdio: ['pipe', 'pipe', 'pipe', 'ipc'], // Ativa IPC para mensagens
    env: {
      ...process.env,
      CHICKBOT_USER_DATA_DIR: app.getPath('userData'),
      CHICKBOT_MODULES_FILE: moduleStore.filePath,
      CHICKBOT_MESSAGES_FILE: discordMessageStore.filePath,
      ELECTRON_RUN_AS_NODE: '1'
    }
  })
  botProcess = childProcess
  botStatus.estado = 'iniciando'
  botPanelReady = false
  botKickPanelReady = false
  botStartupError = null
  sendLogToRenderer(mainWindow, 'Iniciando bot', 'info')
  writeLog('Iniciando bot', 'info')
  childProcess.stdout.on('data', (data) => {
    const logMessage = data.toString().trim()
    console.log(`[BOT] ${logMessage}`)
    sendLogToRenderer(mainWindow, logMessage, 'info')
    writeLog(logMessage, 'info')
  })
  childProcess.stderr.on('data', (data) => {
    const logMessage = data.toString().trim()
    console.error(`[BOT ERROR] ${logMessage}`)
    sendLogToRenderer(mainWindow, logMessage, 'error')
    writeLog(logMessage, 'error')
  })
  childProcess.on('close', (code) => {
    if (botProcess === childProcess) {
      botProcess = null
      botPanelReady = false
      botKickPanelReady = false
      botStatus.estado = botStartupError ? 'erro' : 'offline'
    }
    const closeMessage = `Processo do bot encerrado com código: ${code}`
    console.log(closeMessage)
    sendLogToRenderer(mainWindow, closeMessage, 'close')
    writeLog(closeMessage, 'close')
    notifyBotStatus()
  })
  childProcess.on('error', (error) => {
    const errorMessage = `Não foi possível iniciar o processo do bot: ${error.message}`
    console.error(errorMessage)
    sendLogToRenderer(mainWindow, errorMessage, 'error')
    writeLog(errorMessage, 'error')
    if (botProcess === childProcess) {
      botProcess = null
      botPanelReady = false
      botKickPanelReady = false
      botStartupError = errorMessage
      botStatus.estado = 'erro'
    }
    notifyBotStatus()
  })
  // Listener para mensagens do bot (chat, eventos, etc)
childProcess.on('message', (msg) => {
  if (msg.type === 'config:atualizada' && botProcess === childProcess) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('config:atualizada')
    }
  } else if (msg.type === 'bot:ready' && botProcess === childProcess) {
    botPanelReady = true
    notifyBotStatus()
  } else if (msg.type === 'bot:kick-ready' && botProcess === childProcess) {
    botKickPanelReady = true
    notifyBotStatus()
  } else if (msg.type === 'bot:online' && botProcess === childProcess) {
    botStatus.estado = 'online'
    botStartupError = null
    notifyBotStatus()
  } else if (msg.type === 'bot:modules-error' && botProcess === childProcess) {
    botStatus.estado = 'erro'
    botStartupError = msg.message || 'Falha ao iniciar os módulos ativos.'
    notifyBotStatus()
  } else if (msg.type === 'bot:error' && botProcess === childProcess) {
    botPanelReady = false
    botKickPanelReady = false
    botStatus.estado = 'erro'
    botStartupError = msg.message || 'Falha ao iniciar o painel local.'
    notifyBotStatus()
  } else if (msg.type === 'chat:message') {
    // Repassa username, mensagem, fonte (twitch/kick) e cor
    sendChatMessage(msg.username, msg.message, msg.source || 'kick', msg.color);
    console.log(`[CHAT - ${msg.source?.toUpperCase() || 'KICK'}] ${msg.username}: ${msg.message}`);
  } else if (msg.type === 'log') {
    sendLogToRenderer(mainWindow, msg.data, msg.level || 'info');
    writeLog(msg.data, msg.level || 'info');
  }
});
  childProcess.send('START_BOT')
  botStatus.ativo = true
  notifyBotStatus()
}
// Função para parar o bot
function stopBot() {
  if (!botProcess) {
    console.log('Bot não está em execução')
    sendLogToRenderer(mainWindow, 'Bot não está em execução', 'warning')
    writeLog('Bot não está em execução', 'warning')
    botStatus.estado = 'offline'
    botStartupError = null
    notifyBotStatus()
    return
  }

  sendLogToRenderer(mainWindow, 'Parando bot...', 'info')
  writeLog('Parando bot...', 'info')
  botProcess.kill()
  botProcess = null
  botStatus.estado = 'offline'
  botPanelReady = false
  botKickPanelReady = false
  botStartupError = null
  notifyBotStatus()
}
// Handler IPC para carregar configurações
ipcMain.handle('config:carregar', async () => {
  try {
    const userDataDirectory = app.getPath('userData')
    const configPath = path.join(userDataDirectory, 'bot.config')
    const envPath = path.join(userDataDirectory, '.env')
    const config = {};

    const parseEnvFile = (filePath) => {
      if (!fs.existsSync(filePath)) return;
      const content = fs.readFileSync(filePath, 'utf8');
      content.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const [key, ...valueParts] = trimmed.split('=');
        if (key) {
          const rawVal = valueParts.join('=').trim();
          config[key.trim()] = rawVal.replace(/^['"]|['"]$/g, '');
        }
      });
    };
    parseEnvFile(configPath);
    parseEnvFile(envPath);
    return config;
  } catch (erro) {
    console.error('Erro ao ler configurações:', erro);
    throw erro;
  }
});

ipcMain.handle('config:salvar', async (event, configAtualizada) => {
  try {
    const userDataDirectory = app.getPath('userData')
    const configPath = path.join(userDataDirectory, 'bot.config')
    const envPath = path.join(userDataDirectory, '.env')
    fs.mkdirSync(userDataDirectory, { recursive: true })

    let configConteudoAtual = '';
    let envConteudoAtual = '';
    
    try {
      if (fs.existsSync(configPath)) configConteudoAtual = fs.readFileSync(configPath, 'utf8');
      if (fs.existsSync(envPath)) envConteudoAtual = fs.readFileSync(envPath, 'utf8');
    } catch (e) {
      console.warn('Não foi possível ler arquivos anteriores, prosseguindo com padrão vazio.');
    }
    // Função auxiliar simples para extrair o valor de uma linha do tipo CHAVE='valor'
    const extrairValor = (conteudo, chave) => {
      const match = conteudo.match(new RegExp(`${chave}='([^']*)'`));
      return match ? match[1] : '';
    };
    // Resgata os valores antigos se já existirem nos arquivos
    const timestampExpireAntigo = extrairValor(configConteudoAtual, 'TIMESTAMP_EXPIRE');
    const timestampExpireKickAntigo = extrairValor(configConteudoAtual, 'TIMESTAMP_EXPIRE_KICK');
    // Twitch
    const botName = configAtualizada.botName || '';
    const broadcasterName = configAtualizada.broadcasterName || '';
    const clientid = configAtualizada.clientid || '';
    const secret = configAtualizada.secret || '';
    const timestampExpire = configAtualizada.timestampExpire || configAtualizada.timestampexpire || timestampExpireAntigo;
    // Discord
    const webhookUrl = configAtualizada.webhookUrl || '';
    const webhookUrlClip = configAtualizada.webhookUrlClip || '';
  
    // Kick & Ngrok
    const botNameKick = configAtualizada.botNameKick || '';
    const broadcasterNameKick = configAtualizada.broadcasterNameKick || '';
    const timeStampExpireKick = configAtualizada.timeStampExpireKick || timestampExpireKickAntigo;
    const clientIdKick = configAtualizada.clientIdKick || configAtualizada.clientidKick || '';
    const clientSecretKick = configAtualizada.clientSecretKick || configAtualizada.secretKick || '';
    const webhookKickNgrok = configAtualizada.ngrok_webhook_kick_ngrok || '';
    const ngrokAuthtoken = configAtualizada.ngrok_authtoken || '';

const novaConfig = `BOT_NAME='${botName}'
BROADCASTER_NAME='${broadcasterName}'
BOT_NAME_KICK='${botNameKick}'
BROADCASTER_NAME_KICK='${broadcasterNameKick}'
TIMESTAMP_EXPIRE_KICK='${timeStampExpireKick}'
URL_WEBHOOK_DISCORD='${webhookUrl}'
URL_WEBHOOK_DISCORD_CLIP='${webhookUrlClip}'
TIMESTAMP_EXPIRE='${timestampExpire}'`;

const novaEnv = `CLIENT_ID='${clientid}'
CLIENT_SECRET='${secret}'
CLIENT_ID_KICK='${clientIdKick}'
CLIENT_SECRET_KICK='${clientSecretKick}'
URL_WEBHOOK_KICK_NGROK='${webhookKickNgrok}'
NGROK_AUTHTOKEN='${ngrokAuthtoken}'`;

    fs.writeFileSync(configPath, novaConfig, 'utf8');
    fs.writeFileSync(envPath, novaEnv, 'utf8');
    return { sucesso: true, mensagem: 'Configurações salvas com sucesso' };
  } catch (erro) {
    console.error('Erro ao salvar configurações:', erro);
    throw erro;
  }
});

ipcMain.handle('config:redefinir', () => {
  try {
    if (botProcess) stopBot()
    resetSettingsFiles(app.getPath('userData'), moduleStore)
    return { sucesso: true }
  } catch (erro) {
    console.error('Erro ao redefinir configurações:', erro)
    throw erro
  }
})

ipcMain.handle('modules:read', () => moduleStore.read())
ipcMain.handle('modules:set-network', (event, network, enabled) => moduleStore.setNetwork(network, enabled))
ipcMain.handle('modules:set-twitch', (event, moduleName, enabled) => moduleStore.setTwitchModule(moduleName, enabled))
ipcMain.handle('discord-messages:read', () => discordMessageStore.read())
ipcMain.handle('discord-messages:save', (event, messages) => discordMessageStore.save(messages))
ipcMain.handle('app:version', () => app.getVersion())

ipcMain.handle('updates:check', async () => {
  if (!app.isPackaged || process.platform !== 'win32') {
    return { status: 'unsupported' }
  }
  if (updateCheckPromise) {
    return updateCheckPromise
  }

  let resolveCheck
  const checkPromise = new Promise((resolve) => {
    resolveCheck = resolve
  })
  updateCheckPromise = checkPromise
  let timeout
  const finish = (result) => {
    clearTimeout(timeout)
    autoUpdater.removeListener('update-available', onAvailable)
    autoUpdater.removeListener('update-not-available', onNotAvailable)
    autoUpdater.removeListener('error', onError)
    updateCheckPromise = null
    resolveCheck(result)
  }
  const onAvailable = () => finish({ status: 'available' })
  const onNotAvailable = () => finish({ status: 'current' })
  const onError = (error) => finish({ status: 'error', message: error.message })
  timeout = setTimeout(() => {
    finish({ status: 'error', message: 'A verificação demorou demais. Tente novamente.' })
  }, 60000)

  autoUpdater.once('update-available', onAvailable)
  autoUpdater.once('update-not-available', onNotAvailable)
  autoUpdater.once('error', onError)
  try {
    autoUpdater.checkForUpdates()
  } catch (error) {
    finish({ status: 'error', message: error.message })
  }

  return checkPromise
})

// Handlers para controlar o bot
ipcMain.handle('bot:iniciar', async () => {
  try {
    startBot()
    return { sucesso: true, mensagem: 'Bot iniciado' }
  } catch (erro) {
    console.error('Erro ao iniciar bot:', erro)
    sendLogToRenderer(mainWindow, `Erro ao iniciar bot: ${erro}`, 'error')
    throw erro
  }
})
ipcMain.handle('bot:parar', async () => {
  try {
    stopBot()
    return { sucesso: true, mensagem: 'Bot parado' }
  } catch (erro) {
    console.error('Erro ao parar bot:', erro)
    sendLogToRenderer(mainWindow, `Erro ao parar bot: ${erro}`, 'error')
    throw erro
  }
})
ipcMain.handle('bot:status', () => ({
  ativo: Boolean(botProcess),
  estado: botStatus.estado,
  painelPronto: botPanelReady,
  kickPanelPronto: botKickPanelReady,
  erro: botStartupError
}))
// Handler para abrir pasta de logs
ipcMain.handle('logs:abrir', async () => {
  try {
    openLogsFolder()
    return { sucesso: true, mensagem: 'Pasta de logs aberta' }
  } catch (erro) {
    console.error('Erro ao abrir pasta de logs:', erro)
    throw erro
  }
})
// Handler para listar todos os logs
ipcMain.handle('logs:listar', async () => {
  try {
    const logs = getLogsList()
    return logs.map(log => ({
      name: log.name,
      created: log.created.toLocaleString('pt-BR')
    }))
  } catch (erro) {
    console.error('Erro ao listar logs:', erro)
    throw erro
  }
})
// Handler para ler conteúdo de um log
ipcMain.handle('logs:ler', async (event, filename) => {
  try {
    const content = readLogFile(filename)
    return { sucesso: true, content: content }
  } catch (erro) {
    console.error('Erro ao ler log:', erro)
    throw erro
  }
})
// Handler para escutar logs do bot
ipcMain.handle('bot:start-logs', async () => {
  return { success: true }
})
// Handler para abrir localhost
ipcMain.handle('app:abrir-localhost', async () => {
  try {
    await shell.openExternal('http://localhost:3000')
    return { sucesso: true }
  } catch (erro) {
    console.error('Erro ao abrir localhost:', erro)
    throw erro
  }
})
// Handler para criar janela de overlay de chat
let overlayWindow = null
ipcMain.handle('chat:criar-overlay', async () => {
  try {
    if (overlayWindow) {
      overlayWindow.focus()
      return { sucesso: true, mensagem: 'Overlay já aberto' }
    }
    overlayWindow = new BrowserWindow({
      icon: path.join(__dirname, 'icons/icon.png'),
      titleBarStyle: 'hidden',
      width: 500,
      height: 600,
      x: 100,
      y: 100,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js')
      },
      alwaysOnTop: true,
      frame: false,
      transparent: true
    })
    overlayWindow.loadFile(path.join(__dirname, './styles/chat-overlay.html'))
    global.overlayWindow = overlayWindow

    overlayWindow.on('closed', () => {
      overlayWindow = null
      global.overlayWindow = null
    })
    return { sucesso: true, mensagem: 'Overlay criado' }
  } catch (erro) {
    console.error('Erro ao criar overlay:', erro)
    throw erro
  }
})
// Handler para fechar overlay
ipcMain.handle('chat:fechar-overlay', async () => {
  try {
    if (overlayWindow) {
      overlayWindow.close()
      overlayWindow = null
    }
    return { sucesso: true, mensagem: 'Overlay fechado' }
  } catch (erro) {
    console.error('Erro ao fechar overlay:', erro)
    throw erro
  }
})
// Handler para alternar modo overlay
ipcMain.handle('chat:toggle-overlay', async (event, enable) => {
  try {
    if (enable && !overlayWindow) {
      await ipcMain.handle('chat:criar-overlay')()
    } else if (!enable && overlayWindow) {
      overlayWindow.close()
      overlayWindow = null
    }
    return { sucesso: true }
  } catch (erro) {
    console.error('Erro ao alternar overlay:', erro)
    throw erro
  }
})
// Handler para alternar click-through mode
ipcMain.handle('chat:toggle-click-through', async (event, enable) => {
  try {
    if (overlayWindow) {
      overlayWindow.setIgnoreMouseEvents(enable, { forward: enable }) // Encaminha movimentos para reativar os controles ao passar sobre eles
      return { sucesso: true, mensagem: enable ? 'Click-through ativado' : 'Click-through desativado' }
    }
    return { sucesso: false, mensagem: 'Overlay não está aberto' }
  } catch (erro) {
    console.error('Erro ao alternar click-through:', erro)
    throw erro
  }
})
app.whenReady().then(() => {
  if (app.isPackaged && process.platform === 'win32') {
    updateElectronApp()
  }
  const userDataDirectory = app.getPath('userData')
  migrateLegacyUserData(path.dirname(__dirname), userDataDirectory, process.cwd())
  process.env.CHICKBOT_USER_DATA_DIR = userDataDirectory
  moduleStore = createModuleStore(path.join(userDataDirectory, 'modules.json'))
  discordMessageStore = createDiscordMessageStore(path.join(userDataDirectory, 'messages.json'))
  createWindow()
})
// Encerra o bot quando o Electron fecha
app.on('before-quit', () => {
  if (botProcess) {
    botProcess.kill()
  }
})
