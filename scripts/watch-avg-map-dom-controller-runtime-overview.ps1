param(
	[string]$DetailedPath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\diagrams\dom-controller-runtime.mmd"),
	[string]$SourcePath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\src\__js\features\geoclusters-map\controllers\dom-controller.js"),
	[string]$OutputPath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\public\diagrams\dom-controller-runtime-overview.mmd"),
	[string]$CopilotCommand = "copilot",
	[int]$DebounceMilliseconds = 3000
)

$ErrorActionPreference = "Stop"
$DetailedPath = [System.IO.Path]::GetFullPath($DetailedPath)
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
$detailedDirectory = Split-Path -Parent $DetailedPath
$outputDirectory = Split-Path -Parent $OutputPath
New-Item -ItemType Directory -Path $detailedDirectory -Force | Out-Null
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null

$prompt = @"
Read the detailed runtime flowchart at $DetailedPath. Write a higher-level overview of it to $OutputPath. Use $SourcePath only to verify names and behavior. Do not modify any other files or make application-code changes. Preserve the overview's existing content where possible.

Structure:
- Use flowchart TD.
- START(["Page loads"]) goes to one boot node that summarizes handler setup, loading cluster records, building facets and the first render, then to IDLE{{"Waiting for user"}}.
- From IDLE, show about six branches, grouping related actions from the detailed diagram:
  - Browse clusters: search, filter, sort, page size or mode, scroll, scroll-to-top.
  - Browse features: feature search, page size or mode, scroll.
  - Click a cluster result.
  - Click a feature card or a plot on the map (both reach the same expand or collapse step).
  - Click outside the selected card.
  - Close the cluster modal.
- Node IDs: A, A1 for the first branch, B, B1 for the second, and so on. Put a comment before each branch (%% A, %% B, and so on).
- Keep only decision diamonds that change the flow, with "yes" and "no" edge labels. Drop per-branch guards such as "results body exists".
- Put real function names on a second line (via br tags) only where they help, for example expandFeatureCard, resetSelectedCluster, renderClusterResultsPage.
- Merge the two list-render routines into one subgraph (direction TB) with the pagination versus infinite-scroll branch, joined to the main flow by edges from the browse branches.

Rules:
- If the output is embedded in a Markdown document that also contains an architecture flowchart, place the runtime flowchart before the architecture diagram.
- Every node must correspond to something in the detailed diagram or the source file. Do not add steps that are not in either. If something is ambiguous, omit it.
- Wrap labels containing special characters in double quotes.
- Write valid Mermaid source directly to the .mmd file without Markdown fences.
"@

$detailedWatcher = New-Object System.IO.FileSystemWatcher
$detailedWatcher.Path = $detailedDirectory
$detailedWatcher.Filter = (Split-Path -Leaf $DetailedPath)
$detailedWatcher.NotifyFilter = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::Size -bor [System.IO.NotifyFilters]::FileName
$detailedWatcher.IncludeSubdirectories = $false
$detailedWatcher.EnableRaisingEvents = $true

$dependencyWatcher = New-Object System.IO.FileSystemWatcher
$dependencyWatcher.Path = $sourceRoot
$dependencyWatcher.Filter = "*"
$dependencyWatcher.NotifyFilter = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::Size -bor [System.IO.NotifyFilters]::FileName -bor [System.IO.NotifyFilters]::DirectoryName
$dependencyWatcher.IncludeSubdirectories = $true
$dependencyWatcher.EnableRaisingEvents = $true

$detailedIdentifiers = @(
	"DomOverviewDiagramChanged"
	"DomOverviewDiagramCreated"
	"DomOverviewDiagramRenamed"
	"DomOverviewDiagramDeleted"
)
$dependencyIdentifiers = @(
	"DomOverviewDependencyChanged"
	"DomOverviewDependencyCreated"
	"DomOverviewDependencyRenamed"
	"DomOverviewDependencyDeleted"
)
$changedEvents = @(
	Register-ObjectEvent -InputObject $detailedWatcher -EventName Changed -SourceIdentifier $detailedIdentifiers[0]
	Register-ObjectEvent -InputObject $detailedWatcher -EventName Created -SourceIdentifier $detailedIdentifiers[1]
	Register-ObjectEvent -InputObject $detailedWatcher -EventName Renamed -SourceIdentifier $detailedIdentifiers[2]
	Register-ObjectEvent -InputObject $detailedWatcher -EventName Deleted -SourceIdentifier $detailedIdentifiers[3]
	Register-ObjectEvent -InputObject $dependencyWatcher -EventName Changed -SourceIdentifier $dependencyIdentifiers[0]
	Register-ObjectEvent -InputObject $dependencyWatcher -EventName Created -SourceIdentifier $dependencyIdentifiers[1]
	Register-ObjectEvent -InputObject $dependencyWatcher -EventName Renamed -SourceIdentifier $dependencyIdentifiers[2]
	Register-ObjectEvent -InputObject $dependencyWatcher -EventName Deleted -SourceIdentifier $dependencyIdentifiers[3]
)

