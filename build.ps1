param(
  [ValidateSet('All','Windows','Android')] [string]$Target='All',
  [string]$WebViewSDK,
  [string]$AndroidSDK=$env:ANDROID_HOME,
  [string]$Jdk=$env:JAVA_HOME,
  [string]$SigningKey=$env:LOOPDECK_KEY,
  [switch]$TestApp
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
foreach ($asset in @('index.html','app.js','beatles.js','library.js','device.js','mobile.css')) {
  if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot "web\$asset") -PathType Leaf)) {
    throw "Missing web\$asset. Check that the source checkout is complete."
  }
}
$release=(Get-Content -LiteralPath (Join-Path $PSScriptRoot 'VERSION') -Raw).Trim()
if($release -notmatch '^(20[0-9]{2})\.([0-9]{2})\.([0-9]{2})\.([1-9][0-9]{0,2})$'){
  throw 'VERSION must be YYYY.MM.DD.N with a daily build number from 1 to 999.'
}
$date=[DateTime]::ParseExact($release.Substring(0,10),'yyyy.MM.dd',[Globalization.CultureInfo]::InvariantCulture)
$daily=[int]$release.Split('.')[3]
# Use numeric components in the Windows manifest. Android keeps the display string.
$winVersion="$($date.Year).$($date.Month).$($date.Day).$daily"
$androidCode=(($date.Year-2000)*10000+$date.Month*100+$date.Day)*1000+$daily
Write-Host "Loopdeck $release (Android code $androidCode)"
$build=Join-Path $PSScriptRoot 'build'
New-Item -ItemType Directory -Force $build | Out-Null
function Invoke-BuildTool([string]$Bin,[string[]]$Arguments) {
  & $Bin @Arguments
  if($LASTEXITCODE -ne 0){throw "$Bin failed ($LASTEXITCODE)"}
}
if($Target -ne 'Android'){
  if(!$WebViewSDK){
    $WebViewSDK=Join-Path $build 'sdk'
    $package=Join-Path $build 'webview.zip'
    if(!(Test-Path $package)){
      Invoke-WebRequest -UseBasicParsing 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg' -OutFile $package
    }
    if((Get-FileHash $package).Hash -ne '5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA'){throw 'SDK checksum failed'}
    Expand-Archive -Path $package -DestinationPath $WebViewSDK -Force
  }
  $lib=Join-Path $WebViewSDK 'lib\net462'
  & "$PSScriptRoot\windows\icon.ps1" $build
  $exe='Loopdeck.exe'
  $opts=@('/nologo','/target:winexe','/platform:x64','/optimize+','/win32manifest:build\Loopdeck.manifest','/win32icon:build\icon.ico','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.dll','/r:System.Core.dll')
  $identity=(Get-Content -Raw -LiteralPath 'windows\Loopdeck.manifest').Replace('@VERSION@',$winVersion)
  [IO.File]::WriteAllText("$build\Loopdeck.manifest",$identity)
  $attributes=@(
    'using System.Reflection;',
    "[assembly: AssemblyVersion(`"$winVersion`")]",
    "[assembly: AssemblyFileVersion(`"$winVersion`")]",
    "[assembly: AssemblyInformationalVersion(`"$release`")]"
  )
  $attributes | Set-Content -Encoding ASCII -LiteralPath "$build\Version.cs"
  if($TestApp){$exe='StudioTest.exe';$opts+='/define:TEST'}
  foreach($dll in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')){
    $opts+=@("/r:$lib\$dll","/resource:$lib\$dll,$dll")
  }
  foreach($file in (Get-ChildItem web -File)){$opts+="/resource:web\$($file.Name),$($file.Name)"}
  $opts+=@("/resource:$WebViewSDK\runtimes\win-x64\native\WebView2Loader.dll,WebView2Loader.dll","/resource:$WebViewSDK\LICENSE.txt,LICENSE.txt","/out:build\$exe",'windows\Loopdeck.cs')
  $opts+='build\Version.cs'
  if($TestApp){$opts+='tests\TestRunner.cs'}
  Invoke-BuildTool "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" $opts
  Get-Item "build\$exe" | Select-Object Name,Length
}
if($Target -ne 'Windows'){
  if(!$AndroidSDK -or !$Jdk){throw 'Set ANDROID_HOME and JAVA_HOME first.'}
  $tools=Join-Path $AndroidSDK 'build-tools\35.0.0'
  $android=Join-Path $AndroidSDK 'platforms\android-35\android.jar'
  $java=Join-Path $Jdk 'bin\java.exe'
  $tmp=Join-Path $build ("apk-"+[guid]::NewGuid().ToString('N').Substring(0,8))
  New-Item -ItemType Directory -Force "$tmp\classes","$tmp\dex" | Out-Null
  Invoke-BuildTool "$tools\aapt2.exe" @('compile','--dir','android\res','-o',"$tmp\res.zip")
  Invoke-BuildTool "$tools\aapt2.exe" @('link','--version-code',"$androidCode",'--version-name',$release,'-o',"$tmp\base.apk",'-I',$android,'--manifest','android\AndroidManifest.xml','-A','web',"$tmp\res.zip")
  Invoke-BuildTool "$Jdk\bin\javac.exe" @('-encoding','UTF-8','-source','8','-target','8','-bootclasspath',"$tools\core-lambda-stubs.jar;$android",'-d',"$tmp\classes",'android\Studio.java')
  Invoke-BuildTool "$Jdk\bin\jar.exe" @('cf',"$tmp\studio.jar",'-C',"$tmp\classes",'.')
  Invoke-BuildTool $java @('-cp',"$tools\lib\d8.jar",'com.android.tools.r8.D8','--release','--min-api','26','--lib',$android,'--output',"$tmp\dex","$tmp\studio.jar")
  Invoke-BuildTool "$Jdk\bin\jar.exe" @('uf',"$tmp\base.apk",'-C',"$tmp\dex",'classes.dex')
  Invoke-BuildTool "$tools\zipalign.exe" @('-p','4',"$tmp\base.apk","$tmp\aligned.apk")
  if(!$SigningKey -or !$env:LOOPDECK_PASSWORD){throw 'Provide a PKCS12 keystore via LOOPDECK_KEY and set LOOPDECK_PASSWORD to sign your build.'}
  $apk=Join-Path $build 'Loopdeck.apk'
  $sign="$tools\lib\apksigner.jar"
  Invoke-BuildTool $java @('-jar',$sign,'sign','--ks',$SigningKey,'--ks-pass','env:LOOPDECK_PASSWORD','--v4-signing-enabled','false','--out',$apk,"$tmp\aligned.apk")
  Invoke-BuildTool $java @('-jar',$sign,'verify','--verbose','--print-certs',$apk)
  Invoke-BuildTool "$tools\zipalign.exe" @('-c','4',$apk)
  Get-Item $apk | Select-Object Name,Length
}
