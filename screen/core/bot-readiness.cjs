function getUnreadyNetworks(networks, authenticatedNetworks) {
  if (!networks || typeof networks !== 'object' || Array.isArray(networks)) {
    throw new TypeError('As redes configuradas devem conter um objeto.')
  }
  if (!authenticatedNetworks || typeof authenticatedNetworks !== 'object' || Array.isArray(authenticatedNetworks)) {
    throw new TypeError('O estado de autenticação das redes deve conter um objeto.')
  }

  return Object.entries(networks)
    .filter(([network, enabled]) => enabled === true && authenticatedNetworks[network] !== true)
    .map(([network]) => network)
}

module.exports = { getUnreadyNetworks }