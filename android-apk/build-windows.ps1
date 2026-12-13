param(
    [ValidateSet("studio", "classic")]
    [string]$Style = "studio",
    [switch]$SkipWebBuild,
    [string]$AndroidSdk = "",
    [string]$JavaHome = "",
    [string]$KeystorePath = "",
    [string]$KeystorePass = "techniwhen",
    [string]$KeyAlias = "techniwhen"
)

$ErrorActionPreference = "Stop"

$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Root = Split-Path -Parent $Here
$WebDir = Join-Path $Root "web"
$OutDir = Join-Path $Here "build"

if (-not $AndroidSdk) {
    if ($env:ANDROID_HOME) { $AndroidSdk = $env:ANDROID_HOME }
    elseif ($env:ANDROID_SDK_ROOT) { $AndroidSdk = $env:ANDROID_SDK_ROOT }
    elseif (Test-Path (Join-Path $Root "tools\android-sdk")) { $AndroidSdk = Join-Path $Root "tools\android-sdk" }
    else { throw "Android SDK not found. Pass -AndroidSdk or set ANDROID_HOME." }
}

if (-not $JavaHome) {
    if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\javac.exe"))) {
        $JavaHome = $env:JAVA_HOME
    } elseif (Test-Path "C:\Program Files\Android\Android Studio\jbr\bin\javac.exe") {
        $JavaHome = "C:\Program Files\Android\Android Studio\jbr"
    } else {
        $gradleJdk = Get-ChildItem (Join-Path $env:USERPROFILE ".gradle\jdks") -Directory -ErrorAction SilentlyContinue |
            Where-Object { Test-Path (Join-Path $_.FullName "bin\javac.exe") } |
            Select-Object -First 1 -ExpandProperty FullName
        if ($gradleJdk) {
            $JavaHome = $gradleJdk
        } else {
            throw "JDK with javac.exe not found. Pass -JavaHome or set JAVA_HOME."
        }
    }
}

$BuildToolsDir = Get-ChildItem (Join-Path $AndroidSdk "build-tools") -Directory |
    Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $BuildToolsDir) { throw "No Android build-tools found under $AndroidSdk\build-tools" }

$PlatformJar = Join-Path $AndroidSdk "platforms\android-34\android.jar"
if (-not (Test-Path $PlatformJar)) {
    $PlatformJar = Get-ChildItem (Join-Path $AndroidSdk "platforms") -Directory |
        Sort-Object Name -Descending | Select-Object -First 1 |
        ForEach-Object { Join-Path $_.FullName "android.jar" }
}
if (-not (Test-Path $PlatformJar)) { throw "android.jar not found under $AndroidSdk\platforms" }

$Aapt2 = Join-Path $BuildToolsDir "aapt2.exe"
$D8Jar = Join-Path $BuildToolsDir "lib\d8.jar"
$ZipAlign = Join-Path $BuildToolsDir "zipalign.exe"
$ApkSignerJar = Join-Path $BuildToolsDir "lib\apksigner.jar"
$JavaExe = Join-Path $JavaHome "bin\java.exe"
$Javac = Join-Path $JavaHome "bin\javac.exe"
$Keytool = Join-Path $JavaHome "bin\keytool.exe"

if (-not $KeystorePath) {
    $KeystorePath = Join-Path $Here "techniwhen-release.keystore"
}

$env:JAVA_HOME = $JavaHome
$env:PATH = (Join-Path $JavaHome "bin") + ";" + $env:PATH
$PortableNode = Join-Path $Root "tools\node"
if (Test-Path $PortableNode) {
    $env:PATH = "$PortableNode;" + $env:PATH
}

if ($Style -eq "studio") {
    $PackageName = "com.techniwhen.studio"
    $AppLabel = "techniwhen Studio"
    $VersionCode = "301"
    $VersionName = "3.0.0-studio"
    $ApkFileName = "techniwhen-v3.0.0-studio.apk"
} else {
    $PackageName = "com.techniwhen.app"
    $AppLabel = "techniwhen"
    $VersionCode = "300"
    $VersionName = "3.0.0"
    $ApkFileName = "techniwhen-v3.0.0.apk"
}

Write-Host "==> 1/7 Web bundle (Style: $Style, Package: $PackageName)"
if (-not $SkipWebBuild) {
    Push-Location $WebDir
    try {
        npm.cmd run build:android
        if ($LASTEXITCODE -ne 0) { throw "Web Android build failed with exit code $LASTEXITCODE" }
    } finally {
        Pop-Location
    }
}

if (Test-Path $OutDir) { Remove-Item -Recurse -Force $OutDir }
$WorkRes = Join-Path $OutDir "work\res"
$WorkSrc = Join-Path $OutDir "work\src"
$GenDir = Join-Path $OutDir "gen"
$ClassesDir = Join-Path $OutDir "classes"
$DexDir = Join-Path $OutDir "dex"
$AssetsWebDir = Join-Path $OutDir "assets\web"

New-Item -ItemType Directory -Force -Path $WorkRes, $WorkSrc, $GenDir, $ClassesDir, $DexDir, $AssetsWebDir | Out-Null
Copy-Item -Recurse -Force (Join-Path $WebDir "dist-android\*") $AssetsWebDir
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $AssetsWebDir "sw.js")

