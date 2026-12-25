let botEmExecucao = false;
let estadoBot = 'offline';
let painelLocalPronto = false;
let logsAtivos = true;
let kickPainelPronto = false;
let inicioBotEmAndamento = false;

// Listener para logs do bot em tempo real
window.electron.ipcRenderer.on('bot:log', (event, log) => {
  const tipo = log.type === 'error' ? 'error' : 'info';
  adicionaLog(`${log.message}`, tipo);
});

// Navegação entre seções
const sidebarBtns = document.querySelectorAll('.sidebar-btn[data-section]');
const sections = document.querySelectorAll('.section');
const twitchWebContainer = document.getElementById('twitchWebContainer');
const twitchWebview = document.getElementById('twitchWebview');
const twitchConfigMenu = document.getElementById('twitchConfigMenu');
const twitchSubpageToolbar = document.getElementById('twitchSubpageToolbar');
const twitchMessagesPanel = document.getElementById('twitchMessagesPanel');
const twitchCurrentPageTitle = document.getElementById('twitchCurrentPageTitle');
const twitchBackConfigBtn = document.getElementById('twitchBackConfigBtn');
const kickWebContainer = document.getElementById('kickWebContainer');
const kickWebview = document.getElementById('kickWebview');
let twitchSubpage = null;
let paginaTwitchPendente = null;

function criarAjustadorWebview(container, webview) {
  return () => {
    if (container.hidden) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    webview.style.width = `${width}px`;
    webview.style.height = `${height}px`;
  };
}

const ajustarTamanhoWebviewTwitch = criarAjustadorWebview(twitchWebContainer, twitchWebview);
const ajustarTamanhoWebviewKick = criarAjustadorWebview(kickWebContainer, kickWebview);

new ResizeObserver(ajustarTamanhoWebviewTwitch).observe(twitchWebContainer);
new ResizeObserver(ajustarTamanhoWebviewKick).observe(kickWebContainer);

function carregarLocalhost(section, container, webview, url, ajustarTamanho, recarregar = false) {
  if (!section.classList.contains('active')) {
    container.hidden = true;
    if (webview.getAttribute('src') !== 'about:blank') {
      webview.setAttribute('src', 'about:blank');
    }
    return;
  }

  container.hidden = false;
  ajustarTamanho();
  if (webview.getAttribute('src') !== url) {
    webview.setAttribute('src', url);
  } else if (recarregar) {
    webview.reload();
  }
}

function atualizarTelaTwitch(recarregar = false) {
  const twitchSection = document.getElementById('twitch');
  if (!twitchSection.classList.contains('active')) {
    twitchConfigMenu.hidden = true;
    twitchSubpageToolbar.hidden = true;
    twitchMessagesPanel.hidden = true;
    twitchWebContainer.hidden = true;
    if (twitchWebview.getAttribute('src') !== 'about:blank') {
      twitchWebview.setAttribute('src', 'about:blank');
    }
    return;
  }

  twitchConfigMenu.hidden = Boolean(twitchSubpage);
  twitchSubpageToolbar.hidden = !twitchSubpage;
  const mensagensAbertas = twitchSubpage?.type === 'messages';
  twitchMessagesPanel.hidden = !mensagensAbertas;
  twitchWebContainer.hidden = !twitchSubpage || mensagensAbertas;

  if (!twitchSubpage) {
    if (twitchWebview.getAttribute('src') !== 'about:blank') {
      twitchWebview.setAttribute('src', 'about:blank');
    }
    return;
  }

  twitchCurrentPageTitle.textContent = twitchSubpage.title;
  if (mensagensAbertas) return;

  carregarLocalhost(
    twitchSection,
    twitchWebContainer,
    twitchWebview,
    `http://localhost:3000${twitchSubpage.path}`,
    ajustarTamanhoWebviewTwitch,
    recarregar
  );
}

document.querySelectorAll('[data-twitch-page]').forEach((button) => {
  button.addEventListener('click', () => {
    const pagina = {
      path: button.dataset.twitchPage,
      title: button.dataset.twitchPageTitle,
      type: 'webview'
    };

    if (painelLocalPronto) {
      twitchSubpage = pagina;
      atualizarTelaTwitch();
      return;
    }

    paginaTwitchPendente = pagina;
    if (!botEmExecucao) {
      iniciarBot();
    } else {
      mostraFeedback('Iniciando o servidor da Twitch...', 'sucesso', document.getElementById('feedbackTwitch'));
    }
  });
});

