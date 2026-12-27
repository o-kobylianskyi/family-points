param(
    [string]$GoogleWebClientId = $env:FP_ANDROID_GOOGLE_WEB_CLIENT_ID
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$android = Join-Path $root 'android'
$configPath = Join-Path $PSScriptRoot 'release-config.local.json'

# Reuse the same PUBLIC Web OAuth Client ID as the signed release. Never read
# signing key passwords and never install/publish APKs from this script.
if ([string]::IsNullOrWhiteSpace($GoogleWebClientId) -and
    (Test-Path -LiteralPath $configPath -PathType Leaf)) {
    $config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $GoogleWebClientId = [string]$config.googleWebClientId
}

$GoogleWebClientId = if ($GoogleWebClientId) { $GoogleWebClientId.Trim() } else { '' }
if ($GoogleWebClientId -notmatch '^[0-9]+-[A-Za-z0-9_-]+[.]apps[.]googleusercontent[.]com$') {
    throw 'Google Web Client ID missing or invalid. Configure scripts/android/release-config.local.json, set FP_ANDROID_GOOGLE_WEB_CLIENT_ID, or supply -GoogleWebClientId. Debug APK was NOT built.'
}

$wrapper = Join-Path $android 'gradlew.bat'
if (-not (Test-Path -LiteralPath $wrapper)) { throw "Gradle wrapper missing: $wrapper" }

Push-Location $android
try {
    & $wrapper ':app:assembleDebug' '--console=plain' "-PfamilyPointsGoogleWebClientId=$GoogleWebClientId"
    if ($LASTEXITCODE -ne 0) { throw "Android debug build failed (exit code $LASTEXITCODE)" }
}
finally {
    Pop-Location
}

Write-Host 'Debug APK built with Google Sign-In configured.'
Write-Host 'APK: android/app/build/outputs/apk/debug/app-debug.apk'
Write-Host 'This script did not install, publish, or modify any device or server.'
