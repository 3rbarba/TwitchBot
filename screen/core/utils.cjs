const fs = require('fs')
const path = require('path')

// IMPORTAÇÃO SEGURA: Só tenta pegar o Electron se não estivermos no modo "RUN_AS_NODE"
let Notification = null
let shell = null

if (!process.env.ELECTRON_RUN_AS_NODE) {
  try {
    const electron = require('electron')
    Notification = electron.Notification
    shell = electron.shell
  } catch (e) {
    // Silencia se falhar
  }
}

// Variável global para armazenar o arquivo de log atual
let currentLogFile = null
let mainWindow = null

function getLogsDirectory() {
  return path.join(process.env.CHICKBOT_USER_DATA_DIR || process.cwd(), 'logs')
}

function setMainWindow(win) {
  mainWindow = win
}

function showNotification (title, notification) {
  if (Notification) {
    new Notification({ title: title, body: notification }).show()
  } else {
    console.log(`[Notificação] ${title}: ${notification}`)
  }
}

// Função para enviar logs para o renderer process
function sendLogToRenderer(mainWindow, message, type = 'info') {
  if (mainWindow && mainWindow.webContents) {
    const logData = {
      type: type,
      message: message.toString().trim(),
      timestamp: new Date().toISOString()
    }
    mainWindow.webContents.send('bot:log', logData)
  }
}

// Função para inicializar arquivo de log
function initLogFile() {
  const logsDir = getLogsDirectory()
  
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true })
  }
  
  const now = new Date()
  const timestamp = now.toISOString().replace(/[:.]/g, '-').split('T')[0] + '_' + 
                    now.getHours().toString().padStart(2, '0') + '-' +
                    now.getMinutes().toString().padStart(2, '0') + '-' +
                    now.getSeconds().toString().padStart(2, '0')
  
  currentLogFile = path.join(logsDir, `bot_${timestamp}.txt`)
  
  const header = `=== BOT LOG ===\nInício: ${new Date().toLocaleString('pt-BR')}\n${'='.repeat(50)}\n\n`
  fs.writeFileSync(currentLogFile, header)
  
  console.log(`📁 Log file criado: ${currentLogFile}`)
  return currentLogFile
}

// Função para escrever logs no arquivo
function writeLog(message, type = 'info') {
  if (!currentLogFile) return

  const timestamp = new Date().toLocaleTimeString('pt-BR')
  const logLine = `[${timestamp}] [${type.toUpperCase()}] ${message}\n`
  
  try {
    fs.appendFileSync(currentLogFile, logLine)
  } catch (erro) {
    console.error('Erro ao escrever no arquivo de log:', erro)
  }
}

// Função para abrir a pasta de logs
function openLogsFolder() {
  const logsDir = getLogsDirectory()
  
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true })
  }
  
  if (shell) {
    shell.openPath(logsDir)
  } else {
    console.log(`[Pasta de Logs] Caminho: ${logsDir}`)
  }
}

// Função para listar todos os arquivos de log
function getLogsList() {
  const logsDir = getLogsDirectory()
  
  if (!fs.existsSync(logsDir)) {
    return []
  }

  try {
    const files = fs.readdirSync(logsDir)
      .filter(file => file.endsWith('.txt'))
      .map(file => ({
        name: file,
        path: path.join(logsDir, file),
        created: fs.statSync(path.join(logsDir, file)).birthtime
      }))
      .sort((a, b) => b.created - a.created)
    
    return files
  } catch (erro) {
    console.error('Erro ao listar logs:', erro)
    return []
  }
}

// Função para ler conteúdo de um arquivo de log
function readLogFile(filename) {
  const logsDir = getLogsDirectory()
  const filepath = path.join(logsDir, filename)
  
  if (!filepath.startsWith(logsDir)) {
    throw new Error('Acesso negado')
  }

  try {
    const content = fs.readFileSync(filepath, 'utf-8')
    return content
  } catch (erro) {
    console.error('Erro ao ler arquivo de log:', erro)
    throw erro
  }
}

function sendChatMessage(username, message, source = 'twitch', color = null, timestamp = null) {
  const chatData = {
    username: username || 'Usuário',
    message: message || '',
    source: source || 'twitch',
    timestamp: timestamp || new Date().toISOString(),
    color: color || (source === 'kick' ? '#53fc18' : '#00ffaa') // Cor padrão dependendo da plataforma
  }

  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    mainWindow.webContents.send('chat:message', chatData)
  }

  if (global.overlayWindow && !global.overlayWindow.isDestroyed() && global.overlayWindow.webContents) {
    global.overlayWindow.webContents.send('chat:message', chatData)
  }
}

module.exports = { showNotification, sendLogToRenderer, initLogFile, writeLog, openLogsFolder, getLogsList, readLogFile, sendChatMessage, setMainWindow }
