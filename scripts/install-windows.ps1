param([Parameter(Mandatory = $true, Position = 0)][string]$ProjectPath)
$ErrorActionPreference = 'Stop'
$bundle = $PSScriptRoot
foreach ($item in @('dist\main.js', 'package.json', 'node_modules')) {
    if (-not (Test-Path -LiteralPath (Join-Path $bundle $item))) {
        throw 'Run the installer from the root of the extracted extension ZIP.'
    }
}
$project = (Get-Item -LiteralPath $ProjectPath).FullName
if (-not (Test-Path -LiteralPath (Join-Path $project 'assets') -PathType Container) -or
    -not (Test-Path -LiteralPath (Join-Path $project 'package.json') -PathType Leaf)) {
    throw 'Select a Creator project with assets and package.json.'
}
$extensions = Join-Path $project 'extensions'
$directory = [IO.Directory]::CreateDirectory($extensions)
if ($directory.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'Refusing to install through an extensions link or junction.'
}
$target = Join-Path $extensions 'cocos-mcp-server'
if (Test-Path -LiteralPath $target) {
    throw 'Extension already exists. Close Creator, back it up and move it outside extensions first.'
}
$temp = Join-Path $extensions ('.cocos-mcp-' + [guid]::NewGuid().ToString('N'))
try {
    [void][IO.Directory]::CreateDirectory($temp)
    foreach ($item in @('dist', 'i18n', 'node_modules', 'static', 'scripts', 'package.json', 'README.md', 'logo64.png')) {
        Copy-Item -LiteralPath (Join-Path $bundle $item) -Destination $temp -Recurse -Force
    }
    [IO.Directory]::Move($temp, $target)
} finally {
    if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Force -Recurse }
}
Write-Output "Installed $target"
Write-Output 'Enable vberAI Cocos MCP in Creator Extension Manager.'
