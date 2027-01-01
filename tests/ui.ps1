param([Parameter(Mandatory=$true)][string]$Install,[switch]$Online,[switch]$Web,[switch]$Fresh,[switch]$Profiles)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class WinProbe{
 [DllImport("user32.dll")]public static extern bool SetWindowPos(IntPtr h,IntPtr a,int x,int y,int w,int hh,uint flags);
 [DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int cmd);
 [DllImport("user32.dll")]public static extern IntPtr GetDlgItem(IntPtr h,int id);
 [DllImport("user32.dll")]public static extern IntPtr SendMessageW(IntPtr h,uint msg,IntPtr w,IntPtr l);
 [DllImport("user32.dll",EntryPoint="SendMessageW",CharSet=CharSet.Unicode)]public static extern IntPtr Read(IntPtr h,uint msg,IntPtr w,StringBuilder l);
 [DllImport("user32.dll",EntryPoint="SendMessageW",CharSet=CharSet.Unicode)]public static extern IntPtr Write(IntPtr h,uint msg,IntPtr w,string l);
 [DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,[Out] int[] box);
 [DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr dc,uint flags);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern IntPtr FindWindowW(string cls,string title);
 [DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint process);
 [DllImport("user32.dll")]public static extern bool PostMessageW(IntPtr h,uint msg,IntPtr w,IntPtr l);
}
"@
function Read-PanelText($h){
 $sb=[Text.StringBuilder]::new(60000)
 [void][WinProbe]::Read($h,13,60000,$sb)
 return $sb.ToString()
}
function Get-TestWindow([string[]]$titles=@('Satellite Collocation Predictor (SCP)','卫星轨道交叉预报')){
 foreach($title in $titles){
  $win=[WinProbe]::FindWindowW('SCP.Research.Main',$title)
  [uint32]$owner=0
  [void][WinProbe]::GetWindowThreadProcessId($win,[ref]$owner)
  if($owner -eq $process.Id){return $win}
 }
 throw "Test window unavailable $titles"
}
function Save-PanelImage($h,$name){
 $area=[int[]]::new(4)
 [void][WinProbe]::GetWindowRect($h,$area)
 $bmp=[Drawing.Bitmap]::new(($area[2]-$area[0]),($area[3]-$area[1]))
 $g=[Drawing.Graphics]::FromImage($bmp)
 $dc=$g.GetHdc()
 [void][WinProbe]::PrintWindow($h,$dc,2)
 $g.ReleaseHdc($dc)
 $bmp.Save("$pwd\build\$name.png")
 $g.Dispose();$bmp.Dispose()
}
$exe=(Resolve-Path (Join-Path $Install 'SCP.exe')).Path
$arg=if($Online -or $Fresh){'--test'}else{'--offline'}
$process=Start-Process -FilePath $exe -ArgumentList $arg -PassThru -WindowStyle Hidden
try{
 Start-Sleep -Seconds 2
 $h=Get-TestWindow
 $english=(Read-PanelText $h) -eq 'Satellite Collocation Predictor (SCP)'
 if(!(Test-Path -LiteralPath "$Install/settings.json") -and !$english){throw 'Expected English on first launch'}
 [void][WinProbe]::SetWindowPos($h,0,-8000,-8000,0,0,21)
 [void][WinProbe]::ShowWindow($h,8)
 Start-Sleep -Milliseconds 250
 $log=[WinProbe]::GetDlgItem($h,40)
 $output=Read-PanelText $log
 Write-Output $output
 if($output -notmatch 'http://127.0.0.1:(\d+)/'){throw 'Missing address'}
 $base=$Matches[0]
 $res=Invoke-RestMethod ($base+'health');$res.status
 if($Fresh){
  $day='2026-11-19'
  $record=Invoke-RestMethod ($base+"api/records?start=$day&end=$day")
  $headers=@{'X-Orbit-Session'=$record.session;Origin=$base.TrimEnd('/')}
  foreach($pair in 'FY3H_FY4B','FY3H_METOPSGA1'){
   $body=@{start=$day;end=$day;mode='all';satellite='FY3H';pair=$pair}|ConvertTo-Json
   $r=Invoke-RestMethod ($base+'api/records/backfill') -Headers $headers -ContentType 'application/json' -Method Post -Body $body
   for($i=0;$i -lt 120;$i++){
    Start-Sleep -Milliseconds 250
    if(!(Invoke-RestMethod ($base+'api/records/status')).active){break}
   }
  }
  Read-PanelText $log
  Get-ChildItem "$Install/ForecastResults" -Filter '*.csv' -File -Recurse|ForEach-Object {$_.FullName}
  [void][WinProbe]::SendMessageW($h,273,21,0)
  Start-Sleep -Milliseconds 600
  [void][WinProbe]::SendMessageW($h,273,22,0)
  Start-Sleep -Milliseconds 500
  $status=Invoke-RestMethod ($base+'api/records/status')
  Write-Output $status.status
 }elseif($Online){
  Save-PanelImage $h main
  $null=Invoke-RestMethod ($base+'api/satellite-overview')
  Start-Sleep -Seconds 18;Read-PanelText $log
  Save-PanelImage $h onlinelog
  [void][WinProbe]::SendMessageW($h,273,27,0)
  Start-Sleep -Milliseconds 300
  Save-PanelImage $h alternate
  [void][WinProbe]::SendMessageW($h,273,27,0)
 }else{
  Save-PanelImage $h main
  [void][WinProbe]::SendMessageW($h,273,26,0)
  $dlg=Get-TestWindow $(if($english){'Forecast settings'}else{'预报设置'})
  Save-PanelImage $dlg options
  $managerLabel=Read-PanelText ([WinProbe]::GetDlgItem($dlg,64))
  if($managerLabel -notin @('卫星与仪器管理','Satellites and instruments')){throw "Manager label: $managerLabel"}
  foreach($id in 51,52,53,54){Read-PanelText ([WinProbe]::GetDlgItem($dlg,$id))}
  [void][WinProbe]::Write([WinProbe]::GetDlgItem($dlg,53),12,0,"17")
  [void][WinProbe]::Write([WinProbe]::GetDlgItem($dlg,54),12,0,"28679")
  [void][WinProbe]::PostMessageW($dlg,273,1,0)
  Start-Sleep -Seconds 1
  $base='http://127.0.0.1:28679/'
  $q=$base+'api/records?start=2026-11-19&end=2026-11-19'
  $record=Invoke-RestMethod $q
  $headers=@{'X-Orbit-Session'=$record.session;Origin=$base.TrimEnd('/')}
  $body='{"start":"2026-11-19","end":"2026-11-19","mode":"all","satellite":"ALL","pair":""}'
  $r=Invoke-RestMethod ($base+'api/records/backfill') -Headers $headers -ContentType 'application/json' -Method Post -Body $body
  Write-Output $r.result
  Start-Sleep -Seconds 3
  $r2=Invoke-RestMethod ($base+'api/records/backfill') -Headers $headers -ContentType 'application/json' -Method Post -Body $body
  Write-Output $r2.result
  if($r2.result -ne 'complete'){throw 'Incomplete rerun'}
  if($Web){
   $dec=$body.Replace("2026-11-19","2026-12-06")
   $rd=Invoke-RestMethod ($base+'api/records/backfill') -Headers $headers -ContentType 'application/json' -Method Post -Body $dec
   for($attempt=0;$attempt -lt 60;$attempt++){
    Start-Sleep -Milliseconds 250
    if(!(Invoke-RestMethod ($base+'api/records/status')).active){break}
   }
   $records=Invoke-RestMethod ($base+'api/records?start=2026-12-06&end=2026-12-06')
   if(($records.rows|Where-Object {$_.days[0] -lt 0}).Count){throw 'Missing Dec 6 data'}
   $query='api/orbit-home?start_date=2026-11-19&end_date=2026-12-06'
   $rangeReply=Invoke-RestMethod ($base+$query+'&page=1')
   if($rangeReply.events.Count -ne 60 -or $rangeReply.page -ne 1 -or $rangeReply.timeline.Count -ne $rangeReply.event_total){throw 'Paging'}
   $x=Invoke-RestMethod ($base+$query+'&mode=SNOX')
   Write-Output "Polar timeline $($rangeReply.event_total), SNO-X $($x.event_total)"
   if(!$x.event_total){throw 'Missing SNOX'}
   $csv=Invoke-WebRequest ($base+'api/orbit-home/csv?start_date=2026-11-19&end_date=2026-12-06&lang=en')
   if(!($csv.Content.Contains('Window 1 start UTC')) -or !$csv.Content.Contains('SNO-X')){throw 'CSV'}

   & node tests/web.cjs $base
   if($LASTEXITCODE -ne 0){throw 'Browser test failed'}
   if($Profiles){
    & node tests/profiles.cjs $base
    if($LASTEXITCODE -ne 0){throw 'Manager tests failed'}
   }
  }
  Save-PanelImage $h after
  [void][WinProbe]::SendMessageW($h,273,27,0)
  if(((Read-PanelText $h) -eq 'Satellite Collocation Predictor (SCP)') -eq $english){throw 'Language switch failed'}
  Save-PanelImage $h alternate
  [void][WinProbe]::SendMessageW($h,273,27,0)
 }
}finally{
 if($h){
  if(((Read-PanelText $h) -eq 'Satellite Collocation Predictor (SCP)') -ne $english){[void][WinProbe]::SendMessageW($h,273,27,0)}
  [void][WinProbe]::PostMessageW($h,16,0,0)
 }
 Write-Output $process.WaitForExit(16000)
}

