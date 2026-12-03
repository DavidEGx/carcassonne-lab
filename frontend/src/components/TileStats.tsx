import { Fragment, useContext, useId, useMemo, useState } from "react";
import type { GameDocument } from "../model/GameDocument";
import type Tile from "../model/Tile/Tile";
import { tileDrawStats, tileStatGroups } from "../model/tileDrawStats";
import { SettingsContext } from "../state/SettingsContext";
import "./TileStats.css";

const LUCK_DIFFERENCE_LIMIT = 20;

export default function TileStats({
  document,
  position,
}: {
  document: GameDocument;
  position: number;
}) {
  const { settings } = useContext(SettingsContext);
  const [expanded, setExpanded] = useState<string[]>([]);
  const id = useId();
  const stats = useMemo(
    () => tileDrawStats(document, position),
    [document, position],
  );
  const art = (tile: Tile) => (
    <span
      aria-hidden="true"
      className={`tile tile-stats-art tile${tile.id} ${settings.art_style}`}
      key={tile.type}
    />
  );
  const hasDiscards = stats.discarded.some((count) => count > 0);
  const luckDifference = Number(
    ((stats.luckPoints[0] ?? 0) - (stats.luckPoints[1] ?? 0)).toFixed(2),
  );
  const luckLeader = document.players[luckDifference > 0 ? 0 : 1];
  const luckMarker =
    50 - 50 * Math.max(-1, Math.min(1, luckDifference / LUCK_DIFFERENCE_LIMIT));
  const luckLeadLabel =
    luckDifference === 0
      ? "Even"
      : `${luckLeader.name} leads by ${Math.abs(luckDifference).toFixed(2)}`;

  return (
    <section className="tile-stats" aria-label="Tiles stats">
      <div
        className="tile-stats-scroll"
        role="region"
        aria-label="Tile counts by player"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Tile group</th>
              {document.players.map((player, index) => (
                <th scope="col" key={index}>
                  <span className="tile-stats-player">
                    <i
                      aria-hidden="true"
                      style={{
                        background: `var(--${player.color}-player-color, ${player.color})`,
                      }}
                    />
                    <span title={player.name}>{player.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          {tileStatGroups.map((group) => {
            const isExpanded = expanded.includes(group.id);
            return (
              <Fragment key={group.id}>
                <tbody>
                  <tr>
                    <th scope="row">
                      <button
                        type="button"
                        className="tile-stats-group"
                        aria-expanded={isExpanded}
                        aria-controls={`${id}-${group.id}`}
                        onClick={() =>
                          setExpanded((current) =>
                            isExpanded
                              ? current.filter((value) => value !== group.id)
                              : [...current, group.id],
                          )
                        }
                      >
                        <span className="tile-stats-group-label">
                          <span aria-hidden="true">
                            {isExpanded ? "▾" : "▸"}
                          </span>
                          {group.label}
                        </span>
                        <span className="tile-stats-preview">
                          {group.tiles.slice(0, 3).map(art)}
                          {group.tiles.length > 3 && (
                            <small>+{group.tiles.length - 3}</small>
                          )}
                        </span>
                      </button>
                    </th>
                    {document.players.map((_, player) => (
                      <td key={player}>
                        {group.types.reduce(
                          (sum, type) => sum + stats.types[type][player],
                          0,
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
                <tbody
                  id={`${id}-${group.id}`}
                  hidden={!isExpanded}
                  className="tile-stats-details"
                >
                  {isExpanded &&
                    group.tiles.map((tile) => (
                      <tr key={tile.type}>
                        <th scope="row">
                          <span className="tile-stats-type">
                            {art(tile)}
                            <span className="tile-stats-sr-only">
                              {group.label}, tile {tile.id}
                              {tile.shield ? ", with shield" : ""}.
                            </span>
                          </span>
                        </th>
                        {document.players.map((_, player) => (
                          <td key={player}>{stats.types[tile.type][player]}</td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </Fragment>
            );
          })}
          <tfoot>
            <tr>
              <th scope="row">
                <span aria-hidden="true">🛡️</span> Shields
              </th>
              {stats.shields.map((count, index) => (
                <td key={index}>{count}</td>
              ))}
            </tr>
            <tr className="tile-luck-row">
              <th scope="row">
                <span aria-hidden="true">🍀</span> Luck meter
              </th>
              {document.players.length === 2 ? (
                <td colSpan={2}>
                  <div
                    className="tile-luck-balance"
                    role="img"
                    aria-label={`${document.players[0].name}: ${stats.luckPoints[0].toFixed(2)} luck points. ${document.players[1].name}: ${stats.luckPoints[1].toFixed(2)} luck points. ${luckLeadLabel}.`}
                  >
                    <div className="tile-luck-meter" aria-hidden="true">
                      <span
                        style={{
                          left: `${Math.min(50, luckMarker)}%`,
                          width: `${Math.abs(luckMarker - 50)}%`,
                          background:
                            luckDifference === 0
                              ? "var(--muted-text)"
                              : `var(--${luckLeader.color}-player-color, ${luckLeader.color})`,
                        }}
                      />
                      <strong className="tile-luck-difference">
                        +{Math.abs(luckDifference).toFixed(2)}
                      </strong>
                    </div>
                  </div>
                </td>
              ) : (
                document.players.map((player, index) => (
                  <td key={index}>
                    <div
                      className="tile-luck-meter tile-luck-player-meter"
                      role="img"
                      aria-label={`${player.name}: ${stats.luckPoints[index].toFixed(2)} luck points`}
                    >
                      <span
                        style={{
                          left: 0,
                          width: `${(stats.luckPoints[index] / Math.max(1, ...stats.luckPoints)) * 100}%`,
                          background: `var(--${player.color}-player-color, ${player.color})`,
                        }}
                      />
                    </div>
                  </td>
                ))
              )}
            </tr>
            {hasDiscards && (
              <tr>
                <th scope="row">Discarded draws</th>
                {stats.discarded.map((count, index) => (
                  <td key={index}>{count}</td>
                ))}
              </tr>
            )}
          </tfoot>
        </table>
      </div>
    </section>
  );
}
