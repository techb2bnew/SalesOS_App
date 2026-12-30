import { Platform } from 'react-native';
import { request } from './client';

/** Sends pushes for the signed-in user to this phone. Safe to repeat. */
export const registerDevice = (token: string) =>
  request<unknown>('/api/v1/devices', {
    method: 'POST',
    body: { token, platform: Platform.OS },
  });

export const removeDevice = (token: string) =>
  request<unknown>('/api/v1/devices', { method: 'DELETE', body: { token } });
