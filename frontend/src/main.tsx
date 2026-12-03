import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import "./meeples.css";
import App from "./App.jsx";
import RouteError from "./components/RouteError";
import GameProvider from "./state/GameContext";
import HelpProvider from "./state/HelpContext";
import SettingsProvider from "./state/SettingsContext";
import { createHashRouter, Navigate, replace, useLocation } from "react-router";
import { RouterProvider } from "react-router/dom";
import GameFactory from "./model/GameFactory.js";
import { getGame } from "./api/catalogApi";
import { getCatalogGamePath } from "./api/catalogGamePath";
import {
  CACHE_OPTIONAL_ASSETS_MESSAGE,
  waitForVisibleAssetsReady,
} from "./offlineCache";
import ReviewWorkspaceProvider from "./state/ReviewWorkspaceContext";
import { newGamePlayerSearch } from "./model/guestPlayers";

const router = createHashRouter([
  {
    path: "/",
    errorElement: <RouteError />,
    element: <NewGameRedirect />,
  },
  {
    path: "/catalog/:gameId",
    errorElement: <RouteError />,
    loader: async ({ params }) => {
      if (!params.gameId) throw new Error("Missing catalog game ID");

      const game = await getGame(params.gameId);
      return replace(getCatalogGamePath(game));
    },
  },
  {
    path: "/:version/:position/:stackStr/",
    errorElement: <RouteError />,
    element: (
      <SettingsProvider>
        <HelpProvider>
          <GameProvider>
            <ReviewWorkspaceProvider>
              <App></App>
            </ReviewWorkspaceProvider>
          </GameProvider>
        </HelpProvider>
      </SettingsProvider>
    ),
  },
  {
    path: "/:version/:position/:stackStr/:gameStr",
    errorElement: <RouteError />,
    element: (
      <SettingsProvider>
        <HelpProvider>
          <GameProvider>
            <ReviewWorkspaceProvider>
              <App></App>
            </ReviewWorkspaceProvider>
          </GameProvider>
        </HelpProvider>
      </SettingsProvider>
    ),
  },
]);

function NewGameRedirect() {
  const location = useLocation();
  const [game] = useState(() => GameFactory.create());
  const playerNames = game.players.map(({ name }) => name) as [string, string];
  const playerColors = game.players.map(({ colorCode }) => colorCode) as [
    string,
    string,
  ];

  return (
    <Navigate
      to={{
        pathname: GameFactory.serialize(game),
        search: newGamePlayerSearch(playerNames, playerColors, location.search),
      }}
      replace
    />
  );
}

const visibleAssetsReady = waitForVisibleAssetsReady();
const rootElement = document.getElementById("root");
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <RouterProvider router={router} />
    </React.StrictMode>,
  );
}

function waitForWindowLoad() {
  if (document.readyState === "complete") {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    window.addEventListener("load", () => resolve(), { once: true });
  });
}

async function waitForCurrentServiceWorker(
  registration: ServiceWorkerRegistration,
) {
  const pendingWorker = registration.installing ?? registration.waiting;
  if (!pendingWorker) {
    return (
      registration.active ??
      (await navigator.serviceWorker.ready).active ??
      navigator.serviceWorker.controller
    );
  }

  if (pendingWorker.state === "activated") {
    return pendingWorker;
  }

  return new Promise<ServiceWorker | null>((resolve) => {
    const finish = () => {
      if (pendingWorker.state === "activated") {
        pendingWorker.removeEventListener("statechange", finish);
        resolve(pendingWorker);
      } else if (pendingWorker.state === "redundant") {
        pendingWorker.removeEventListener("statechange", finish);
        resolve(
          registration.active ?? navigator.serviceWorker.controller ?? null,
        );
      }
    };

    pendingWorker.addEventListener("statechange", finish);
  });
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void (async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter(
          (registration) => new URL(registration.scope).pathname === "/app/",
        )
        .map((registration) => registration.unregister()),
    );
    const registrationPromise = navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    const [registration] = await Promise.all([
      registrationPromise,
      waitForWindowLoad(),
      visibleAssetsReady,
    ]);
    const worker = await waitForCurrentServiceWorker(registration);
    if (worker) {
      worker.postMessage({ type: CACHE_OPTIONAL_ASSETS_MESSAGE });
    }
  })();
}
