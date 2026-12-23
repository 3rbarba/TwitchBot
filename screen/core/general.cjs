module.exports = {startBot, stopBot, getBotStatus}
import { getAuth } from '../..src/auth.js'

function startBot() {
  getAuth()
}