Copy-Item -Recurse -Force (Join-Path $Here "res\*") $WorkRes
$WorkManifest = Join-Path $OutDir "work\AndroidManifest.xml"
$ManifestText = Get-Content -Raw -Encoding UTF8 (Join-Path $Here "AndroidManifest.xml")
$ManifestText = $ManifestText -replace 'package="[^"]+"', "package=`"$PackageName`""
$ManifestText = $ManifestText -replace 'android:versionCode="[^"]+"', "android:versionCode=`"$VersionCode`""
$ManifestText = $ManifestText -replace 'android:versionName="[^"]+"', "android:versionName=`"$VersionName`""
[System.IO.File]::WriteAllText($WorkManifest, $ManifestText, (New-Object System.Text.UTF8Encoding($false)))

$StringsPath = Join-Path $WorkRes "values\strings.xml"
$StringsText = Get-Content -Raw -Encoding UTF8 $StringsPath
$StringsText = $StringsText -replace '<string name="app_name">[^<]*</string>', "<string name=`"app_name`">$AppLabel</string>"
[System.IO.File]::WriteAllText($StringsPath, $StringsText, (New-Object System.Text.UTF8Encoding($false)))

$PkgSubPath = $PackageName -replace '\.', '\'
$TargetJavaDir = Join-Path $WorkSrc $PkgSubPath
New-Item -ItemType Directory -Force -Path $TargetJavaDir | Out-Null
Get-ChildItem (Join-Path $Here "src\com\techniwhen\app\*.java") | ForEach-Object {
    $srcText = Get-Content -Raw -Encoding UTF8 $_.FullName
    $srcText = $srcText -replace 'package com\.techniwhen\.app;', "package $PackageName;"
    if ($_.Name -eq "BuildInfo.java") {
        $srcText = $srcText -replace 'VERSION_NAME = "[^"]+";', "VERSION_NAME = `"$VersionName`";"
    }
    [System.IO.File]::WriteAllText((Join-Path $TargetJavaDir $_.Name), $srcText, (New-Object System.Text.UTF8Encoding($false)))
}

Write-Host "==> 2/7 Compile resources (aapt2)"
$CompiledResZip = Join-Path $OutDir "compiled-res.zip"
& $Aapt2 compile --dir $WorkRes -o $CompiledResZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "==> 3/7 Link resources + manifest (aapt2)"
$UnsignedBase = Join-Path $OutDir "unsigned-base.apk"
& $Aapt2 link `
    -I $PlatformJar `
    --manifest $WorkManifest `
    --java $GenDir `
    --min-sdk-version 26 `
    --target-sdk-version 34 `
    -A (Join-Path $OutDir "assets") `
    -o $UnsignedBase `
    $CompiledResZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "==> 4/7 Compile Java sources (javac)"
$JavaFiles = Get-ChildItem -Recurse -Path $WorkSrc, $GenDir -Filter "*.java" | Select-Object -ExpandProperty FullName
$SourcesTxt = Join-Path $OutDir "sources.txt"
[System.IO.File]::WriteAllLines($SourcesTxt, $JavaFiles, (New-Object System.Text.UTF8Encoding($false)))
& $Javac -nowarn -Xlint:-options -encoding UTF-8 -source 11 -target 11 -classpath $PlatformJar -d $ClassesDir "@$SourcesTxt"
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "==> 5/7 Dex bytecode (d8)"
$ClassFiles = Get-ChildItem -Recurse -Path $ClassesDir -Filter "*.class" | Select-Object -ExpandProperty FullName
& $JavaExe -cp $D8Jar com.android.tools.r8.D8 --release --min-api 26 --lib $PlatformJar --output $DexDir $ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "==> 6/7 Package classes.dex + zipalign"
$UnalignedApk = Join-Path $OutDir "unaligned.apk"
Copy-Item -Force $UnsignedBase $UnalignedApk
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($UnalignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
    $dexPath = Join-Path $DexDir "classes.dex"
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $dexPath, "classes.dex", [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
} finally {
    $zip.Dispose()
}

$AlignedApk = Join-Path $OutDir "aligned.apk"
$PythonExe = Join-Path $Root "notifier\.venv\Scripts\python.exe"
if (-not (Test-Path $PythonExe)) { $PythonExe = "python" }
& $PythonExe (Join-Path $Here "zipalign.py") $UnalignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign.py failed" }

Write-Host "==> 7/7 Sign and verify APK (apksigner)"
if (-not (Test-Path $KeystorePath)) {
    & $Keytool -genkeypair -noprompt `
        -keystore $KeystorePath `
        -storepass $KeystorePass `
        -keypass $KeystorePass `
        -alias $KeyAlias `
        -keyalg RSA -keysize 2048 -validity 10000 `
        -dname "CN=techniwhen, OU=techniwhen, O=Curium, C=IL"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

$FinalApk = Join-Path $OutDir $ApkFileName
& $JavaExe -jar $ApkSignerJar sign `
    --ks $KeystorePath `
    --ks-pass "pass:$KeystorePass" `
    --ks-key-alias $KeyAlias `
    --min-sdk-version 26 `
    --out $FinalApk `
    $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

& $JavaExe -jar $ApkSignerJar verify --print-certs $FinalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

$SizeMB = [Math]::Round((Get-Item $FinalApk).Length / 1MB, 2)
Write-Host "SUCCESS: $FinalApk ($SizeMB MB)"
