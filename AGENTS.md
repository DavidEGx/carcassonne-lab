# Repository Guidelines

These instructions apply throughout the repository.

## Versioning

- Do not bump the application version automatically when changing code.
- Bump the version only when the user explicitly asks to "bump version" or otherwise clearly requests a version change.
- When requested, follow Semantic Versioning (`MAJOR.MINOR.PATCH`): increment `MAJOR` for incompatible or breaking changes, `MINOR` for backward-compatible functionality, and `PATCH` for backward-compatible fixes or internal changes.
- Keep requested version changes synchronized across the root, frontend, backend, and shared `package.json` files and the corresponding entries in `package-lock.json`.

## Validation

- Balance correctness with speed and token cost. By default, run only the minimum quick, targeted validation useful for the files and behavior changed, and skip validation when no quick check would add meaningful confidence.
- Quick validation may include a diff/consistency check, formatting the changed files, a focused type or lint check, or a directly relevant targeted test. Do not automatically run full test suites, repository-wide lint or type checks, production builds, browser matrices, cache audits, or offline audits.
- Run the appropriate full project checks when the user explicitly asks to "run checks", "run full checks", or otherwise clearly requests comprehensive validation. This may include formatting, linting, type checking, tests, a production build, and relevant browser, performance, caching, or offline checks.
- A request may combine actions, such as "run checks and bump version"; perform both requested actions.
- If a quick check fails, investigate with focused diagnostics needed to understand or fix that failure, while avoiding unrelated full checks unless the user requests them.

## Performance

- Treat excellent frontend and backend performance as a core product requirement, not an optional optimization.
- Keep the critical rendering path, JavaScript work, API payloads, backend processing, and database queries as small and efficient as practical.
- Avoid changes that introduce unnecessary startup work, repeated requests, excessive bundle growth, or avoidable latency.
- During user-requested full checks of performance-sensitive changes, verify both an empty-cache load and a warm-cache load when practical.

## Loading and caching

- Make the application render and become interactive as quickly as possible.
- Prioritize only the resources required for the current visible page and its essential interactions.
- After the essential page experience is ready, download and cache the remaining application-owned resources in the background so later screens and actions are fast.
- Background loading must not compete with or delay critical network, CPU, rendering, or interaction work.
- Reuse versioned cached resources and avoid downloading unchanged resources again.

## Offline operation

- The installed or previously loaded application must remain fully usable without an internet connection.
- Keep all resources required for core operation locally hosted and available through the application's offline cache. Do not add runtime dependencies on third-party CDNs or external asset hosts for core functionality.
- Design network-dependent features to fail gracefully while offline without breaking the rest of the application.
- Preserve service-worker, cache-invalidation, and offline-fallback behavior whenever changing assets, routing, loading, or deployment configuration; test it as part of user-requested full checks when relevant.

## Responsive and input support

- The application must work correctly on mobile phones, tablets, laptops, and large desktop screens.
- Support touch, stylus, mouse, and keyboard interaction where applicable. Do not make essential behavior depend on hover.
- Prevent clipped controls, unusable spacing, accidental horizontal scrolling, and inaccessible content across representative viewport sizes and orientations.
- During user-requested full checks of user-interface changes, validate representative mobile, tablet, and large-screen dimensions.
