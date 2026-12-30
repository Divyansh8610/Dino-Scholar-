import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { ThemeMode } from '../types';

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function configureNativeStatusBar(theme: ThemeMode): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    if (theme === 'dark') {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#0F1117' });
    } else {
      await StatusBar.setStyle({ style: Style.Light });
      await StatusBar.setBackgroundColor({ color: '#FFFFFF' });
    }
  } catch {
    // Ignore on platforms/versions where status bar control is unsupported.
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if splash screen already hidden.
  }
}

export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!isNativeApp()) return () => undefined;

  let handlePromise: Promise<{ remove: () => Promise<void> }> | null = null;
  try {
    handlePromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      const handled = onBack();
      if (!handled && !canGoBack) {
        void CapApp.exitApp();
      } else if (!handled && canGoBack) {
        window.history.back();
      }
    });
  } catch {
    return () => undefined;
  }

  return () => {
    if (!handlePromise) return;
    void handlePromise.then((h) => h.remove()).catch(() => undefined);
  };
}
