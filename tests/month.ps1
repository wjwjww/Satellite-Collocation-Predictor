param([Parameter(Mandatory=$true)][string]$Install)
$day='2026-11-01'
$ErrorActionPreference='Stop'
$root=(Resolve-Path $Install).Path
$top=Get-Content "$PSScriptRoot\ui.ps1" -Raw
$probe=$top.Substring($top.IndexOf('Add-Type -TypeDefinition'),$top.IndexOf('function Save-PanelImage')-$top.IndexOf('Add-Type -TypeDefinition'))
. ([scriptblock]::Create($probe))
$client=[System.Net.Http.HttpClient]::new()
$watch=[Diagnostics.Stopwatch]::StartNew()
$process=Start-Process -FilePath "$root\SCP.exe" -WorkingDirectory $root -ArgumentList '--offline' -WindowStyle Hidden -PassThru
$h=0
try {
 do{
  Start-Sleep -Milliseconds 10
  if($process.HasExited -or $watch.Elapsed.TotalSeconds -gt 20){throw 'Timed out opening isolated window'}
  try{$h=Get-TestWindow}catch{continue}
  $log=[WinProbe]::GetDlgItem($h,40)
 }until($h -and $log -and (Read-PanelText $log).Contains('http://127.0.0.1:'))
 $ready=$watch.Elapsed.TotalSeconds
 $null=(Read-PanelText $log) -match 'http://127.0.0.1:(\d+)/'
 $base=$Matches[0]
 $record=$client.GetStringAsync($base+"api/records?start=$day&end=$day").Result|ConvertFrom-Json
 $client.DefaultRequestHeaders.Add("X-Orbit-Session",[string]$record.session)
 $client.DefaultRequestHeaders.Add("Origin",$base.TrimEnd('/'))
 $body=@{start='2026-11-01';end='2026-11-30';mode='all';satellite='ALL';pair=''}|ConvertTo-Json
 $req=[System.Net.Http.StringContent]::new($body,[Text.Encoding]::UTF8,'application/json')
 $run=$watch.Elapsed.TotalSeconds
 $resp=$client.PostAsync($base+"api/records/backfill",$req).Result
 if($resp.Content.ReadAsStringAsync().Result -notmatch 'started'){throw 'Task did not start'}
 do{
  Start-Sleep -Milliseconds 15
  $state=$client.GetStringAsync($base+"api/records/status").Result | ConvertFrom-Json
  if($watch.Elapsed.TotalSeconds -gt 300){throw 'Test timeout'}
 }until (!$state.active)
 $watch.Stop()
 $txt=$state|ConvertTo-Json; if($state.status -ne 'COMPLETE'){throw $txt}
 $process.Refresh()
 [pscustomobject]@{day=$day;seconds=$watch.Elapsed.TotalSeconds;launch=$ready;forecast=$watch.Elapsed.TotalSeconds-$run;peakMB=$process.PeakWorkingSet64/1MB}|ConvertTo-Json|Tee-Object -FilePath "$root\benchmark.json"
 $txt|Set-Content "$root\benchmark.out"
 if($state.completed -ne 30){throw 'Incomplete month'}
 $english=(Read-PanelText $h) -eq 'Satellite Collocation Predictor (SCP)'
 $expected=if($english){@{17='Satellite 1';26='Polar satellite'}}else{@{17='卫星1';26='极轨卫星'}}
 $counts=@{17=0;26=0}
 foreach($csv in Get-ChildItem -LiteralPath "$root\ForecastResults" -Filter '2026-11-*.csv' -File -Recurse){
  $cols=[IO.File]::ReadLines($csv.FullName).GetEnumerator()
  try{
   if(!$cols.MoveNext()){throw "Empty CSV $csv"}
   $fields=$cols.Current.Split(',')
   if($fields[0] -cne $expected[$fields.Length] -or !$cols.MoveNext()){throw "Invalid CSV or language $csv"}
   $counts[$fields.Length]++
  }finally{$cols.Dispose()}
 }
 if(!$counts[17] -or !$counts[26]){throw 'Missing polar or GEO CSVs'}
 Write-Output "CSV English=$english, polar=$($counts[17]), GEO=$($counts[26])"
 $query='api/orbit-home?start_date=2026-11-01&end_date=2026-11-30&mode=SNOX&size=200&page='
 $rows=[Collections.Generic.List[object]]::new()
 $page=0
 do{
  $res=$client.GetStringAsync($base+$query+$page).Result | ConvertFrom-Json -DateKind String
  if($res.page -ne $page){throw 'Pagination'}
  foreach($event in $res.events){$rows.Add($event)}
  $page++
 }while($rows.Count -lt $res.event_total)
 if($rows.Count -ne $res.event_total){throw 'Missing events'}
 ConvertTo-Json -InputObject $rows -Depth 14 -Compress|Set-Content "$root\snox.json" -Encoding utf8NoBOM
 Write-Output "SNO-X 5min members $($rows.Count)"
 $retry=[System.Net.Http.StringContent]::new($body,[Text.Encoding]::UTF8,'application/json')
 $repeat=$client.PostAsync($base+"api/records/backfill",$retry).Result.Content.ReadAsStringAsync().Result
 if($repeat -notmatch 'complete'){throw "Unexpected rerun $repeat"}
 Write-Output "Second run $repeat"
 $txt.Split([char]10)|Select-Object -Last 3
}finally{
 $client.Dispose()
 if($h){[void][WinProbe]::PostMessageW($h,16,0,0)}
 $process.WaitForExit(12000)
}
