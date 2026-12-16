param([Parameter(Mandatory)][string]$Installer)
$ErrorActionPreference = 'Stop'

# Install in a disposable location. Starting the binary from the build tree
# would miss missing runtime dependencies and NSIS path handling.
$directory = Join-Path $env:RUNNER_TEMP 'Emberlight Test'
$installerPath = (Resolve-Path $Installer).Path
$signature = Get-AuthenticodeSignature -FilePath $installerPath
Write-Host "Installer signature status: $($signature.Status)"
if ($signature.Status -notin 'NotSigned', 'Valid') { throw 'Invalid installer signature' }
# NSIS expects /D last, with no quotes even when the path contains spaces.
$setup = Start-Process -FilePath $installerPath -ArgumentList "/S /D=$directory" -PassThru
if (-not $setup.WaitForExit(120000)) { throw 'Installer timed out' }
if ($setup.ExitCode -ne 0) { throw "Installer failed with exit code $($setup.ExitCode)" }
$binary = Join-Path $directory 'emberlight.exe'
$app = Start-Process -FilePath $binary -PassThru
try {
    # A live process alone can be a blank tray app. Require the main window
    # and a WebView2 child so a missing browser runtime fails this check.
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Seconds 1
        $app.Refresh()
        if ($app.HasExited) { throw "Emberlight exited with code $($app.ExitCode)" }
        $webview = Get-CimInstance Win32_Process -Filter "ParentProcessId=$($app.Id) AND Name='msedgewebview2.exe'"
        if ($app.MainWindowTitle -eq 'Emberlight' -and $webview) {
            Write-Host 'Emberlight opened its main window and started WebView2.'
            break
        }
    }
    if ($attempt -eq 30) { throw 'The window or WebView2 did not appear' }
} finally {
    if (-not $app.HasExited) { Stop-Process -Id $app.Id -Force }
}
$remove = Start-Process -FilePath (Join-Path $directory 'uninstall.exe') -ArgumentList '/S' -PassThru
if (-not $remove.WaitForExit(60000) -or $remove.ExitCode -ne 0) { throw 'Uninstall failed' }
# NSIS may hand off to a temporary copy of the uninstaller.
for ($attempt = 0; $attempt -lt 30 -and (Test-Path $binary); $attempt++) {
    Start-Sleep -Seconds 1
}
if (Test-Path $binary) { throw 'Installed executable remains after uninstall' }
Write-Host 'Uninstall removed the installed executable.'
