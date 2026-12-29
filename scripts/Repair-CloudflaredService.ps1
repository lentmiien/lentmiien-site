# See documentation/production-log-review-2026-12-29.md before using this on Windows.
# Only replaces a standard legacy registration. Never run or print the command line.
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('Retire', 'TokenFile')]
  [string]$Mode,
  [switch]$Apply
)
$ErrorActionPreference = 'Stop'

function Read-Connector {
  Get-CimInstance -ClassName Win32_Service -Filter "Name='Cloudflared'" -OperationTimeoutSec 15
}

$failure = 'Unable to inspect the local Cloudflared service.'
try {
  $service = Read-Connector
  $failure = 'Expected the standard LocalSystem Cloudflared service with a literal tunnel token. Review custom installations manually.'
  if ($service.Name -ne 'Cloudflared' -or $service.StartName -ne 'LocalSystem') { throw 'Unsupported service' }

  # Keep only a quoted or unambiguous absolute Windows executable path. Reject
  # wrappers, unquoted spaces, custom flags and unexpected trailing arguments.
  $exe = '[A-Za-z]:\\(?:[^\\/:*?"<>|%\x00-\x1f]+\\)*cloudflared(?:-windows-amd64)?\.exe'
  $legacy = '^(?<quote>"?)(?<exe>' + $exe + ')\k<quote> +tunnel +run +--token(?: +|=)[A-Za-z0-9+/_-]+={0,2}\z'
  $match = [regex]::Match($service.PathName, $legacy, 'IgnoreCase')
  $path = $match.Groups['exe'].Value
  if (!$match.Success -or (!$match.Groups['quote'].Value -and $path -match '\s') -or $path -match '[. ]\\') {
    throw 'Unsupported arguments'
  }
  $replacement = '"' + $path + '"'
  if ($Mode -eq 'TokenFile') {
    $replacement += ' tunnel run --token-file "C:\ProgramData\CloudflaredPrivate\tunnel.token"'
  }
  if (!$Apply) {
    Write-Output "Preview: $Mode would remove the literal token from the registration. No changes made."
    exit 0
  }

  $failure = 'Apply requires a stopped, disabled connector. Confirm independent access and intended tunnel ownership first.'
  if ($service.State -ne 'Stopped' -or $service.StartMode -ne 'Disabled') { throw 'Active service' }

  $failure = 'Cloudflared registration change or verification failed. Check service permissions and state locally before proceeding.'
  $result = Invoke-CimMethod -InputObject $service -MethodName Change -Arguments @{ PathName = $replacement } -OperationTimeoutSec 15
  if ($result.ReturnValue -ne 0) { throw 'Change failed' }
  $updated = Read-Connector
  if ($updated.PathName -cne $replacement -or $updated.State -ne 'Stopped' -or $updated.StartMode -ne 'Disabled') {
    throw 'Verification failed'
  }
  Write-Output "Verified $Mode registration. Service remains stopped and disabled. Rotation and replica verification are separate."
  exit 0
} catch {
  [Console]::Error.WriteLine($failure)
  exit 1
}
