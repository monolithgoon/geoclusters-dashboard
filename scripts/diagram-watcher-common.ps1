function Get-JavaScriptDependencyPaths {
	param(
		[Parameter(Mandatory = $true)]
		[string]$SourcePath,
		[Parameter(Mandatory = $true)]
		[string]$SourceRoot
	)

	$resolverPath = Join-Path $PSScriptRoot "resolve-js-dependencies.js"
	$resolverOutput = @(& node $resolverPath $SourcePath 2>&1)
	$resolverExitCode = $LASTEXITCODE
	if ($resolverExitCode -ne 0) {
		throw "Could not resolve JavaScript dependencies for '$SourcePath': $($resolverOutput -join [Environment]::NewLine)"
	}

	try {
		$paths = ConvertFrom-Json -InputObject ($resolverOutput -join [Environment]::NewLine) -ErrorAction Stop
	}
	catch {
		throw "The JavaScript dependency resolver returned invalid JSON: $($_.Exception.Message)"
	}

	$rootFull = [System.IO.Path]::GetFullPath($SourceRoot).TrimEnd("\", "/")
	$rootPrefix = $rootFull + [System.IO.Path]::DirectorySeparatorChar
	$fullPaths = @($paths | ForEach-Object { [System.IO.Path]::GetFullPath([string]$_) })
	foreach ($path in $fullPaths) {
		if (-not $path.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
			throw "Imported dependency '$path' is outside the watched source tree '$rootFull'."
		}
	}
	return $fullPaths
}

function Test-JavaScriptDependencyChange {
	param(
		[string[]]$ChangedPaths,
		[string[]]$PreviousDependencies,
		[string[]]$CurrentDependencies
	)

	$previous = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
	$current = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
	foreach ($path in $PreviousDependencies) { [void]$previous.Add([System.IO.Path]::GetFullPath($path)) }
	foreach ($path in $CurrentDependencies) { [void]$current.Add([System.IO.Path]::GetFullPath($path)) }

	foreach ($path in $ChangedPaths) {
		$fullPath = [System.IO.Path]::GetFullPath($path)
		if ($previous.Contains($fullPath) -or $current.Contains($fullPath)) { return $true }
	}
	if ($previous.Count -ne $current.Count) { return $true }
	foreach ($path in $previous) {
		if (-not $current.Contains($path)) { return $true }
	}
	return $false
}

function Get-DiagramCopilotArguments {
	param(
		[Parameter(Mandatory = $true)]
		[string]$Prompt,
		[Parameter(Mandatory = $true)]
		[string]$ProjectRoot,
		[Parameter(Mandatory = $true)]
		[string]$SourceRoot,
		[Parameter(Mandatory = $true)]
		[string]$OutputPath,
		[string[]]$AdditionalReadPaths = @()
	)

	$projectRootFull = [System.IO.Path]::GetFullPath($ProjectRoot).TrimEnd("\", "/")
	$projectRootPrefix = $projectRootFull + [System.IO.Path]::DirectorySeparatorChar
	$outputFull = [System.IO.Path]::GetFullPath($OutputPath)
	$sourcePattern = ([System.IO.Path]::GetFullPath($SourceRoot).Replace("\", "/").TrimEnd("/") + "/**")
	$arguments = New-Object 'System.Collections.Generic.List[string]'
	$arguments.Add("-p")
	$arguments.Add($Prompt)
	$arguments.Add("--allow-tool=read($sourcePattern)")
	$arguments.Add("--allow-tool=write($($outputFull.Replace('\', '/')))")

	$extraDirectories = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
	$pathsToRead = @($AdditionalReadPaths | Where-Object { $_ })
	$pathsToRead += $outputFull
	foreach ($path in $pathsToRead) {
		$fullPath = [System.IO.Path]::GetFullPath($path)
		$arguments.Add("--allow-tool=read($($fullPath.Replace('\', '/')))")
		$parent = Split-Path -Parent $fullPath
		if (-not ($parent.Equals($projectRootFull, [System.StringComparison]::OrdinalIgnoreCase) -or $parent.StartsWith($projectRootPrefix, [System.StringComparison]::OrdinalIgnoreCase))) {
			[void]$extraDirectories.Add([System.IO.Path]::GetFullPath($parent))
		}
	}
	foreach ($directory in $extraDirectories) {
		$arguments.Add("--add-dir=$directory")
	}
	if ($extraDirectories.Count -gt 0) {
		$arguments.Add("--no-custom-instructions")
	}

	return ,$arguments.ToArray()
}

function Assert-MermaidDiagramOutput {
	param(
		[Parameter(Mandatory = $true)]
		[string]$OutputPath
	)

	if (-not (Test-Path -LiteralPath $OutputPath -PathType Leaf)) {
		throw "Copilot completed without creating the diagram: $OutputPath"
	}
	$content = [System.IO.File]::ReadAllText($OutputPath)
	if ([string]::IsNullOrWhiteSpace($content)) {
		throw "The generated diagram is empty: $OutputPath"
	}
	if ($content -match '(?m)^\s*```' -or $content -notmatch '(?im)^\s*(flowchart|graph)\s+(TD|TB|BT|LR|RL)\b') {
		throw "The generated file does not look like a Mermaid flowchart: $OutputPath"
	}
}
