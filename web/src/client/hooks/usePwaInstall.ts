import { useCallback, useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export type BrowserKind =
  | "chromium"
  | "firefox-android"
  | "firefox-desktop"
  | "safari-ios"
  | "other";

export interface PwaInstallState {
  browser: BrowserKind;
  isInstalled: boolean;
  canNativePrompt: boolean;
  bannerDismissed: boolean;
  guideOpen: boolean;
  openGuide: () => void;
  closeGuide: () => void;
  dismissBanner: () => void;
  triggerInstall: () => Promise<"accepted" | "dismissed" | "guide">;
}

const DISMISS_KEY = "techniwhen_install_banner_dismissed_v2";

function detectBrowser(): BrowserKind {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  const isAndroid = /Android/i.test(ua);
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isFirefox = /Firefox|FxiOS/i.test(ua);

  if (isFirefox) {
    return isAndroid ? "firefox-android" : "firefox-desktop";
  }
  if (isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS/i.test(ua)) {
    return "safari-ios";
  }
  if (/Chrome|Chromium|Edg|Brave|OPR/i.test(ua)) {
    return "chromium";
  }
  return "other";
}

function checkIsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  // Running inside the Android APK counts as installed
  if (window.TechniNative) return true;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function usePwaInstall(): PwaInstallState {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => checkIsStandalone());
  const [guideOpen, setGuideOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  const browser = detectBrowser();

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };
    mediaQuery.addEventListener?.("change", handleModeChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      mediaQuery.removeEventListener?.("change", handleModeChange);
    };
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  }, []);

  const triggerInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "guide"> => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setIsInstalled(true);
        return "accepted";
      }
      return "dismissed";
    }
    setGuideOpen(true);
    return "guide";
  }, [deferredPrompt]);

  return {
    browser,
    isInstalled,
    canNativePrompt: deferredPrompt !== null,
    bannerDismissed,
    guideOpen,
    openGuide: () => setGuideOpen(true),
    closeGuide: () => setGuideOpen(false),
    dismissBanner,
    triggerInstall,
  };
}
