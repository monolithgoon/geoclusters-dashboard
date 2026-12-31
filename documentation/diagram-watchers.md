# Diagram watcher setup and reference

The PowerShell watchers use GitHub Copilot CLI to create and maintain Mermaid diagrams from source files. They pass prompts directly to Copilot and do not create prompt files.

See the [frontend diagram page](/docs/diagrams/frontend.html) and [backend diagram page](/docs/diagrams/backend.html) for rendered output and controller narratives. Runtime diagrams must remain before architecture diagrams in combined documentation.

## Requirements

- Windows PowerShell
- GitHub Copilot CLI installed and authenticated as the `copilot` command
- Project dependencies installed (`npm install`) for the dependency-graph watchers, including `concurrently` and `@babel/parser`

## Run the client map watchers

From the project root, run:

```powershell
npm run diagram:watch
```

This starts five watchers concurrently:

<!-- DIAGRAM_WATCHER_CLIENT_TABLE_START -->
| npm script | Watches | Writes |
| --- | --- | --- |
| `diagram:watch:maps-runtime` | `server/public/src/__js/features/geoclusters-map/maps/map-controller.js` and its local imports | `server/public/diagrams/maps-controller-runtime.mmd` |
| `diagram:watch:maps-architecture` | `server/public/src/__js/features/geoclusters-map/maps/map-controller.js` and its local imports | `server/public/diagrams/maps-controller-architecture.mmd` |
| `diagram:watch:dom-architecture` | `server/public/src/__js/features/geoclusters-map/controllers/dom-controller.js` and its local imports | `server/public/diagrams/dom-controller-architecture.mmd` |
| `diagram:watch:dom-runtime` | `server/public/src/__js/features/geoclusters-map/controllers/dom-controller.js` and its local imports | `server/public/diagrams/dom-controller-runtime.mmd` |
| `diagram:watch:dom-runtime-overview` | `server/public/diagrams/dom-controller-runtime.mmd` and `server/public/src/__js/features/geoclusters-map/controllers/dom-controller.js` and its local imports | `server/public/diagrams/dom-controller-runtime-overview.mmd` |
<!-- DIAGRAM_WATCHER_CLIENT_TABLE_END -->

The first four watchers generate their diagrams on startup and update them after changes to the entry file or its local imported dependencies, using a 1.2-second debounce. They track dependencies under `server/public/src`; relative imports are followed recursively. Imports outside that tree are reported rather than silently ignored.

The overview watcher starts only when its detailed runtime diagram exists. It updates when that diagram or a DOM controller dependency changes, with a 3-second debounce.

## Run the view-controller watcher

The view-controller watcher is separate from `diagram:watch`:

```powershell
npm run diagram:watch:view-controller
```

It generates three diagrams on startup and updates them when `server/controllers/view-controller.js` changes (1.2-second debounce):

<!-- DIAGRAM_WATCHER_VIEW_TABLE_START -->
| Diagram | Output |
| --- | --- |
| Runtime overview | `documentation/mermaid/flowchart/runtime/view-controller-overview.mmd` |
| Runtime detail | `documentation/mermaid/flowchart/runtime/view-controller-runtime.mmd` |
| Architecture | `documentation/mermaid/flowchart/architecture/view-controller.mmd` |
<!-- DIAGRAM_WATCHER_VIEW_TABLE_END -->

These are the sources used by the view-controller section of `/docs/diagrams/backend.html`. The watcher monitors only the controller file, reads that source file, and scopes its diagram writes to these three outputs; it does not track the controller's imports.

## Validation and diagram order

Run the watcher and documentation consistency checks with:

```powershell
npm run test:diagram-watch
```

Watchers check that each generated file contains a non-empty Mermaid flowchart declaration and no Markdown fences. This is a basic output check, not full Mermaid syntax validation.

When changing a Markdown-backed documentation page or shared documentation UI, run:

```powershell
npm run validate:markdown-pages
```

This validates the shared copy-button utility, code-block styles, Markdown page scripts/styles, routes, and controller rendering conventions.

When a document contains both runtime and architecture diagrams, put the runtime flowchart first. Watcher prompts preserve that order.

Keep the terminal open while watching; press `Ctrl+C` to stop the watchers. `npm run diagram:watch` controls its five client map watchers; run the view-controller watcher separately in its own terminal.

## Run or customize one watcher

Run an individual client map watcher through its npm script, for example:

```powershell
npm run diagram:watch:dom-runtime
```

The client map watcher scripts accept custom paths and debounce settings. For example:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-maps-controller-runtime.ps1 `
  -SourcePath "server\public\src\__js\features\geoclusters-map\maps\map-controller.js" `
  -OutputPath "server\public\diagrams\maps-controller-runtime.mmd" `
  -CopilotCommand "copilot" `
  -DebounceMilliseconds 1200
```

For these watchers, a custom `SourcePath` must remain inside `server/public/src` so its local dependency tree can be monitored. The DOM runtime overview watcher also accepts `-DetailedPath`.

The view-controller watcher accepts `-SourcePath`, `-OutputRoot`, `-CopilotCommand`, and `-DebounceMilliseconds`. `-OutputRoot` defaults to `documentation/mermaid/flowchart`; the script creates the `runtime` and `architecture` subdirectories as needed.

Copilot read and write permissions are limited to the inputs and outputs each watcher needs. Client map watchers grant reads within the client source tree and any additional input diagram, while the view-controller watcher reads only its source file. None grants shell access or uses `--allow-all-tools`.