document.getElementById('twitchMessagesBtn').addEventListener('click', () => {
  twitchSubpage = { type: 'messages', title: 'Mensagens' };
  atualizarTelaTwitch();
  carregarMensagensDiscord();
});

twitchBackConfigBtn.addEventListener('click', () => {
  twitchSubpage = null;
  atualizarTelaTwitch();
});

function atualizarTelaKick(recarregar = false) {
  carregarLocalhost(
    document.getElementById('kick'),
    kickWebContainer,
    kickWebview,
    'http://localhost:3001/login',
    ajustarTamanhoWebviewKick,
    recarregar
  );
}

function atualizarStatusBot(status) {
  const twitchReady = Boolean(status.ativo && status.painelPronto === true);
  const kickReady = Boolean(status.ativo && status.kickPanelPronto === true);
  const twitchReadinessChanged = twitchReady !== painelLocalPronto;
  const kickReadinessChanged = kickReady !== kickPainelPronto;

  if (status.erro && paginaTwitchPendente && !status.painelPronto) {
    paginaTwitchPendente = null;
    mostraFeedback('Não foi possível iniciar o servidor da Twitch.', 'erro', document.getElementById('feedbackTwitch'));
  }
  if (!status.ativo) paginaTwitchPendente = null;
  if (twitchReady && paginaTwitchPendente) {
    twitchSubpage = paginaTwitchPendente;
    paginaTwitchPendente = null;
  }

  botEmExecucao = Boolean(status.ativo);
  estadoBot = status.estado || (status.ativo ? 'iniciando' : 'offline');
  painelLocalPronto = twitchReady;
  kickPainelPronto = kickReady;
  atualizaStatusBadge();
  atualizarTelaTwitch(twitchReadinessChanged);
  atualizarTelaKick(kickReadinessChanged);
}

async function consultarStatusBot() {
  try {
    const status = await window.api.obterStatusBot();
    atualizarStatusBot(status);
  } catch (erro) {
    console.error('Erro ao consultar o status do bot:', erro);
  }
}

window.api.onBotStatus((status) => {
  if (status && typeof status.ativo === 'boolean') {
    atualizarStatusBot(status);
  }
});

sidebarBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    // Remove active de todos os botões e seções
    sidebarBtns.forEach(b => b.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));

    // Adiciona active ao botão e seção clicados
    btn.classList.add('active');
    const sectionId = btn.getAttribute('data-section');
    document.getElementById(sectionId).classList.add('active');
    if (sectionId === 'twitch' || sectionId === 'kick') {
      atualizarTelaTwitch();
      atualizarTelaKick();
      consultarStatusBot();
    }
  });
});

consultarStatusBot();

async function carregarResumoConfiguracao() {
  try {
    const config = await window.api.carregarConfig();
    const contas = {
      twitch: {
        bot: config.BOT_NAME || config.botName,
        canal: config.BROADCASTER_NAME || config.broadcasterName
      },
      kick: {
        bot: config.BOT_NAME_KICK || config.botNameKick,
        canal: config.BROADCASTER_NAME_KICK || config.broadcasterNameKick
      }
    };

    Object.entries(contas).forEach(([plataforma, conta]) => {
      const bot = document.querySelector(`[data-bot-account="${plataforma}"]`);
      const canal = document.querySelector(`[data-channel="${plataforma}"]`);
      if (bot) bot.textContent = conta.bot || 'Conta não configurada';
      if (canal) canal.textContent = conta.canal || 'Não configurado';
    });
  } catch (erro) {
    console.error('Erro ao carregar resumo das contas:', erro);
    adicionaLog('Erro ao carregar as contas configuradas', 'error');
  }
}

carregarResumoConfiguracao();
window.addEventListener('configuracoes:salvas', carregarResumoConfiguracao);
window.api.onConfigUpdated(carregarResumoConfiguracao);

const networkToggles = document.querySelectorAll('[data-network-toggle]');
const twitchModuleToggles = document.querySelectorAll('[data-twitch-module-toggle]');

function atualizarEstadoModulo(network, enabled, twitchModule = false) {
  const stateAttribute = twitchModule ? 'data-twitch-module-state' : 'data-network-state';
  const state = document.querySelector(`[${stateAttribute}="${network}"]`);
  if (state) state.textContent = enabled ? 'Ativo' : 'Inativo';
  const indicatorAttribute = twitchModule ? 'data-twitch-module-indicator' : 'data-network-indicator';
  const indicator = document.querySelector(`[${indicatorAttribute}="${network}"]`);
  if (indicator) indicator.classList.toggle('online', enabled);
}

