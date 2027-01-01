# Satellite Collocation Predictor 1.1 · User guide

[Home](../README.md) · [简体中文](User-Guide-ZH.md) · [Methods](Methods.md)

SCP uses orbital elements to reconstruct past crossings or predict upcoming ones. Each polar SNO record gives a location and two pass times, with a candidate observation window for each satellite. In an SNO, the satellites observe the same area **nearly simultaneously**, within the allowed time difference. Observations of exactly the same point at the same instant are rare.

## Installation

Download the [Windows x64 installer and its checksum](https://github.com/wjwjww/Satellite-Collocation-Predictor/releases/tag/v1.1). Save both files in the same folder and run the following in PowerShell from that folder.

```powershell
$file = 'SCP-1.1-Windows-x64-Setup.exe'
$expected = ((Get-Content "$file.sha256" -Raw) -split '\s+')[0]
(Get-FileHash $file -Algorithm SHA256).Hash -eq $expected
```

A result of `True` means the file matches the published checksum. If the result is `False`, do not run the file. This build is unsigned. A checksum alone cannot identify the publisher.

Choose a dedicated writable directory. The default is `%LOCALAPPDATA%\Programs\SCP-Research`. To upgrade from the public 1.0 release, close SCP and install in the existing directory. Back up your [settings and data](#daily-output-and-recovery) first. SCP starts in English and remembers the language you select. Click **中文** for Chinese. The viewer follows the desktop language when opened from SCP.

![SCP desktop](images/desktop-en.png)

## Forecast and inspect events

1. **Choose the range.** Set the inclusive UTC dates, crossing type and satellite. Choose **All satellites** for all enabled pairs or a single satellite for its pairs. A run can cover 1–366 days and end up to six days ahead.
2. **Run the forecast.** Click **Start forecast**. The log shows progress, skipped pairs and element retrieval errors. Internet access is required for missing orbital elements and online catalog searches. Historical coverage varies. **Stop** interrupts the run. Submit the same dates again to complete any gaps.
3. **Query the event list.** Keep SCP running and click **View forecasts**. Choose the dates and satellite pair or GEO instrument. Set **Max offset** to 1, 5, 10 or 15 minutes and click **Search**. Select a row to see the location, flight direction and times on the map.
4. **Export CSV.** The export includes all records matching the query. Selecting a single row only changes the map. To export one pair, choose a specific polar pair or both the GEO instrument and the polar satellite.

### Read the FY-3H examples

The examples use 31 December 2026 UTC and a 15-minute limit. Open the linked CSVs to inspect the results offline. A new calculation may use different orbital elements.

- **[FY-3H × Metop-SG-A1](examples/FY3H_METOPSGA1_2026-12-31-en.csv)**. In the fourth SNO record, the tracks intersect at 72.230°S, 46.765°W. Metop-SG-A1 passes at 02:30:48.75 and FY-3H at 02:44:22.19. The signed offset is the second satellite’s time minus the first satellite’s time, about −813.4 s. Open **Details** to see both tracks, their crossing angle and each satellite’s candidate window.
- **[FY-3H × MTG-S1 / IRS](examples/FY3H_MTGS1_2026-12-31-en.csv)**. In the second record, FY-3H passes at 00:38:00. The estimated IRS scan time is 00:37:22. The offset is the GEO estimate minus the polar time, so −38 s means that IRS is expected to scan the area first. The map shows the coverage, sector and location of the smallest absolute offset in this window.

![FY-3H crossing LAC 3 in the MTG-S1 / IRS scan area](images/geo-en.png)

Use the location and **each satellite’s own UTC window** to find corresponding observations, including those on adjacent dates. For intercalibration or retrieval comparisons, check measured pixel locations, acquisition times, viewing geometry and quality flags. The length of a displayed ground track can exceed the candidate window.

In the polar **Details** view, switch between global, Arctic and Antarctic projections. Arrows indicate flight direction. SCP uses offline NASA Blue Marble imagery without country borders or place names.

![Daily ground tracks in the detailed view](images/tracks-en.png)

## Add satellites and instruments

SCP was developed for intercalibration of hyperspectral infrared sounders. Defaults use swath widths for HIRAS, IASI, IASI-NG and CrIS, plus scan models for GIIRS and IRS. Other sensors can be configured under **Settings → Satellites and instruments** or **Satellites → Manage satellites and instruments** in the viewer.

### Pair Aqua with MTG-I1 / FCI

1. In the polar tab, select Aqua. The program fills in its NORAD catalog ID. Enter the full cross-track swath of the sensor you plan to use, then click **Save and apply**. See [NASA’s MODIS specifications](https://modis.gsfc.nasa.gov/about/specifications.php) or look for *Swath* in [WMO OSCAR](https://space.oscar.wmo.int/instruments).
2. In the GEO tab, enable **Meteosat-12 / FCI**. Meteosat-12 is the operational name of MTG-I1. The preset uses the midpoint of each 10-minute full-disk cycle as the reference time. The full cycle is the candidate interval.
3. Return to the desktop app, select Aqua and **GEO crossings**, and run a forecast. Select Meteosat-12 / FCI in the viewer.

![Satellite list and cross-track swath settings](images/manager-en.png)

### Configure other pairs

- **Search.** Try a name, alias or catalog ID such as FY, FENGYUN 3 or NOAA-20. Hover over the question mark next to NORAD ID for help. Online searches send the query to [SatChecker](https://satchecker.readthedocs.io/en/latest/tools_satellites.html) with [CelesTrak](https://celestrak.org/satcat/search.php) as a fallback. Offline, use the built-in options or enter the ID manually.
- **Polar satellites.** Set one swath per satellite. Use **Edit swath** to change it. The width in kilometres is the total ground coverage perpendicular to flight. It affects the estimated polar-pair windows. The crossing coordinates and pass times depend on the tracks.
- **GEO instruments.** Choose **View** to check the nominal longitude, scan pattern and applicable dates. The nine optional [full-disk presets](Methods.md#full-disk-screening-presets) include Himawari-8 and -9 with their service handovers. Polar–GEO screening uses the polar ground track and the GEO scan schedule, independently of the polar swath.
- **Custom regional scans.** Choose **＋ Add sensor**. Obtain the slot, bounds, direction, cycle length, first UTC scan start and sweep duration from the operator. The model assumes a uniform sweep in latitude over a rectangle that does not cross the date line. The cycle must divide evenly into one day.

SCP automatically pairs enabled entries. Disabling or removing an entry preserves existing results. Swath or scan changes create separate archives. Export a backup before importing another list, which replaces the existing list after confirmation.

## Daily output and recovery

By default SCP stores orbital elements in `OrbitElements` and daily results in `ForecastResults` under the installation folder. On first launch after upgrading, SCP renames the previous default folders if both paths are still set to their defaults and the destination is available. It keeps custom paths and never merges folders.

A typical daily file is `ForecastResults/FY3H_FY4B/2026-11-01.csv`. SCP uses one folder per pair and one CSV per nonempty UTC day. The viewer keeps five-minute SNO-X members, while the daily file merges consecutive members. A web export reflects the selected query and viewer language.

Daily CSV files use the language of the desktop app or web viewer that started the forecast. Changing language during a run affects the next job. To translate unedited 1.1 daily files, switch the desktop language and submit the same dates and pairs again. SCP uses the saved archives and preserves manually edited CSV files. The viewer's gap-fill buttons leave existing files in place.

Back up the entire results folder, including the hidden `.scp` archive. A missing CSV can mean no events or incomplete computation. **Forecast records** opens on the current UTC year. Use the arrows or year selector to browse all twelve months of another year. The legend counts the displayed year. The table and backfill actions follow the date filter. Adjust the filter to include a day before filling it. Use **Fill this day**, **Fill pair gaps** or **Fill filtered gaps**. To restore a missing CSV from an existing archive, submit the same dates in the desktop app.

![Daily coverage and pair selection](images/records-en.png)

### Upgrading from 1.0

Back up your elements folder, the entire results folder (including the hidden `.scp` directory), `settings.json`, `satellites.json` and any `profiles.json` before upgrading. SCP reads existing archives and keeps the original 1.0 CSV files. To obtain the new format, query the saved records and export CSV from the viewer.

Polar CSVs still have 17 columns. GEO CSVs now have 25 columns instead of 26. The `Polar instrument` column was removed and `GIIRS cycle UTC` is now `Scan cycle UTC`. Update scripts that rely on column positions. Polar profiles use swath width, so event lists no longer carry sensor-specific operating status. Check instrument status and product availability before using the observations.

## Settings and troubleshooting

- **Missing elements.** Check the satellite and date in the log. Retry later or point the elements folder to an existing cache. Launch `SCP.exe --offline` for local data only. The map works offline.
- **Viewer unavailable.** Keep the desktop app running and reopen the viewer from it. SCP listens on the loopback interface. If port 8767 is busy, it can switch ports. Set a preferred browser-compatible port from 1024 to 65535. The request timeout is 5–120 seconds per download.
- **Changed parameters.** Use an empty results folder to force recalculation with unchanged settings. Changing a folder does not copy old records. Reinstalling or uninstalling preserves data and user settings.
- **Not applicable.** Some model periods exclude a pair. Other eligible pairs can still run. See [model limits](Methods.md).

![About SCP and the personal release statement](images/about-en.png)
