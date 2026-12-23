const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const { createDiscordMessageStore, renderDiscordMessage } = require('./discord-message-store.cjs')

function createStoreForTest(t) {
  const directory = fs.mkdtempSync(path.join(__dirname, '.discord-message-store-test-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  return createDiscordMessageStore(path.join(directory, 'messages.json'))
}

test('cria e persiste os modelos padrão das notificações de live', (t) => {
  const store = createStoreForTest(t)
  const defaults = store.read()

  assert.equal(defaults.liveStart.title, '** A LIVE DE {streamer} COMEÇOU **')
  assert.equal(defaults.liveEnd.footer, 'AINDA DA TEMPO DE SEGUIR')
  assert.deepEqual(JSON.parse(fs.readFileSync(store.filePath, 'utf8')), defaults)
})

test('salva mensagens personalizadas e carrega as mesmas após reabrir o store', (t) => {
  const store = createStoreForTest(t)
  const messages = store.read()
  messages.liveStart.description = 'A live de {streamer} começou!'
  messages.liveEnd.content = 'Até a próxima!'

  store.save(messages)

  const reopenedStore = createDiscordMessageStore(store.filePath)
  assert.equal(reopenedStore.read().liveStart.description, 'A live de {streamer} começou!')
  assert.equal(reopenedStore.read().liveEnd.content, 'Até a próxima!')
})

test('recusa campos inválidos ou acima dos limites do Discord', (t) => {
  const store = createStoreForTest(t)
  const messages = store.read()

  assert.throws(() => store.save({ ...messages, liveStart: { ...messages.liveStart, title: 42 } }), /deve ser um texto/)
  assert.throws(() => store.save({ ...messages, liveEnd: { ...messages.liveEnd, content: 'a'.repeat(2001) } }), /excede o limite/)
  assert.throws(() => store.save({
    ...messages,
    liveEnd: { ...messages.liveEnd, description: 'a'.repeat(4096), footer: 'b'.repeat(2048) }
  }), /limite combinado do embed/)
})

test('substitui todas as ocorrências do marcador do streamer', () => {
  assert.equal(renderDiscordMessage('{streamer} entrou ao vivo, {streamer}!', 'Canal'), 'Canal entrou ao vivo, Canal!')
})