async function carregarModulosRede() {
  try {
    const settings = await window.api.carregarModulos();
    networkToggles.forEach((toggle) => {
      const network = toggle.dataset.networkToggle;
      toggle.checked = settings.networks[network];
      toggle.disabled = false;
      atualizarEstadoModulo(network, toggle.checked);
    });
    twitchModuleToggles.forEach((toggle) => {
      const moduleName = toggle.dataset.twitchModuleToggle;
      toggle.checked = settings.twitchModules[moduleName];
      toggle.disabled = false;
      atualizarEstadoModulo(moduleName, toggle.checked, true);
    });
  } catch (erro) {
    console.error('Erro ao carregar módulos de rede:', erro);
    mostraFeedback('Não foi possível carregar as configurações dos módulos.', 'erro', document.getElementById('feedbackModulos'));
  }
}

networkToggles.forEach((toggle) => {
  toggle.addEventListener('change', async () => {
    const network = toggle.dataset.networkToggle;
    const enabled = toggle.checked;
    toggle.disabled = true;

    try {
      const settings = await window.api.definirModuloRede(network, enabled);
      toggle.checked = settings.networks[network];
      atualizarEstadoModulo(network, toggle.checked);
    } catch (erro) {
      console.error(`Erro ao salvar o módulo ${network}:`, erro);
      toggle.checked = !enabled;
      atualizarEstadoModulo(network, toggle.checked);
      mostraFeedback(`Não foi possível salvar a preferência de ${network}.`, 'erro', document.getElementById('feedbackModulos'));
    } finally {
      toggle.disabled = false;
    }
  });
});

twitchModuleToggles.forEach((toggle) => {
  toggle.addEventListener('change', async () => {
    const moduleName = toggle.dataset.twitchModuleToggle;
    const enabled = toggle.checked;
    toggle.disabled = true;

    try {
      const settings = await window.api.definirModuloTwitch(moduleName, enabled);
      toggle.checked = settings.twitchModules[moduleName];
      atualizarEstadoModulo(moduleName, toggle.checked, true);
    } catch (erro) {
      console.error(`Erro ao salvar o módulo Twitch ${moduleName}:`, erro);
      toggle.checked = !enabled;
      atualizarEstadoModulo(moduleName, toggle.checked, true);
      mostraFeedback(`Não foi possível salvar o módulo Twitch: ${moduleName}.`, 'erro', document.getElementById('feedbackModulos'));
    } finally {
      toggle.disabled = false;
    }
  });
});

carregarModulosRede();
window.addEventListener('configuracoes:redefinidas', () => {
  carregarResumoConfiguracao()
  carregarModulosRede()
})

async function carregarMensagensDiscord() {
  const button = document.getElementById('saveDiscordMessagesBtn');
  button.disabled = true;
  try {
    const messages = await window.api.carregarMensagensDiscord();
    document.querySelectorAll('[data-discord-message]').forEach((field) => {
      const [eventName, messageField] = field.dataset.discordMessage.split('.');
      field.value = messages[eventName][messageField];
    });
    button.disabled = false;
  } catch (erro) {
    console.error('Erro ao carregar as mensagens do Discord:', erro);
    mostraFeedback('Não foi possível carregar as mensagens do Discord.', 'erro', document.getElementById('feedbackTwitch'));
  }
}

document.getElementById('discordMessagesForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = document.getElementById('saveDiscordMessagesBtn');
  const messages = { liveStart: {}, liveEnd: {} };
  document.querySelectorAll('[data-discord-message]').forEach((field) => {
    const [eventName, messageField] = field.dataset.discordMessage.split('.');
    messages[eventName][messageField] = field.value;
  });
  button.disabled = true;

  try {
    await window.api.salvarMensagensDiscord(messages);
    mostraFeedback('Mensagens salvas. A alteração será usada no próximo anúncio.', 'sucesso', document.getElementById('feedbackTwitch'));
  } catch (erro) {
    console.error('Erro ao salvar as mensagens do Discord:', erro);
    mostraFeedback('Não foi possível salvar as mensagens. Confira os limites de caracteres.', 'erro', document.getElementById('feedbackTwitch'));
  } finally {
    button.disabled = false;
  }
});

