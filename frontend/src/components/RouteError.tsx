import { Link, useRouteError } from "react-router";
import GameLoadError from "../model/GameLoadError";

function RouteError() {
  const error = useRouteError();
  const message =
    error instanceof Error ? error.message : "Unable to load game";
  const code = error instanceof GameLoadError ? error.code : null;

  return (
    <main className="route-error">
      <h1>Unable to load this game</h1>
      {code && <p>Error code: {code}</p>}
      <p>{message}</p>
      <Link to="/">Start a new game</Link>
    </main>
  );
}

export default RouteError;
