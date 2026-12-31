param(
	[string]$SourcePath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\src\__js\features\geoclusters-map\controllers\dom-controller.js"),
	[string]$OutputPath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\diagrams\dom-controller-architecture.mmd"),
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
Inspect $SourcePath and the modules it imports. Produce a Mermaid architecture diagram of this file, based only on the code. Write it to $OutputPath. Do not modify any other files or make application-code changes. Preserve the diagram's existing content where possible.

Structure:
- Use flowchart TB.
- First subgraph: EXT["External modules"] with direction LR. One node per imported module (or group of closely related imports), labeled with the exported name(s) and a second line (via br tags) saying what it provides.
- Second subgraph: MOD["This module: <short role description>"], containing nested subgraphs:
  - ST["Module state"]: group the top-level variables into 2-3 nodes by purpose, listing the variable names inside each node.
  - UTIL["Utilities"]: exported helper objects and small shared functions.
  - One subgraph per feature area, named from the code and with its location in brackets where relevant, such as "(left sidebar)". Each function is its own node labeled with the function name only.
  - One subgraph per exported controller object (for example click sequences, DOM population), with one node per method.
  - Standalone nodes (outside any nested subgraph) for init, event-wiring and reset functions, with a second line listing what each one wires up.
- Node IDs: short uppercase abbreviations (RE, AS, MG, RC, RP). State nodes are S1, S2.

Edges, grouped under comments in this order: %% boot, %% results list, %% feature list, %% click flow, %% map to DOM, %% reset, %% shared helpers.
- Solid arrows for direct calls. Add a short quoted label only where it clarifies (the event, the function called on the external module, or what is passed).
- Dotted arrows (-.->) for events crossing module boundaries and for helpers shared by many functions.
- Plain links (---) between a function and the module state it reads or writes.
- Show the main click path end to end: delegated click, handler, validation, modal and card population, map render, state save.

Rules:
- If the output is embedded in a Markdown document that also contains a runtime flowchart, keep the runtime flowchart before the architecture diagram.
- Every node is a real function, object or import in the code. Skip dead code, TODO stubs and sandbox code.
- Do not infer relationships that are not evident in the code. If something is ambiguous, omit it.
- Wrap labels with special characters in double quotes.
- Write valid Mermaid with no Markdown fences. End with a %% comment line listing skipped items.
"@

$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $sourceRoot
$watcher.Filter = "*"
$watcher.NotifyFilter = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::Size -bor [System.IO.NotifyFilters]::FileName -bor [System.IO.NotifyFilters]::DirectoryName
$watcher.IncludeSubdirectories = $true
$watcher.EnableRaisingEvents = $true

$sourceIdentifiers = @(
	"AvgMapDomControllerArchitectureChanged"
	"AvgMapDomControllerArchitectureCreated"
	"AvgMapDomControllerArchitectureRenamed"
	"AvgMapDomControllerArchitectureDeleted"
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