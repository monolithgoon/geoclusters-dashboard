param(
	[string]$SourcePath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\src\__js\features\geoclusters-map\maps\map-controller.js"),
	[string]$OutputPath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\diagrams\maps-controller-architecture.mmd"),
	[string]$CopilotCommand = "copilot",
	[int]$DebounceMilliseconds = 1200
)

$ErrorActionPreference = "Stop"
$SourcePath = [System.IO.Path]::GetFullPath($SourcePath)
$OutputPath = [System.IO.Path]::GetFullPath($OutputPath)
$projectRoot = Split-Path -Parent $PSScriptRoot
$sourceRoot = [System.IO.Path]::GetFullPath((Join-Path $projectRoot "server\public\src"))
. (Join-Path $PSScriptRoot "diagram-watcher-common.ps1")

if (-not (Test-Path -LiteralPath $SourcePath -PathType Leaf)) {
	throw "Source file not found: $SourcePath"
}
$sourceRootPrefix = $sourceRoot.TrimEnd("\", "/") + [System.IO.Path]::DirectorySeparatorChar
if (-not $SourcePath.StartsWith($sourceRootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
	throw "SourcePath must be inside the client source tree: $sourceRoot"
}
if (-not (Get-Command $CopilotCommand -ErrorAction SilentlyContinue)) {
	throw "Could not find '$CopilotCommand'. Install and authenticate GitHub Copilot CLI, or pass its command with -CopilotCommand."
}

$trackedDependencies = @(Get-JavaScriptDependencyPaths -SourcePath $SourcePath -SourceRoot $sourceRoot)
$outputDirectory = Split-Path -Parent $OutputPath
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null

$prompt = @"
Inspect $SourcePath and its imported local modules. Produce a Mermaid architecture diagram describing the maps controller's responsibilities, dependencies, and ownership boundaries. Write it to $OutputPath. Do not modify application code or any other files.

Structure:
- Use flowchart TB.
- Group imported dependencies by responsibility: map instances/configuration, Leaflet layer/tile support, shared UI and GeoJSON markup/helpers, settings, monitoring and activity alerts.
- Show module-owned state and the main controllers/facades, including LLayerGroupController and the exported _RenderEngine object. Include significant helper functions only when they clarify architecture.
- Show which functions or controller methods use those dependencies, and how the _RenderEngine facade connects callers to the underlying map systems.
- Distinguish Leaflet map/layer-group responsibilities from Mapbox interactive layer, popup, and event responsibilities when supported by the code.
- Use solid arrows for direct calls, dotted arrows for event or shared-helper relationships, and plain links only for state ownership/usage.
- Keep relationships grounded in this file and its imports. Do not invent responsibilities or depict runtime event order.

Rules:
- Include only real imports, functions, objects, state, and relationships. Skip dead code, TODO stubs, sandbox code, and console logging.
- If embedded alongside a runtime diagram, preserve runtime-before-architecture order.
- Wrap labels containing special characters in double quotes.
- Write valid Mermaid source without Markdown fences.
"@

$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $sourceRoot
$watcher.Filter = "*"
$watcher.NotifyFilter = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::Size -bor [System.IO.NotifyFilters]::FileName -bor [System.IO.NotifyFilters]::DirectoryName
$watcher.IncludeSubdirectories = $true
$watcher.EnableRaisingEvents = $true

$sourceIdentifiers = @(
	"MapsControllerArchitectureChanged"
	"MapsControllerArchitectureCreated"
	"MapsControllerArchitectureRenamed"
	"MapsControllerArchitectureDeleted"
)
$null = Register-ObjectEvent -InputObject $watcher -EventName Changed -SourceIdentifier $sourceIdentifiers[0]
$null = Register-ObjectEvent -InputObject $watcher -EventName Created -SourceIdentifier $sourceIdentifiers[1]
$null = Register-ObjectEvent -InputObject $watcher -EventName Renamed -SourceIdentifier $sourceIdentifiers[2]
$null = Register-ObjectEvent -InputObject $watcher -EventName Deleted -SourceIdentifier $sourceIdentifiers[3]

function Invoke-DiagramUpdate {
	Write-Host "`n[$(Get-Date -Format 'HH:mm:ss')] Updating $OutputPath"
	$copilotArgs = Get-DiagramCopilotArguments -Prompt $prompt -ProjectRoot $projectRoot -SourceRoot $sourceRoot -OutputPath $OutputPath
	& $CopilotCommand @copilotArgs
	if ($LASTEXITCODE -ne 0) {
		Write-Warning "Copilot CLI exited with code $LASTEXITCODE. The watcher will continue."
		return
	}
	try {
		Assert-MermaidDiagramOutput -OutputPath $OutputPath
	}
	catch {
		Write-Warning $_.Exception.Message
		return
	}
	Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Diagram update finished."
}

try {
	Write-Host "Watching: $SourcePath"
	Write-Host "Tracking imported dependencies under: $sourceRoot"
	Write-Host "Diagram:  $OutputPath"
	Write-Host "Copilot CLI read/write permissions are scoped to source files and the diagram. Press Ctrl+C to stop."

	Push-Location $projectRoot
	try {
		Invoke-DiagramUpdate

		$pendingChange = $false
		$lastChangeAt = [DateTime]::MinValue
		$pendingPaths = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

		while ($true) {
			$receivedEvents = $false
			foreach ($sourceIdentifier in $sourceIdentifiers) {
				$events = @(Get-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue)
				foreach ($event in $events) {
					[void]$pendingPaths.Add([System.IO.Path]::GetFullPath($event.SourceEventArgs.FullPath))
					if ($event.SourceEventArgs -is [System.IO.RenamedEventArgs]) {
						[void]$pendingPaths.Add([System.IO.Path]::GetFullPath($event.SourceEventArgs.OldFullPath))
					}
					Remove-Event -EventIdentifier $event.EventIdentifier
					$receivedEvents = $true
				}
			}

			if ($receivedEvents) {
				$pendingChange = $true
				$lastChangeAt = [DateTime]::UtcNow
			}
			if ($pendingChange -and ([DateTime]::UtcNow - $lastChangeAt).TotalMilliseconds -ge $DebounceMilliseconds) {
				try {
					$currentDependencies = @(Get-JavaScriptDependencyPaths -SourcePath $SourcePath -SourceRoot $sourceRoot)
				}
				catch {
					Write-Warning "Could not refresh the JavaScript dependency graph: $($_.Exception.Message). Retrying after the debounce interval."
					$lastChangeAt = [DateTime]::UtcNow
					continue
				}

				$shouldUpdate = Test-JavaScriptDependencyChange -ChangedPaths @($pendingPaths) -PreviousDependencies $trackedDependencies -CurrentDependencies $currentDependencies
				$trackedDependencies = $currentDependencies
				$pendingChange = $false
				$pendingPaths.Clear()
				if ($shouldUpdate) {
					Invoke-DiagramUpdate
				}
				else {
					Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Change is outside the diagram dependency graph. Skipped."
				}
			}
			Start-Sleep -Milliseconds 150
		}
	}
	finally {
		Pop-Location
	}
}
finally {
	$watcher.EnableRaisingEvents = $false
	$watcher.Dispose()
	foreach ($sourceIdentifier in $sourceIdentifiers) {
		foreach ($event in Get-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue) {
			Remove-Event -EventIdentifier $event.EventIdentifier
		}
		Unregister-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue
	}
}