// Abrir Modal de Logs
document.getElementById('abrirLogsBtn').addEventListener('click', async () => {
  try {
    // Mostra o modal
    document.getElementById('logsModal').style.display = 'flex';
    
    // Carrega a lista de logs
    const logs = await window.api.listarLogs();
    const logsList = document.getElementById('logsList');
    
    if (logs.length === 0) {
      logsList.innerHTML = '<p style="color: var(--muted); text-align: center; padding: 1rem;">Nenhum log encontrado</p>';
      return;
    }

    // Cria lista de logs clicáveis
    logsList.innerHTML = logs.map((log, index) => `
      <div style="
        padding: 0.8rem;
        margin-bottom: 0.5rem;
        background: rgba(0, 255, 170, 0.08);
        border: 1px solid rgba(0, 255, 170, 0.2);
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.2s ease;
        color: var(--accent);
        font-size: 0.85rem;
        font-weight: 600;
      " 
      onmouseover="this.style.background='rgba(0, 255, 170, 0.15)'; this.style.borderColor='rgba(0, 255, 170, 0.4)'"
      onmouseout="this.style.background='rgba(0, 255, 170, 0.08)'; this.style.borderColor='rgba(0, 255, 170, 0.2)'"
      onclick="carregarConteudoLog('${log.name}')">
        📄 ${log.name}<br>
        <span style="color: var(--muted); font-size: 0.75rem;">${log.created}</span>
      </div>
    `).join('');

    adicionaLog('Modal de logs aberto', 'info');
  } catch (erro) {
    console.error('Erro ao abrir logs:', erro);
    mostraFeedback('❌ Erro ao carregar logs', 'erro', document.getElementById('feedbackInicio'));
    adicionaLog('Erro ao carregar logs: ' + erro, 'error');
  }
});

// Função para carregar conteúdo de um log
async function carregarConteudoLog(filename) {
  try {
    const resultado = await window.api.lerLog(filename);
    const logsContent = document.getElementById('logsContent');
    logsContent.textContent = resultado.content;
  } catch (erro) {
    console.error('Erro ao ler log:', erro);
    document.getElementById('logsContent').textContent = '❌ Erro ao carregar o conteúdo do log: ' + erro;
  }


}

// Fechar Modal de Logs
document.getElementById('fecharLogsModal').addEventListener('click', () => {
  document.getElementById('logsModal').style.display = 'none';
});

// Fechar modal ao clicar fora
document.getElementById('logsModal').addEventListener('click', (e) => {
  if (e.target.id === 'logsModal') {
    document.getElementById('logsModal').style.display = 'none';
  }
});

function feedbackDaSecaoAtiva() {
  return document.querySelector('.section.active .feedback') || document.getElementById('feedbackInicio');
}

// Iniciar Bot
async function iniciarBot() {
  if (inicioBotEmAndamento) return;
  inicioBotEmAndamento = true;
  estadoBot = 'iniciando';
  atualizaStatusBadge();

  const botoesIniciar = [
    document.getElementById('iniciarBtn')
  ];
  botoesIniciar.forEach((botao) => { botao.disabled = true; });
  try {
    await window.api.iniciarBot();
    const status = await window.api.obterStatusBot();
    atualizarStatusBot(status);
    if (status.ativo) {
      const aguardandoTwitch = paginaTwitchPendente && !status.painelPronto;
      const mensagem = status.estado === 'erro'
        ? status.erro || 'Não foi possível autenticar os módulos ativos.'
        : status.estado === 'online'
          ? '✅ Bot iniciado com sucesso!'
          : aguardandoTwitch
            ? 'Bot iniciando. Aguardando o servidor da Twitch...'
            : 'Bot iniciando. Validando os módulos ativos...';
      const tipo = status.estado === 'erro' ? 'erro' : 'sucesso';
      mostraFeedback(mensagem, tipo, feedbackDaSecaoAtiva());
      adicionaLog(mensagem, status.estado === 'erro' ? 'error' : 'success');
    } else {
      mostraFeedback('❌ O processo do bot não permaneceu ativo.', 'erro', feedbackDaSecaoAtiva());
      adicionaLog('O processo do bot não permaneceu ativo', 'error');
    }
  } catch (erro) {
    paginaTwitchPendente = null;
    estadoBot = 'erro';
    atualizaStatusBadge();
    console.error('Erro ao iniciar bot:', erro);
    mostraFeedback('❌ Erro ao iniciar bot', 'erro', feedbackDaSecaoAtiva());
    adicionaLog('Erro ao iniciar bot: ' + erro, 'error');
  } finally {
    inicioBotEmAndamento = false;
    botoesIniciar.forEach((botao) => { botao.disabled = false; });
  }
}

document.getElementById('iniciarBtn').addEventListener('click', iniciarBot);

