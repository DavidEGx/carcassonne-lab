import { useEffect, useState } from "react";
import {
  currentDeviceProfile,
  isAppleTablet,
  isLikelyTablet,
  isStandalonePwa,
} from "./pwaInstall";
import "./TabletInstallPrompt.css";

const PROMOTION_STORAGE_KEY = "tablet-pwa-install-promotion-v1";
const PROMOTION_DELAY_MS = 2500;

type InstallChoice = {
  outcome: "accepted" | "dismissed";
  platform: string;
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
}

function promotionWasHandled() {
  try {
    return localStorage.getItem(PROMOTION_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function markPromotionHandled(result: "shown" | "dismissed" | "installed") {
  try {
    localStorage.setItem(PROMOTION_STORAGE_KEY, result);
  } catch {
    // Private browsing or disabled storage can make persistence unavailable.
  }
}

function TabletInstallPrompt() {
  const [profile] = useState(currentDeviceProfile);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isLikelyTablet(profile)) return;

    if (isStandalonePwa()) {
      markPromotionHandled("installed");
      return;
    }

    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      if (!promotionWasHandled()) {
        markPromotionHandled("shown");
        setVisible(true);
      }
    };
    const handleInstalled = () => {
      markPromotionHandled("installed");
      setVisible(false);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleInstallAvailable);
    window.addEventListener("appinstalled", handleInstalled);

    let promotionTimer: number | undefined;
    if (isAppleTablet(profile) && !promotionWasHandled()) {
      promotionTimer = window.setTimeout(() => {
        markPromotionHandled("shown");
        setVisible(true);
      }, PROMOTION_DELAY_MS);
    }

    return () => {
      if (promotionTimer !== undefined) window.clearTimeout(promotionTimer);
      window.removeEventListener("beforeinstallprompt", handleInstallAvailable);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, [profile]);

  if (!visible) return null;

  const dismiss = () => {
    markPromotionHandled("dismissed");
    setVisible(false);
  };

  const install = async () => {
    if (!installPrompt) {
      setShowInstructions(true);
      return;
    }

    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      markPromotionHandled("installed");
    } else {
      markPromotionHandled("dismissed");
    }
    setInstallPrompt(null);
    setVisible(false);
  };

  const appleTablet = isAppleTablet(profile);

  return (
    <aside
      aria-label="Use Carcassonne Lab in full screen"
      className="tablet-install-prompt"
      role="region"
    >
      <img src="/icons/icon-192.png" alt="" />
      <div className="tablet-install-copy">
        <strong>More room for the board</strong>
        {showInstructions ? (
          <p>
            {appleTablet
              ? "Tap Share in the browser toolbar, choose Add to Home Screen, then tap Add."
              : "Open the browser menu and choose Install app or Add to Home Screen."}
          </p>
        ) : (
          <p>
            Add Carcassonne Lab to your Home Screen to play without browser
            bars.
          </p>
        )}
        <div className="tablet-install-actions">
          {showInstructions ? (
            <button
              className="tablet-install-primary"
              onClick={dismiss}
              type="button"
            >
              Got it
            </button>
          ) : (
            <>
              <button
                className="tablet-install-primary"
                onClick={() => void install()}
                type="button"
              >
                Use full screen
              </button>
              <button
                className="tablet-install-dismiss"
                onClick={dismiss}
                type="button"
              >
                Not now
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

export default TabletInstallPrompt;
