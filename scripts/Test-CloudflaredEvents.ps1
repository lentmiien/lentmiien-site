# Read-only post-change check. Never emit command lines, event objects or exception details.
param([switch]$Retired)
$ErrorActionPreference = 'Stop'
$end = [DateTime]::UtcNow
$start = $end.AddMinutes(-5)
$literalFlag = '(?i)(?<![\w-])--token(?![\w-])'

function Read-RecentEvents([string]$Channel) {
  $oldest = Get-WinEvent -LogName $Channel -Oldest -MaxEvents 1
  if (!$oldest.TimeCreated -or $oldest.TimeCreated.ToUniversalTime() -gt $start) { throw 'Incomplete history' }
  $filter = @{ LogName = $Channel; StartTime = $start; EndTime = $end }
  if ($Channel -eq 'System') { $filter.Id = @(7031, 7034); $filter.ProviderName = 'Service Control Manager' }
  try {
    $events = @(Get-WinEvent -FilterHashtable $filter -MaxEvents 4097)
  } catch {
    if ($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound,*') { return }
    throw
  }
  if ($events.Count -gt 4096) { throw 'Event limit exceeded' }
  return $events
}

try {
  $service = Get-CimInstance -ClassName Win32_Service -Filter "Name='Cloudflared'" -OperationTimeoutSec 15
  if ($service -and [string]::IsNullOrWhiteSpace($service.PathName)) { throw 'Missing service configuration' }
  $literal = [bool]($service.PathName -match $literalFlag)
  $fileFlag = [bool]($service.PathName -match '(?i)(?:^|\s)--token-file(?:\s+|=)(?:"[^"]+"|[^"\s-]\S*)(?:\s|$)')
  $running = $service.State -eq 'Running'
  $expected = $running -and $fileFlag
  if ($Retired) {
    $expected = !$service -or ($service.State -eq 'Stopped' -and $service.StartMode -eq 'Disabled')
  }

  $checked = 0
  $flagged = 0
  $errors = 0
  foreach ($event in (Read-RecentEvents 'Application')) {
    if ($event.ProviderName -notmatch 'cloudflared') { continue }
    $checked++
    if ($event.Level -in @(1, 2)) { $errors++ }
    # Inspect insertion data even when Windows cannot render the message.
    if ($event.ToXml() -match $literalFlag -or $event.Message -match $literalFlag) { $flagged++ }
  }
  $crashes = 0
  foreach ($event in (Read-RecentEvents 'System')) {
    $name = $event.Properties[0].Value
    if (!$name) { throw 'Missing service identity' }
    if ($name -eq $service.DisplayName -or $name -match 'cloudflared') { $crashes++ }
  }
  $ok = $expected -and !$literal -and !$flagged -and !$crashes
  [ordered]@{
    ok = $ok; fromUtc = $start.ToString('o'); throughUtc = $end.ToString('o')
    servicePresent = [bool]$service; running = $running; literalTokenFlag = $literal; tokenFileFlag = $fileFlag
    automatic = $service.StartMode -eq 'Auto'; disabled = $service.StartMode -eq 'Disabled'
    applicationErrors = $errors
    applicationEvents = $checked; literalTokenEvents = $flagged; unexpectedTerminations = $crashes
  } | ConvertTo-Json -Compress
  if (!$ok) { exit 1 }
  exit 0
} catch {
  [Console]::Error.WriteLine('Cloudflared check incomplete. Verify local service and event access, channel history and event volume.')
  exit 2
}