// Parar Bot
document.getElementById('pararBtn').addEventListener('click', async () => {
  try {
    await window.api.pararBot();
    const status = await window.api.obterStatusBot();
    atualizarStatusBot(status);
    mostraFeedback('✅ Bot parado com sucesso!', 'sucesso', feedbackDaSecaoAtiva());
    adicionaLog('Bot parado', 'info');
  } catch (erro) {
    console.error('Erro ao parar bot:', erro);
    mostraFeedback('❌ Erro ao parar bot', 'erro', feedbackDaSecaoAtiva());
    adicionaLog('Erro ao parar bot: ' + erro, 'error');
  }
});

// Abrir Página Web
document.getElementById('paginaWebBtn').addEventListener('click', async () => {
  try {
    await window.api.abrirLocalhost();
    mostraFeedback('🌐 Abrindo localhost:3000 no navegador...', 'sucesso', feedbackDaSecaoAtiva());
    adicionaLog('Painel local aberto no navegador padrão', 'info');
  } catch (erro) {
    console.error('Erro ao abrir localhost:', erro);
    mostraFeedback('❌ Erro ao abrir localhost', 'erro', feedbackDaSecaoAtiva());
  }
});

// Recarregar Dashboard
document.getElementById('recarregarBtn').addEventListener('click', () => {
  location.reload();
});

// Gerenciar Logs
document.getElementById('limparLogsBtn').addEventListener('click', () => {
  const chatLog = document.getElementById('chatLog');
  chatLog.innerHTML = '<div class="log-entry info">▸ Logs limpos</div>';
  mostraFeedback('✅ Logs limpos!', 'sucesso', document.getElementById('feedbackLogs'));
});

document.getElementById('pausarLogsBtn').addEventListener('click', function() {
  logsAtivos = !logsAtivos;
  this.textContent = logsAtivos ? '⏸️ Pausar' : '▶️ Retomar';
  const feedback = document.getElementById('feedbackLogs');
  mostraFeedback(logsAtivos ? '▶️ Logs retomados' : '⏸️ Logs pausados', 'sucesso', feedback);
});

// Função para adicionar logs
function adicionaLog(mensagem, tipo = 'info') {
  if (!logsAtivos) return;

  const chatLog = document.getElementById('chatLog');
  const entry = document.createElement('div');
  entry.className = `log-entry ${tipo}`;
  
  const agora = new Date().toLocaleTimeString('pt-BR');
  entry.textContent = `[${agora}] ▸ ${mensagem}`;
  
  chatLog.appendChild(entry);
  chatLog.scrollTop = chatLog.scrollHeight;

  // Atualiza último log
  document.getElementById('ultimoLog').textContent = agora;

  // Mantém apenas os últimos 100 logs
  const entries = chatLog.querySelectorAll('.log-entry');
  if (entries.length > 100) {
    entries[0].remove();
  }
}

// Atualiza o status badge
function atualizaStatusBadge() {
  const badge = document.getElementById('statusBadge');
  const labels = {
    offline: 'Desligado',
    iniciando: 'Iniciando',
    online: 'Online',
    erro: 'Erro'
  };
  badge.textContent = labels[estadoBot] || (botEmExecucao ? 'Iniciando' : 'Desligado');
  badge.classList.toggle('ativo', estadoBot === 'online');
  badge.classList.toggle('iniciando', estadoBot === 'iniciando');
  badge.classList.toggle('erro', estadoBot === 'erro');
}

// Função para mostrar feedback
function mostraFeedback(mensagem, tipo, elemento) {
  elemento.textContent = mensagem;
  elemento.className = `feedback ${tipo}`;
  elemento.style.display = 'block';

  setTimeout(() => {
    elemento.style.display = 'none';
  }, 4000);
}

// ====== SISTEMA DE CHAT ======

let chatAtivo = true;
let overlayAtivo = false;

