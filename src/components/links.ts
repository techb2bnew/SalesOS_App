import { Linking } from 'react-native';
import { showMessage } from './ConfirmDialog';

export const isWebUrl = (url: string | null | undefined): url is string =>
  !!url && /^https?:\/\//i.test(url);

/** People often type a website without "https://". */
export const webUrl = (address: string) =>
  isWebUrl(address) ? address : `https://${address}`;

export const openUrl = (url: string) =>
  Linking.openURL(url).catch(() => showMessage('Could not open the link', url));
