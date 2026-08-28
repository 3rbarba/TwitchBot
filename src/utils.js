import { refreshToken } from './auth.js';
import { readTokenFromFile } from './files.js';

let clientId = process.env.CLIENT_ID;
const url = 'https://api.twitch.tv/helix/users';

export async function getStreamerByName(streamer) {
  const login = typeof streamer === 'string' ? streamer.trim().toLowerCase() : '';
  if (!login || !/^[a-z0-9_]+$/.test(login)) {
    return null;
  }

  const params = new URLSearchParams({
    login,
  });
  const response = await fetch(`${url}?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Authorization': 'Bearer ' + readTokenFromFile('access_token'),
      'Client-Id': clientId
    }
  });

  if (response.status === 404) {
    return null;
  }

  if (response.status === 401) {
    await refreshToken();
  }

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Falha ao buscar streamer: ${response.status} ${response.statusText}${details ? ` - ${details}` : ''}`);
  }
  const responseData = await response.text();
  const data = JSON.parse(responseData)
  return data.data[0] || null;
}
