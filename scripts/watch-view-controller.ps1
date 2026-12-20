param(
	[string]$SourcePath = (Join-Path (Split-Path -Parent $PSScriptRoot) "server\controllers\view-controller.js"),
	[string]$OutputRoot = (Join-Path (Split-Path -Parent $PSScriptRoot) "documentation\mermaid\flowchart"),
	[string]$CopilotCommand = "copilot",
	[int]$DebounceMilliseconds = 1200
)

$ErrorActionPreference = "Stop"
$SourcePath = [System.IO.Path]::GetFullPath($SourcePath)
$OutputRoot = [System.IO.Path]::GetFullPath($OutputRoot)
$projectRoot = Split-Path -Parent $PSScriptRoot

if (-not (Test-Path -LiteralPath $SourcePath -PathType Leaf)) {
	throw "Source file not found: $SourcePath"
}
if (-not (Get-Command $CopilotCommand -ErrorAction SilentlyContinue)) {
	throw "Could not find '$CopilotCommand'. Install and authenticate GitHub Copilot CLI, or pass its command with -CopilotCommand."
}

$sourceForPermission = $SourcePath.Replace("\", "/")
$runtimeDirectory = Join-Path $OutputRoot "runtime"
$architectureDirectory = Join-Path $OutputRoot "architecture"
New-Item -ItemType Directory -Path $runtimeDirectory -Force | Out-Null
New-Item -ItemType Directory -Path $architectureDirectory -Force | Out-Null

$diagramSpecifications = @(
	@{
		Name = "runtime overview"
		OutputPath = Join-Path $runtimeDirectory "view-controller-overview.mmd"
		Prompt = @"
Inspect only $SourcePath. Create a concise Mermaid runtime overview of the view controller and write it to $((Join-Path $runtimeDirectory "view-controller-overview.mmd")). Do not modify application code or any other files.

Use flowchart TD. Show the common Express request entering one of the seven exported handlers and the distinct page outcome for each: feature backlog, issue backlog, architecture decisions, generated README, diagrams, landing page, and AVG dashboard. Group the Markdown page read/prepare/render steps, show landing-summary fallback precedence (response locals, app locals, data-controller cache), and show dashboard data coming from app locals. Include the catchAsync error-forwarding behavior. Keep the diagram high-level and grounded only in this module.

Write valid Mermaid source without Markdown fences. Runtime diagrams must precede architecture diagrams in any combined document.
"@
	}
	@{
		Name = "runtime detail"
		OutputPath = Join-Path $runtimeDirectory "view-controller-runtime.mmd"
		Prompt = @"
Inspect only $SourcePath. Create a detailed Mermaid runtime flowchart of the seven exported handlers and write it to $((Join-Path $runtimeDirectory "view-controller-runtime.mmd")). Do not modify application code or any other files.

Use flowchart TD. Start with an HTTP request and the catchAsync wrapper, then branch to each handler. Trace the actual steps in the source:
- Feature backlog: read Markdown, remove manual anchor tags, augment its summary and count criteria, extract feature navigation, render with backlogRenderer, replace progress placeholders with SVG, render the Pug page.
- Issues backlog: read Markdown, build heading navigation and IDs, strip manual anchors, render with issueRenderer, render the Pug page.
- Decisions: read architecture-decisions.md, build ADR navigation with stable IDs, render with decisionsRenderer, render the Pug page.
- README: read README.md, remove diagram markers, derive section navigation, render with readmeRenderer, render the Pug page.
- Diagrams: load each component's three Mermaid files in parallel, then render the diagrams page.
- Landing: resolve regional summary from response locals, then app locals, then cached data; read cluster totals and render the landing page.
- Dashboard: read cluster and feature values from app locals, render the dashboard, then call next().
Show asynchronous errors forwarded to Express error middleware by catchAsync. Do not invent request validation or data loading absent from this module. Use real handler/helper names in labels and keep the layout readable.

Write valid Mermaid source without Markdown fences. Runtime diagrams must precede architecture diagrams in any combined document.
"@
	}
	@{
		Name = "architecture"
		OutputPath = Join-Path $architectureDirectory "view-controller.mmd"
		Prompt = @"
Inspect only $SourcePath. Create a Mermaid architecture diagram of the view controller and write it to $((Join-Path $architectureDirectory "view-controller.mmd")). Do not modify application code or any other files.

Use flowchart TB. Separate imported dependencies (fs/promises, path, marked/Renderer, chalk, app config, catchAsync, and dataController) from module-owned helpers/renderers and exported route handlers. Show how escapeHtml and renderBacklogCheckbox support the custom renderers; how issueIdFromHeading and addSummaryProgress are used; and how each of the seven handlers uses its relevant dependencies/helpers before rendering its Pug view. Include the decisionsRenderer and its reuse of the safe README link renderer. Include the diagram-file reads and their parallel loading. Show catchAsync wrapping every exported handler and forwarding failures to Express. Distinguish shared utility relationships from direct calls. Do not infer behavior or include unrelated functions.

Write valid Mermaid source without Markdown fences. In any combined document, place runtime diagrams before architecture diagrams.
"@
	}
)

function Invoke-DiagramUpdate {
	param([Parameter(Mandatory = $true)]$Specification)

	Write-Host "`n[$(Get-Date -Format 'HH:mm:ss')] Updating $($Specification.OutputPath)"
	$diagramOutput = [System.IO.Path]::GetFullPath($Specification.OutputPath).Replace("\", "/")
	$copilotArgs = @(
		"-p",
		$Specification.Prompt,
		"--allow-tool=read($sourceForPermission)",
		"--allow-tool=write($diagramOutput)"
	)
	Push-Location $projectRoot
	try {
		& $CopilotCommand @copilotArgs | Out-Host
		if ($LASTEXITCODE -ne 0) {
			Write-Warning "Copilot CLI exited with code $LASTEXITCODE while creating the $($Specification.Name)."
			return $false
		}
	}
	finally {
		Pop-Location
	}

	try {
		. (Join-Path $PSScriptRoot "diagram-watcher-common.ps1")
		Assert-MermaidDiagramOutput -OutputPath $Specification.OutputPath
	}
	catch {
		Write-Warning $_.Exception.Message
		return $false
	}
	Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $($Specification.Name) updated."
	return $true
}

function Invoke-AllDiagramUpdates {
	$allSucceeded = $true
	foreach ($specification in $diagramSpecifications) {
		if (-not (Invoke-DiagramUpdate -Specification $specification)) {
			$allSucceeded = $false
		}
	}
	return $allSucceeded
}

$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = Split-Path -Parent $SourcePath
$watcher.Filter = Split-Path -Leaf $SourcePath
$watcher.NotifyFilter = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::Size -bor [System.IO.NotifyFilters]::FileName
$watcher.IncludeSubdirectories = $false
$watcher.EnableRaisingEvents = $true

$sourceIdentifiers = @(
	"ViewControllerDiagramChanged"
	"ViewControllerDiagramCreated"
	"ViewControllerDiagramRenamed"
	"ViewControllerDiagramDeleted"
)
$null = Register-ObjectEvent -InputObject $watcher -EventName Changed -SourceIdentifier $sourceIdentifiers[0]
$null = Register-ObjectEvent -InputObject $watcher -EventName Created -SourceIdentifier $sourceIdentifiers[1]
$null = Register-ObjectEvent -InputObject $watcher -EventName Renamed -SourceIdentifier $sourceIdentifiers[2]
$null = Register-ObjectEvent -InputObject $watcher -EventName Deleted -SourceIdentifier $sourceIdentifiers[3]

try {
	Write-Host "Watching: $SourcePath"
	Write-Host "Diagrams: $runtimeDirectory and $architectureDirectory"
	Write-Host "Copilot CLI access is limited to the source file and the three diagram outputs. Press Ctrl+C to stop."

	$null = Invoke-AllDiagramUpdates
	$pendingChange = $false
	$lastChangeAt = [DateTime]::MinValue

	while ($true) {
		$receivedEvents = $false
		foreach ($sourceIdentifier in $sourceIdentifiers) {
			$events = @(Get-Event -SourceIdentifier $sourceIdentifier -ErrorAction SilentlyContinue)
			foreach ($event in $events) {
				Remove-Event -EventIdentifier $event.EventIdentifier
				$receivedEvents = $true
			}
		}

		if ($receivedEvents) {
			$pendingChange = $true
			$lastChangeAt = [DateTime]::UtcNow
		}
		if ($pendingChange -and ([DateTime]::UtcNow - $lastChangeAt).TotalMilliseconds -ge $DebounceMilliseconds) {
			$pendingChange = $false
			if (Test-Path -LiteralPath $SourcePath -PathType Leaf) {
				$null = Invoke-AllDiagramUpdates
			}
			else {
				Write-Warning "Source file is missing: $SourcePath. Waiting for it to be restored."
			}
		}
		Start-Sleep -Milliseconds 150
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
