# Using Satellite Collocation Predictor

[Home](../README.md) · [简体中文](User-Guide-ZH.md) · [Methods](Methods.md)

## Installation

Download the x64 installer and its matching `.sha256` file from the same release. In PowerShell, run these commands in the download folder.

```powershell
$file = 'SCP-Research-1.0-Windows-x64-Setup.exe'
$expected = ((Get-Content "$file.sha256" -Raw) -split '\s+')[0]
(Get-FileHash $file -Algorithm SHA256).Hash -eq $expected
```

A result of `True` means the file matches that checksum. A checksum alone cannot identify the publisher. If it differs, do not run the file. This build is unsigned.

Choose a dedicated writable installation directory. The default is `%LOCALAPPDATA%\Programs\SCP-Research`. SCP opens in English by default. Choose **中文** to switch to Chinese. The desktop app remembers your choice and opens the viewer in the same language. Open the release statement with the desktop copyright button or the viewer's ⓘ button.

![SCP desktop](images/desktop-en.png)

## Find a pair of observations

1. Pick one UTC day and **FY-3H**. Choose **All crossings** to include every eligible partner. To calculate only one combination, use the pair controls in **Forecast records**.
2. Select **Start forecast**. The log reports downloads, failures, progress and skipped work. Runs cover 1–366 inclusive UTC dates, ending no later than six days beyond today. **Stop** interrupts the job. A later submission can finish missing work.
3. Open **View forecasts**. Select a pair and maximum time offset, then search. Drag across the timeline to narrow both the table and map selection. Double-click to return to the full query.
4. Choose a row. In a polar event, read each pass time separately. The offset is the second time minus the first. Track arrows indicate flight direction. The tracks drawn around the crossing can extend beyond the screening windows.
5. For a GEO candidate, compare the polar pass against the estimated scan time. The offset is the GEO estimate minus the polar time. Check both window columns before selecting observation files. Times may straddle midnight.

![FY-4B GIIRS candidate with the nominal scan area and polar track](images/geo-en.png)

### Inspect the tracks

Open **Details** to switch between global, Arctic and Antarctic projections. SCP draws tracks and flight directions on NASA Blue Marble imagery without political boundaries or place labels.

![Global projection with the daily ground tracks](images/tracks-en.png)

## Daily output and recovery

By default SCP stores orbital elements in `OrbitElements` and daily results in `ForecastResults` under the installation folder. On first launch after upgrading, SCP renames the previous default folders if both paths are still set to their defaults and the destination is available. It keeps custom paths and never merges folders.

A typical daily file is `ForecastResults/FY3H_FY4B/2026-11-01.csv`. SCP uses one folder per pair and one CSV per nonempty UTC day. The viewer keeps five-minute SNO-X members, while the daily file merges consecutive members. A web export reflects the selected query and viewer language.

Daily CSV files use the language of the desktop app or web viewer that started the forecast. Changing language during a run affects the next job. To translate existing daily files, switch the desktop language and submit the same dates and pairs again. SCP uses the saved archives and preserves manually edited CSV files. The viewer's gap-fill buttons leave existing files in place.

Back up the entire results folder, including the hidden `.scp` archive. A missing CSV can mean no events or incomplete computation. **Forecast records** opens on the current UTC year. Use the arrows or year selector to browse all twelve months of another year. The legend counts the displayed year. The table and backfill actions follow the date filter. Adjust the filter to include a day before filling it. Use **Fill this day**, **Fill pair gaps** or **Fill filtered gaps**. To restore a missing CSV from an existing archive, submit the same dates in the desktop app.

![Daily coverage and pair selection](images/records-en.png)

## Settings and troubleshooting

- **Missing elements.** Check the satellite and date in the log. Retry later or point the elements folder to an existing cache. Launch `SCP.exe --offline` for local data only. The map works offline.
- **Viewer unavailable.** Keep the desktop app running and reopen the viewer from it. SCP listens on the loopback interface. If port 8767 is busy, it can switch ports. Set a preferred browser-compatible port from 1024 to 65535. The request timeout is 5–120 seconds per download.
- **Changed parameters.** Select a new results folder before recalculating. Changing a folder does not copy old records. Reinstalling or uninstalling preserves data and user settings.
- **Not applicable.** Some model periods exclude a pair. Other eligible pairs can still run. See [model limits](Methods.md).

![About SCP and the personal release statement](images/about-en.png)
