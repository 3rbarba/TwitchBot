const fs = require('node:fs')
const path = require('node:path')

function resetSettingsFiles(userDataDirectory, moduleStore) {
  if (typeof userDataDirectory !== 'string' || userDataDirectory.length === 0) {
    throw new TypeError('O diretório de dados do usuário é obrigatório.')
  }
  if (!moduleStore || typeof moduleStore.reset !== 'function') {
    throw new TypeError('O armazenamento de módulos deve oferecer redefinição.')
  }

  const dataDirectory = path.join(userDataDirectory, 'data')
  fs.mkdirSync(dataDirectory, { recursive: true })
  fs.writeFileSync(path.join(userDataDirectory, 'bot.config'), '', 'utf8')

  for (const filename of ['token.json', 'tokenkick.json', 'code.json']) {
    fs.writeFileSync(path.join(dataDirectory, filename), '{}\n', 'utf8')
  }

  const moduleSettings = moduleStore.reset()
  fs.writeFileSync(
    path.join(dataDirectory, 'modules.json'),
    `${JSON.stringify(moduleSettings, null, 2)}\n`,
    'utf8'
  )
}

module.exports = { resetSettingsFiles }