// Listener para mensagens de chat em tempo real
if (window.api && typeof window.api.onChatMessage === 'function') {
  window.api.onChatMessage((data) => {
    console.log('MENSAGEM RECEBIDA NO DASHBOARD:', data);
    
    // Verifica se o chat não está pausado no Dashboard
    if (typeof chatAtivo !== 'undefined' && chatAtivo) {
      adicionaMensagemChat(data);
    }
  });
}
// Função para adicionar mensagem ao chat da dashboard
function adicionaMensagemChat(data) {
  const chatViewer = document.getElementById('chatViewer');
  if (!chatViewer) return;
  
  // Remove QUALQUER parágrafo de aviso ou estado vazio que esteja lá dentro
  const avisos = chatViewer.querySelectorAll('p');
  avisos.forEach(p => p.remove());
  
  // Remove a mensagem inicial padrão se ela ainda estiver lá
  const emptyMsg = chatViewer.querySelector('p');
  if (emptyMsg) {
    emptyMsg.remove();
  }
  
  const msgElement = document.createElement('div');
  msgElement.style.cssText = `
    background: rgba(0, 255, 170, 0.08);
    border-left: 3px solid #00ffaa;
    padding: 0.75rem;
    border-radius: 4px;
    font-size: 0.85rem;
    margin-bottom: 0.5rem;
    word-break: break-word;
  `;
  
  const time = new Date(data.timestamp || Date.now()).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  //const badge = (data.badge || ' ')
  const sourceName = (data.source || 'twitch').toUpperCase();
  const username = data.username || 'Usuário';
  const message = data.message || '';
  const color = data.color || '#00ffaa';

  msgElement.innerHTML = `
    <div style="color: ${color}; font-weight: 600; margin-bottom: 0.25rem;">
      <span>${username}</span>
      <span style="color: #999; font-size: 0.75rem; margin-left: 0.5rem;"> ${sourceName} • ${time} </span>
    </div>
    <div style="color: #fff; word-break: break-word;">${message}</div>
  `;
  
  chatViewer.appendChild(msgElement);
  
  // Rola o container pai do chat para baixo
  const container = chatViewer.parentElement;
  if (container) {
    container.scrollTop = container.scrollHeight;
  }
  
  // Limita as mensagens para não pesar
    if (chatViewer.children.length > 1000) {
    chatViewer.removeChild(chatViewer.firstChild);
  }
}

// Limpar chat
document.getElementById('limparChatBtn').addEventListener('click', () => {
  const chatViewer = document.getElementById('chatViewer');
  chatViewer.innerHTML = '<p style="color: var(--muted); text-align: center; padding: 2rem;">Chat limpo. Aguardando novas mensagens...</p>';
  mostraFeedback('✅ Chat limpo', 'sucesso', document.getElementById('feedbackChat'));
});

// Pausar/Retomar chat
document.getElementById('pausarChatBtn').addEventListener('click', function() {
  chatAtivo = !chatAtivo;
  this.textContent = chatAtivo ? '⏸️ Pausar' : '▶️ Retomar';
  this.style.background = chatAtivo ? 'var(--accent)' : '#ff6600';
  const status = chatAtivo ? 'Retomado' : 'Pausado';
  mostraFeedback(`✅ Chat ${status}`, 'sucesso', document.getElementById('feedbackChat'));
});

// Toggle Overlay
const overlayToggleBtn = document.getElementById('toggleOverlayBtn');

if (overlayToggleBtn) {
  overlayToggleBtn.addEventListener('click', async () => {
    try {
      overlayAtivo = !overlayAtivo;
      
      if (overlayAtivo) {
        await window.api.criarChatOverlay();
        overlayToggleBtn.textContent = 'Overlay: ON';
        overlayToggleBtn.style.background = 'rgba(0, 255, 170, 0.25)';
        overlayToggleBtn.style.color = '#00ffaa';
        overlayToggleBtn.style.borderColor = 'rgba(0, 255, 170, 0.5)';
        mostraFeedback('✅ Chat overlay ativado!', 'sucesso', document.getElementById('feedbackChat'));
        adicionaLog('Chat overlay criado', 'success');
      } else {
        await window.api.fecharChatOverlay();
        overlayToggleBtn.textContent = 'Overlay: OFF';
        overlayToggleBtn.style.background = 'rgba(255, 90, 90, 0.12)';
        overlayToggleBtn.style.color = '#ff5a5a';
        overlayToggleBtn.style.borderColor = 'rgba(255, 90, 90, 0.3)';
        mostraFeedback('✅ Chat overlay fechado', 'sucesso', document.getElementById('feedbackChat'));
        adicionaLog('Chat overlay fechado', 'info');
      }
    } catch (erro) {
      console.error('Erro ao alternar overlay:', erro);
      overlayAtivo = !overlayAtivo;
      overlayToggleBtn.textContent = overlayAtivo ? 'Overlay: ON' : 'Overlay: OFF';
      mostraFeedback('❌ Erro ao alternar overlay', 'erro', document.getElementById('feedbackChat'));
    }
  });
}
// Log inicial
adicionaLog('Dashboard carregado', 'info');
