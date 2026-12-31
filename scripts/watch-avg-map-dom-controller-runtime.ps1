param(
	[string]$SourcePath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\src\__js\features\geoclusters-map\controllers\dom-controller.js"),
	[string]$OutputPath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\diagrams\dom-controller-runtime.mmd"),
	[string]$CopilotCommand = "copilot",
	[int]$DebounceMilliseconds = 1200
)

$ErrorActionPreference = "Stop"
$SourcePath = [System.IO.Path]::GetFullPath($SourcePath)
$OutputPath = [System.IO.Path]::GetFullPath($OutputPath)
$projectRoot = Split-Path -Parent $PSScriptRoot

if (-not (Test-Path -LiteralPath $SourcePath -PathType Leaf)) {
	throw "Source file not found: $SourcePath"
}
$sourceRoot = [System.IO.Path]::GetFullPath((Join-Path $projectRoot "server\public\src"))
. (Join-Path $PSScriptRoot "diagram-watcher-common.ps1")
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
Inspect $SourcePath and the modules it imports. Write a Mermaid runtime flowchart of this file to $OutputPath, based only on the code. Do not modify any other files or make application-code changes. Preserve the diagram's existing content where possible.

Structure:
- Use flowchart TD.
- Start with START(["Page loads"]) and trace boot in order: event handler setup, initial data load from the DOM, filter facet building, first render. End boot at an IDLE{{"Waiting for user"}} node.
- From IDLE, branch to one node per user action found in the code, for example: search, filter, sort, page size or page mode changes; clicking a cluster result; clicking a feature card; clicking a plot on the map (custom event); closing the cluster modal. Each action ends back at IDLE or at a shared render step.
- Node IDs by branch: A, A1, A2 for the first action, B, B1, B2 for the second, and so on. Use a comment before each branch (%% A, %% B, and so on).
- Use decision diamonds with "yes" and "no" edge labels for every guard in the code: early returns, validity checks, toggle states, missing elements. Failed guards return to IDLE.
- Label each step in plain language. Where a step maps to a real function, put the function name on the first or second line (second line via br tags).
- Reuse a node when two paths converge, for example a map plot click and a feature card click both reaching the expand-card step.
- Add one subgraph (direction TB) expanding the main list render function, including its pagination versus infinite-scroll branch, joined to the main flow with a dotted edge (-.->).
- Include state changes where they matter to the flow (saving or clearing the rendered GeoJSON, resetting page numbers or search text).

Rules:
- If the output is embedded in a Markdown document that also contains an architecture flowchart, place the runtime flowchart before the architecture diagram.
- Every step must be traceable to code in the file or in the modules it imports. Do not infer relationships that are not evident in the code. If something is ambiguous, omit it.
- Skip dead code, TODO stubs, sandbox code and console logging.
- Wrap labels containing special characters in double quotes.
- Write valid Mermaid source directly to the .mmd file without Markdown fences.
"@

$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $sourceRoot
$watcher.Filter = "*"
$watcher.NotifyFilter = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::Size -bor [System.IO.NotifyFilters]::FileName -bor [System.IO.NotifyFilters]::DirectoryName
$watcher.IncludeSubdirectories = $true
$watcher.EnableRaisingEvents = $true

$sourceIdentifiers = @(
	"AvgMapDomControllerRuntimeChanged"
	"AvgMapDomControllerRuntimeCreated"
	"AvgMapDomControllerRuntimeRenamed"
	"AvgMapDomControllerRuntimeDeleted"
)
$changedEvents = @(
	Register-ObjectEvent -InputObject $watcher -EventName Changed -SourceIdentifier $sourceIdentifiers[0]
	Register-ObjectEvent -InputObject $watcher -EventName Created -SourceIdentifier $sourceIdentifiers[1]
	Register-ObjectEvent -InputObject $watcher -EventName Renamed -SourceIdentifier $sourceIdentifiers[2]
	Register-ObjectEvent -InputObject $watcher -EventName Deleted -SourceIdentifier $sourceIdentifiers[3]
)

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