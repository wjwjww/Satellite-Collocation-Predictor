![Satellite Collocation Predictor (SCP)](docs/images/scp-en.png)

<p align="center">
  <strong>English</strong> &nbsp; · &nbsp; <a href="README_zh.md">简体中文</a> &nbsp; | &nbsp;
  <a href="https://github.com/wjwjww/Satellite-Collocation-Predictor/releases/tag/v1.1">Windows x64 · v1.1</a> &nbsp; · &nbsp;
  <a href="docs/User-Guide.md">User guide</a> &nbsp; · &nbsp;
  <a href="docs/Methods.md">Methods</a>
</p>

**Satellite Collocation Predictor (SCP)** uses orbital elements to predict the times and locations of simultaneous nadir overpasses (SNOs) and provides a candidate observation window for each satellite. SNOs are widely used to intercalibrate satellite instruments. They also help researchers compare retrieval products from different satellites and assess their consistency.

SCP predicts collocations between two polar-orbiting satellites and between a polar-orbiting satellite and a geostationary satellite. These predictions help researchers match observations from multiple satellites in space and time and select samples for further analysis.

## Predicted crossing events

For a given satellite pair and date range, SCP can reconstruct past crossings from historical orbital elements or predict upcoming ones. **Each SNO record gives the coordinates of the intersection and a separate pass time and candidate observation window for each satellite.** It also reports the time offset, pass directions and crossing angle.

These examples show FY-3H on 31 December 2026 with a maximum time offset of 15 minutes (adjustable in the viewer). Each CSV lists the full day’s results for the highlighted pair. All times are in UTC.

| Polar · FY-3H × Metop-SG-A1 | Polar and GEO · FY-3H × MTG-S1 / IRS |
| :--- | :--- |
| [![The ground tracks intersect near Antarctica at the orange dot](docs/images/polar-en.png)](docs/images/polar-en.png) | [![FY-3H crosses IRS sector LAC 3. The orange dot marks the smallest absolute time offset.](docs/images/geo-en.png)](docs/images/geo-en.png) |
| The ground tracks intersect at **72.230°S, 46.765°W**. Metop-SG-A1 passes the intersection at 02:30:48.75 and FY-3H at 02:44:22.19, about 13 min 33 s apart. | FY-3H passes **13.832°N, 15.328°E** at 00:38:00. IRS is expected to scan that location at 00:37:22. The 38 s difference is the smallest in this window. |
| [All 29 SNO events for this pair (CSV)](docs/examples/FY3H_METOPSGA1_2026-12-31-en.csv) | [All 22 candidate windows for this pair (CSV)](docs/examples/FY3H_MTGS1_2026-12-31-en.csv) |

> **Note** — In an SNO, the satellites observe the same area **nearly simultaneously**, within the allowed time difference. Observations of exactly the same point at the same instant are rare.

## How to use SCP