function Get-DetailedHash {
	if (-not (Test-Path -LiteralPath $DetailedPath -PathType Leaf)) { return $null }
	try {
		return (Get-FileHash -LiteralPath $DetailedPath -Algorithm SHA256).Hash
	}
	catch {
		Write-Warning "Could not read the detailed diagram '$DetailedPath': $($_.Exception.Message)"
		return $null
	}
}

function Invoke-DiagramUpdate {
	Write-Host "`n[$(Get-Date -Format 'HH:mm:ss')] Updating $OutputPath"
	$copilotArgs = Get-DiagramCopilotArguments -Prompt $prompt -ProjectRoot $projectRoot -SourceRoot $sourceRoot -OutputPath $OutputPath -AdditionalReadPaths @($DetailedPath)
	& $CopilotCommand @copilotArgs
	if ($LASTEXITCODE -ne 0) {
		Write-Warning "Copilot CLI exited with code $LASTEXITCODE. The watcher will continue."
		return $false
	}
	try {
		Assert-MermaidDiagramOutput -OutputPath $OutputPath
	}
	catch {
		Write-Warning $_.Exception.Message
		return $false
	}
	Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Overview update finished."
	return $true
}

try {
	Write-Host "Watching detailed diagram: $DetailedPath"
	Write-Host "Tracking source dependencies under: $sourceRoot"
	Write-Host "Overview: $OutputPath"
	Write-Host "Updates run when the detailed diagram or a source dependency changes. Press Ctrl+C to stop."

	Push-Location $projectRoot
	try {
		$lastHash = $null

		# Startup run, only if the detailed diagram already exists.
		$startHash = Get-DetailedHash
		if ($startHash) {
			if (Invoke-DiagramUpdate) { $lastHash = $startHash }
		}
		else {
			Write-Warning "Detailed diagram not found yet: $DetailedPath. Waiting for it to be created."
		}

		$pendingChange = $false
		$pendingDependencyEvent = $false
		$lastChangeAt = [DateTime]::MinValue
		$pendingPaths = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

		while ($true) {
			$receivedEvents = $false
			foreach ($sourceIdentifier in $detailedIdentifiers) {
				$events = @(Get-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue)
				foreach ($event in $events) {
					Remove-Event -EventIdentifier $event.EventIdentifier
					$receivedEvents = $true
				}
			}
			foreach ($sourceIdentifier in $dependencyIdentifiers) {
				$events = @(Get-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue)
				foreach ($event in $events) {
					[void]$pendingPaths.Add([System.IO.Path]::GetFullPath($event.SourceEventArgs.FullPath))
					if ($event.SourceEventArgs -is [System.IO.RenamedEventArgs]) {
						[void]$pendingPaths.Add([System.IO.Path]::GetFullPath($event.SourceEventArgs.OldFullPath))
					}
					$pendingDependencyEvent = $true
					Remove-Event -EventIdentifier $event.EventIdentifier
					$receivedEvents = $true
				}
			}

			if ($receivedEvents) {
				$pendingChange = $true
				$lastChangeAt = [DateTime]::UtcNow
			}

			if ($pendingChange -and ([DateTime]::UtcNow - $lastChangeAt).TotalMilliseconds -ge $DebounceMilliseconds) {
				$sourceChanged = $false
				if ($pendingDependencyEvent) {
					try {
						$currentDependencies = @(Get-JavaScriptDependencyPaths -SourcePath $SourcePath -SourceRoot $sourceRoot)
					}
					catch {
						Write-Warning "Could not refresh the JavaScript dependency graph: $($_.Exception.Message). Retrying after the debounce interval."
						$lastChangeAt = [DateTime]::UtcNow
						continue
					}
					$sourceChanged = Test-JavaScriptDependencyChange -ChangedPaths @($pendingPaths) -PreviousDependencies $trackedDependencies -CurrentDependencies $currentDependencies
					$trackedDependencies = $currentDependencies
				}

				$currentHash = Get-DetailedHash

				if (-not $currentHash) {
					if (-not (Test-Path -LiteralPath $DetailedPath -PathType Leaf)) {
						Write-Warning "Detailed diagram not found yet: $DetailedPath. Waiting for it to be created."
					}
					$lastChangeAt = [DateTime]::UtcNow
				}
				else {
					$pendingChange = $false
					$shouldUpdate = $sourceChanged -or $currentHash -ne $lastHash
					$pendingDependencyEvent = $false
					$pendingPaths.Clear()
					if ($shouldUpdate) {
						if (Invoke-DiagramUpdate) { $lastHash = $currentHash }
					}
					else {
						Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Diagram inputs unchanged. Skipped."
					}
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
	$detailedWatcher.EnableRaisingEvents = $false
	$dependencyWatcher.EnableRaisingEvents = $false
	$detailedWatcher.Dispose()
	$dependencyWatcher.Dispose()
	foreach ($sourceIdentifier in ($detailedIdentifiers + $dependencyIdentifiers)) {
		foreach ($event in Get-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue) {
			Remove-Event -EventIdentifier $event.EventIdentifier
		}
		Unregister-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue
	}
}