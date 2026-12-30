import {
  deleteToken,
  getMessaging,
  getToken,
  onMessage,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import notifee, { AndroidImportance } from 'react-native-notify-kit';
import { registerDevice, removeDevice } from './api/devices';
import { showBanner } from './components/InAppBanner';

/** The token the server has for the signed-in user. */
let registered: string | null = null;

/**
 * Asks to show notifications and shows pushes that arrive while the app is
 * open. Returns a function that stops listening.
 */
export function setUpPush() {
  try {
    // Android 13+ and iOS show nothing until the user allows it.
    notifee
      // Otherwise the reminder library takes iOS push taps from Firebase.
      .setNotificationConfig({ ios: { handleRemoteNotifications: false } })
      .then(() =>
        // Android only pops up a push from a high importance channel. The
        // manifest names this one, and a channel's importance cannot be raised
        // later, so change the id if it ever needs to differ.
        notifee.createChannel({
          id: 'high_importance_channel',
          name: 'Important notifications',
          importance: AndroidImportance.HIGH,
        }),
      )
      .then(() => notifee.requestPermission())
      .catch(error => console.log('Notification permission:', String(error)));

    const messaging = getMessaging();
    // The system only shows a push by itself when the app is in the background.
    // A tap on a push only opens the app, which the system does by itself.
    return onMessage(messaging, async ({ notification }) => {
      if (notification) {
        showBanner(notification);
      }
    });
  } catch (error) {
    console.log('Push messages not available:', String(error));
    return () => {};
  }
}

/** On iOS Apple's own token can arrive a while after launch, so this retries. */
async function pushToken(attempt = 1): Promise<string> {
  try {
    return await getToken(getMessaging());
  } catch (error) {
    if (attempt >= 10) {
      throw error;
    }
    await new Promise<void>(resolve => setTimeout(() => resolve(), 3000));
    return pushToken(attempt + 1);
  }
}

/** While someone is signed in: gives the server this phone's token. */
export function keepDeviceRegistered() {
  let active = true;
  const register = (token: string) => {
    if (!active) {
      return;
    }
    // For test messages from the Firebase console.
    if (__DEV__) {
      console.log('FCM token:', token);
    }
    registered = token;
    // A failure is tried again at the next launch.
    registerDevice(token).catch(error =>
      console.log('Device not registered:', String(error)),
    );
  };
  let stop = () => {};
  try {
    pushToken()
      .then(register)
      .catch(error => console.log('FCM token not available:', String(error)));
    stop = onTokenRefresh(getMessaging(), register);
  } catch (error) {
    console.log('Push messages not available:', String(error));
  }
  return () => {
    active = false;
    stop();
  };
}

/**
 * Stops pushes to this phone. Call it while the login still works, so the
 * server can be told; dropping the token covers the times it cannot.
 */
export function forgetDevice() {
  if (!registered) {
    return;
  }
  removeDevice(registered).catch(() => {});
  registered = null;
  deleteToken(getMessaging()).catch(() => {});
}