1. **Choose dates and satellites.** [Install SCP on Windows x64](docs/User-Guide.md#installation). Set the inclusive UTC date range, crossing type and satellite, then click **Start forecast**. Select FY-3H for every pair involving FY-3H or **All satellites** for all enabled pairs.
2. **Search for events in the browser.** Keep the desktop app open and click **View forecasts**. Choose a date range and a satellite pair or GEO instrument, set the maximum time offset and click **Search**.
3. **Inspect an event.** Select a row to see the ground tracks, crossing location, flight directions and pass times in the map panel. Under **Polar crossings**, click **Details** to view [both tracks and each satellite’s candidate observation window](docs/images/tracks-en.png). Under **GEO crossings**, the panel shows the instrument’s coverage, the estimated scan time and the location with the smallest absolute time offset.
4. **Export the event list.** Click **Export CSV** to save all records matching the current filters. Use the coordinates, pass times and candidate windows to locate the corresponding observations in both datasets across multiple events.

Fetching missing orbital elements and searching the online catalog require internet access. With suitable elements cached, you can run forecasts offline. Saved results and maps are also available offline.

<details>
<summary><strong>Run just one pair or find a missing day</strong></summary>

Open **View forecasts → Forecast records**, set the dates, select the pair and click **Fill pair gaps**. You can also select a single date on the [calendar](docs/images/records-en.png). SCP skips completed dates for each pair. Days with no events produce no CSV.

SCP saves full daily results under `ForecastResults/pair/date.csv`. Web exports use the viewer language for column headers. See [Daily output and recovery](docs/User-Guide.md#daily-output-and-recovery) for folder settings, backups and file recovery.

</details>

## How predictions work

SCP propagates orbital elements with SGP4/SDP4 and calculates each satellite’s ground track on WGS 84. Each point has a UTC timestamp.

- **Ground-track intersection (SNO).** SCP calculates where the two ground tracks intersect and when each satellite reaches that point. It then estimates a candidate observation window for each satellite using the cross-track swath widths and viewing geometry.
- **Near-overlapping tracks (SNO-X).** Every 10 seconds, SCP checks for separation ≤ 50 km, direction difference < 1° and absolute time offset ≤ 900 seconds. All conditions must hold for at least two consecutive complete five-minute blocks. The viewer shows each block. The daily CSV merges each continuous segment into one record.
- **Polar and geostationary (GEO).** SCP follows the polar ground track through the GEO instrument’s coverage area and estimates scan times from the nominal GEO longitude and scan schedule. Full-disk scans, regional scans and rotating sector scans differ in coverage and timing. Choose a configuration that matches the instrument’s observing mode. SCP includes presets for commonly used GEO satellites and instruments.

SCP uses a maximum time offset of 900 seconds (15 minutes) for the initial calculation. For a stricter filter, choose 1, 5 or 10 minutes under **Max offset** in the viewer.

[Methods and model dates](docs/Methods.md) · [Validation results](docs/Validation.md)

## Add a satellite pair

SCP was originally developed to intercalibrate hyperspectral infrared sounders. Its default configuration uses the swath widths of the polar-orbiting sounders HIRAS, IASI, IASI-NG and CrIS, along with scan models for the geostationary sounders GIIRS and IRS.

In **SCP 1.1**, open **Settings → Satellites and instruments** to add and configure other satellites and sensors. SCP automatically generates pairs from the enabled entries.

For **Aqua × MTG-I1 / FCI**, look for the Flexible Combined Imager (FCI) under the satellite’s operational name, [Meteosat-12](https://www-cdn.eumetsat.int/files/2026-06/MTG-I_Facts%20and%20Figures_web.pdf#page=3).

1. In the polar tab, select Aqua, choose or enter the instrument’s **cross-track swath width** and click **Save and apply**. This width measures the ground coverage perpendicular to the flight path. SCP uses it to estimate observation windows when two polar satellites cross.
2. In the GEO tab, find **Meteosat-12 / FCI** and enable its 10-minute full-disk scan preset. SCP uses the midpoint of each scan cycle to estimate the observation time.
3. Return to the desktop app, select Aqua and **GEO crossings**, then run the forecast. Choose Meteosat-12 / FCI in the viewer to see the results.

[Satellite manager](docs/images/manager-en.png) · [Swath widths, custom scans and shared lists](docs/User-Guide.md#add-satellites-and-instruments)

<details>
<summary><strong>Built-in catalog · 9 polar satellites · 10 GEO satellites · 11 GEO instrument presets</strong></summary>

| Group | Satellites and instruments |
| :--- | :--- |
| Polar satellites | FY-3E, FY-3F, FY-3H, Suomi-NPP, JPSS-1, JPSS-2, Metop-B, Metop-C, Metop-SG-A1 |
| Dedicated GEO models, enabled by default | FY-4B / GIIRS, MTG-S1 / IRS |
| Optional full-disk models | FY-4B / AGRI, Himawari-8 and 9 / AHI, GEO-KOMPSAT-2A / AMI, Meteosat-12 (MTG-I1) / FCI, Meteosat-9 and 10 / SEVIRI, GOES-18 and 19 / ABI |

Himawari-8 covers its primary mission and its 2025 backup service. SCP skips pairs outside the applicable service period and continues with other pairs.

</details>

## Project information

**Junwei Wang** · [wangjw@cma.gov.cn](mailto:wangjw@cma.gov.cn) · [Personal website](https://www.researchgate.net/profile/Junwei-Wang-28)

Junwei Wang maintains SCP as a personal research project. It is independent of any official release by his employer. If you use SCP in a publication, please [cite the version you used](CITATION.cff).

© Junwei Wang. Original code is licensed under [Apache 2.0](LICENSE). NASA Blue Marble imagery, orbital elements and third-party components retain their respective terms. See [data sources and credits](docs/Third-party.md) and [NOTICE](NOTICE).

[Build and test](docs/Building.md) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/wjwjww/Satellite-Collocation-Predictor/issues)
