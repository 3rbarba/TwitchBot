(() => {
  const form = document.getElementById('configForm');
  if (!form) return;

  function mostrarFeedbackConfiguracoes(mensagem, tipo) {
    const feedback = document.getElementById('feedbackConfiguracoes');
    feedback.textContent = mensagem;
    feedback.className = `feedback ${tipo}`;
    feedback.style.display = 'block';
    setTimeout(() => {
      feedback.style.display = 'none';
    }, 5000);
  }

  async function carregarConfigs() {
    try {
      const config = await window.api.carregarConfig();
      document.getElementById('botNameKick').value = config.BOT_NAME_KICK || config.botNameKick || '';
      document.getElementById('broadcasterNameKick').value = config.BROADCASTER_NAME_KICK || config.broadcasterNameKick || '';
      document.getElementById('secretKick').value = config.CLIENT_SECRET_KICK || config.secretKick || '';
      document.getElementById('clientidKick').value = config.CLIENT_ID_KICK || config.clientidKick || '';
      document.getElementById('NgrokAuthToken').value = config.NGROK_AUTHTOKEN || config.ngrok_authtoken || '';
      document.getElementById('NgrokURL').value = config.URL_WEBHOOK_KICK_NGROK || config.ngrok_webhook_kick_ngrok || '';
      document.getElementById('botName').value = config.BOT_NAME || config.botName || '';
      document.getElementById('broadcasterName').value = config.BROADCASTER_NAME || config.broadcasterName || '';
      document.getElementById('secret').value = config.CLIENT_SECRET || config.secret || '';
      document.getElementById('clientid').value = config.CLIENT_ID || config.clientid || '';
      document.getElementById('discordWebhook').value = config.URL_WEBHOOK_DISCORD || config.webhookUrl || '';
      document.getElementById('discordWebhookClip').value = config.URL_WEBHOOK_DISCORD_CLIP || config.webhookUrlClip || '';
    } catch (erro) {
      console.error('Erro ao carregar configurações:', erro);
      mostrarFeedbackConfiguracoes('❌ Erro ao carregar configurações.', 'erro');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const salvarButton = form.querySelector('[type="submit"]');
    const configAtualizada = {
      botNameKick: document.getElementById('botNameKick').value,
      broadcasterNameKick: document.getElementById('broadcasterNameKick').value,
      secretKick: document.getElementById('secretKick').value,
      clientidKick: document.getElementById('clientidKick').value,
      ngrok_authtoken: document.getElementById('NgrokAuthToken').value,
      ngrok_webhook_kick_ngrok: document.getElementById('NgrokURL').value,
      botName: document.getElementById('botName').value,
      broadcasterName: document.getElementById('broadcasterName').value,
      secret: document.getElementById('secret').value,
      clientid: document.getElementById('clientid').value,
      webhookUrl: document.getElementById('discordWebhook').value,
      webhookUrlClip: document.getElementById('discordWebhookClip').value
    };

    salvarButton.disabled = true;
    try {
      await window.api.salvarConfig(configAtualizada);
      mostrarFeedbackConfiguracoes('✅ Configurações salvas com sucesso!', 'sucesso');
      window.dispatchEvent(new Event('configuracoes:salvas'));
    } catch (erro) {
      console.error('Erro ao salvar configurações:', erro);
      mostrarFeedbackConfiguracoes('❌ Erro ao salvar configurações.', 'erro');
    } finally {
      salvarButton.disabled = false;
    }
  });

  document.getElementById('checkUpdatesBtn').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = 'Verificando...';
    try {
      const resultado = await window.api.verificarAtualizacoes();
      if (resultado.status === 'current') {
        mostrarFeedbackConfiguracoes('✅ O CHICKBOT já está atualizado.', 'sucesso');
      } else if (resultado.status === 'available') {
        mostrarFeedbackConfiguracoes('⬇️ Atualização encontrada. O download começará automaticamente.', 'sucesso');
      } else if (resultado.status === 'unsupported') {
        mostrarFeedbackConfiguracoes('A verificação está disponível na versão instalada para Windows.', 'erro');
      } else {
        mostrarFeedbackConfiguracoes(`❌ Não foi possível verificar atualizações: ${resultado.message}`, 'erro');
      }
    } catch (erro) {
      console.error('Erro ao verificar atualizações:', erro);
      mostrarFeedbackConfiguracoes('❌ Erro ao verificar atualizações.', 'erro');
    } finally {
      button.disabled = false;
      button.textContent = '🔄 Verificar atualizações';
    }
  });

  carregarConfigs();
})();