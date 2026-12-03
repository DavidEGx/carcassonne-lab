export function tournamentIconPath(icon: string | null) {
  const filename = icon?.trim();
  return filename ? `/tournament-icons/${encodeURIComponent(filename)}` : null;
}
