import { Capacitor, registerPlugin } from '@capacitor/core';

interface AppSettingsPluginInterface {
  openNotificationSettings(): Promise<{ opened: boolean }>;
  openAppPermissionsSettings(): Promise<{ opened: boolean }>;
  openLocationSettings(): Promise<{ opened: boolean }>;
}

const AppSettings = registerPlugin<AppSettingsPluginInterface>('AppSettings');

export const openAppNotificationSettings = async (): Promise<boolean> => {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return false;
  }
  try {
    const res = await AppSettings.openNotificationSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
};

export const openAppPermissionsSettings = async (): Promise<boolean> => {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return false;
  }
  try {
    const res = await AppSettings.openAppPermissionsSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
};

export const openDeviceLocationSettings = async (): Promise<boolean> => {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return false;
  }
  try {
    const res = await AppSettings.openLocationSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
};
