const fs = require('node:fs')
const path = require('node:path')

function copyFileIfMissing(sourcePath, destinationPath) {
  if (!fs.existsSync(sourcePath)) return

  fs.mkdirSync(path.dirname(destinationPath), { recursive: true })
  try {
    fs.copyFileSync(sourcePath, destinationPath, fs.constants.COPYFILE_EXCL)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
}

function copyDirectoryIfMissing(sourcePath, destinationPath) {
  if (!fs.existsSync(sourcePath)) return

  fs.mkdirSync(destinationPath, { recursive: true })
  for (const entry of fs.readdirSync(sourcePath, { withFileTypes: true })) {
    const sourceEntry = path.join(sourcePath, entry.name)
    const destinationEntry = path.join(destinationPath, entry.name)
    if (entry.isDirectory()) {
      copyDirectoryIfMissing(sourceEntry, destinationEntry)
    } else if (entry.isFile()) {
      copyFileIfMissing(sourceEntry, destinationEntry)
    }
  }
}

function migrateLegacyUserData(legacyRoot, userDataDirectory, legacyWorkingDirectory = legacyRoot) {
  fs.mkdirSync(userDataDirectory, { recursive: true })
  const migrationMarker = path.join(userDataDirectory, '.legacy-user-data-migrated-v1')
  if (fs.existsSync(migrationMarker)) return

  copyFileIfMissing(path.join(legacyRoot, '.env'), path.join(userDataDirectory, '.env'))
  copyFileIfMissing(path.join(legacyRoot, 'bot.config'), path.join(userDataDirectory, 'bot.config'))
  copyFileIfMissing(
    path.join(legacyRoot, 'data', 'modules.json'),
    path.join(userDataDirectory, 'modules.json')
  )
  copyDirectoryIfMissing(path.join(legacyRoot, 'data'), path.join(userDataDirectory, 'data'))
  const legacyLogDirectories = new Set([
    path.join(legacyRoot, 'logs'),
    path.join(legacyWorkingDirectory, 'logs')
  ].map(directory => path.resolve(directory)))
  for (const directory of legacyLogDirectories) {
    copyDirectoryIfMissing(directory, path.join(userDataDirectory, 'logs'))
  }
  fs.writeFileSync(migrationMarker, '')
}

module.exports = { migrateLegacyUserData }
