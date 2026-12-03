import { useContext, useEffect } from "react";
import { signalVisibleAssetsReady } from "../offlineCache";
import { SettingsContext } from "../state/SettingsContext";

function ThemeSelector({ children }: { children: React.ReactNode }) {
  const { settings } = useContext(SettingsContext);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.style.colorScheme = settings.theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        settings.theme === "dark" ? "#202321" : "#f4f4ee",
      );
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.dataset.artFilter = settings.art_filter;
  }, [settings.art_filter]);

  useEffect(() => {
    signalVisibleAssetsReady();
  }, []);

  return <>{children}</>;
}

export default ThemeSelector;
