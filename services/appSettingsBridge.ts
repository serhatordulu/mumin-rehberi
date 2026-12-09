import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeLocationPermissionResult {
  status: 'granted' | 'prompt' | 'denied';
  fine: boolean;
  coarse: boolean;
  servicesEnabled: boolean;
}

interface AppSettingsPluginInterface {
  openNotificationSettings(): Promise<{ opened: boolean }>;
  openAppPermissionsSettings(): Promise<{ opened: boolean }>;
  openLocationSettings(): Promise<{ opened: boolean }>;
  checkLocationPermission(): Promise<NativeLocationPermissionResult>;
  requestLocationPermission(): Promise<NativeLocationPermissionResult>;
}

const AppSettings = registerPlugin<AppSettingsPluginInterface>('AppSettings');

export const checkNativeLocationPermission = async (): Promise<NativeLocationPermissionResult | null> => {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return null;
  }
  try {
    return await AppSettings.checkLocationPermission();
  } catch {
    return null;
  }
};

export const requestNativeLocationPermission = async (): Promise<NativeLocationPermissionResult | null> => {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return null;
  }
  try {
    return await AppSettings.requestLocationPermission();
  } catch {
    return null;
  }
};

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
