import { callApi } from './api.js';

export const readUser = async () => (await callApi('/api/account/me')).user;

export async function logOut() {
  await callApi('/api/account/logout');
  location.href = 'index.html';
}
