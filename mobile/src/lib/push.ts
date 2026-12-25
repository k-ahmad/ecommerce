import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api } from '@/lib/api';

const TOKEN_KEY = 'ns_push_token';

// Show notifications even while the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Asks for permission, gets the Expo push token and sends it to our server. Never throws. */
export async function enablePush(): Promise<void> {
  try {
    if (!Device.isDevice) return; // emulators cannot receive push
    if ((await AsyncStorage.getItem('ns_push_enabled')) === 'off') return; // turned off in Settings

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'NovaStore',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#a3e635',
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);

    await api('/push/register', { method: 'POST', body: { token } });
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Expo Go or no Google services: notifications are simply not available
  }
}

/** Called on logout so this phone stops getting the previous user's notifications. */
export async function disablePush(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
      await api('/push/register', { method: 'DELETE', body: { token } });
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}
