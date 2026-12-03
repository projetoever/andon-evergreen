param(
    [switch]$Worker,
    [string]$MutexName,
    [string]$SignalDirectory
)
$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
. (Join-Path $repoRoot "scripts\Andon.Runtime.Common.ps1")

if ($Worker) {
    $handle = $null
    $owned = $false
    try {
        if ([System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value -ne "S-1-5-18") {
            throw "Worker must run as SYSTEM."
        }
        $handle = Open-AndonWatchdogMutex -Name $MutexName -AccessRetrySeconds 0
        $owned = $handle.WaitOne(0, $false)
        if (!$owned) { throw "SYSTEM failed to acquire the test mutex." }
        Set-Content -LiteralPath (Join-Path $SignalDirectory "ready") -Value "SYSTEM" -Encoding ASCII
        $deadline = [DateTime]::UtcNow.AddSeconds(45)
        while (!(Test-Path -LiteralPath (Join-Path $SignalDirectory "release"))) {
            if ([DateTime]::UtcNow -gt $deadline) { throw "Release signal timed out." }
            Start-Sleep -Milliseconds 100
        }
        $handle.ReleaseMutex()
        $owned = $false
        Set-Content -LiteralPath (Join-Path $SignalDirectory "done") -Value "OK" -Encoding ASCII
    } catch {
        Set-Content -LiteralPath (Join-Path $SignalDirectory "error") -Value $_.Exception.ToString() -Encoding UTF8
        throw
    } finally {
        if ($owned) { $handle.ReleaseMutex() }
        if ($null -ne $handle) { $handle.Dispose() }
    }
    exit 0
}

function Assert-Test {
    param([bool]$Condition, [string]$Message)
    if (!$Condition) { throw $Message }
}
function Wait-TestFile {
    param([string]$Name, [int]$Seconds = 30)
    $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
    while ([DateTime]::UtcNow -lt $deadline) {
        $errorFile = Join-Path $SignalDirectory "error"
        if (Test-Path -LiteralPath $errorFile) { throw (Get-Content -LiteralPath $errorFile -Raw) }
        if (Test-Path -LiteralPath (Join-Path $SignalDirectory $Name)) { return }
        Start-Sleep -Milliseconds 100
    }
    throw "Timed out waiting for $Name"
}

# Simulate an inaccessible legacy mutex without touching the production name.
$legacyName = "Global\ANDON_Test_Legacy_" + [guid]::NewGuid().ToString("N")
$legacyAcl = [System.Security.AccessControl.MutexSecurity]::new()
$legacyAcl.SetAccessRuleProtection($true, $false)
$legacySid = [System.Security.Principal.SecurityIdentifier]::new("S-1-5-18")
$legacyRule = [System.Security.AccessControl.MutexAccessRule]::new(
    $legacySid, [System.Security.AccessControl.MutexRights]::FullControl,
    [System.Security.AccessControl.AccessControlType]::Allow
)
$legacyAcl.AddAccessRule($legacyRule)
$created = $false
$legacy = [System.Threading.Mutex]::new($true, $legacyName, [ref]$created, $legacyAcl)
try {
    Assert-Test $created "Legacy fixture must be a fresh mutex."
    $denied = $false
    $unexpected = $null
    try {
        $unexpected = Open-AndonWatchdogMutex -Name $legacyName -AccessRetrySeconds 0
    } catch [System.UnauthorizedAccessException] {
        $denied = $_.Exception.Message -match "mutex global"
    } finally {
        if ($null -ne $unexpected) { $unexpected.Dispose() }
    }
    Assert-Test $denied "Legacy ACL denial must fail closed, never create a second lock."
} finally {
    $legacy.ReleaseMutex()
    $legacy.Dispose()
}
$reopened = Open-AndonWatchdogMutex -Name $legacyName -AccessRetrySeconds 0
try {
    Assert-Test ($reopened.WaitOne(0, $false)) "Same name must be usable after legacy handle closes."
    $reopened.ReleaseMutex()
} finally { $reopened.Dispose() }

# Actual cross-account test: a SYSTEM scheduled task creates and owns the
# global mutex; the elevated CI PowerShell must open it with minimal rights.
$id = [guid]::NewGuid().ToString("N")
$MutexName = "Global\ANDON_Test_Watchdog_" + $id
$taskName = "ANDON-Test-Mutex-" + $id
$SignalDirectory = Join-Path $env:ProgramData ("ANDON-Test-Mutex-" + $id)
New-Item -ItemType Directory -Path $SignalDirectory -Force | Out-Null
$parent = $null
$parentOwned = $false
try {
    $exe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
    $args = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Worker -MutexName "{1}" -SignalDirectory "{2}"' -f $PSCommandPath, $MutexName, $SignalDirectory
    $action = New-ScheduledTaskAction -Execute $exe -Argument $args
    $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
    Register-ScheduledTask -TaskName $taskName -Action $action -Principal $principal -Force | Out-Null
    Start-ScheduledTask -TaskName $taskName
    Wait-TestFile -Name "ready"
    $parent = Open-AndonWatchdogMutex -Name $MutexName -AccessRetrySeconds 0
    $parentOwned = $parent.WaitOne(0, $false)
    Assert-Test (!$parentOwned) "Administrator must not acquire the mutex while SYSTEM owns it."
    Set-Content -LiteralPath (Join-Path $SignalDirectory "release") -Value "release" -Encoding ASCII
    Wait-TestFile -Name "done"
    $parentOwned = $parent.WaitOne(5000, $false)
    Assert-Test $parentOwned "Administrator must acquire the same mutex after SYSTEM releases it."
    $parent.ReleaseMutex()
    $parentOwned = $false
    Write-Host "Watchdog mutex: legacy ACL fail-closed and real SYSTEM/administrator exclusion PASS."
} finally {
    if ($parentOwned) { $parent.ReleaseMutex() }
    if ($null -ne $parent) { $parent.Dispose() }
    Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $SignalDirectory -Recurse -Force -ErrorAction SilentlyContinue
}
