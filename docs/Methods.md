# Methods and limits · 计算方法与适用范围

## What an event means

SCP propagates orbital elements with SGP4/SDP4 and computes geodetic positions using WGS 84. Pass times are in UTC. Satellite 1 determines the day of a polar event. In an SNO, the satellites observe the same ground area within the allowed time difference. Exact coincidence in both time and position is rare. The calculation allows up to 900 seconds (15 minutes). In the viewer, select a maximum offset of 1, 5 or 10 minutes to narrow the event list.

- **SNO.** SCP finds where two ground tracks intersect and when each satellite crosses that point. It estimates a candidate observation window for each satellite using one cross-track swath per satellite and the viewing geometry. Changing a swath affects the window while the crossing coordinates and overpass times stay the same.
- **SNO-X.** A near-coincident track segment. SCP checks 10-second samples, requiring separation ≤ 50 km, direction-angle difference < 1° and absolute time offset ≤ 900 s. The minimum duration is two consecutive five-minute blocks. A crossing inside a qualifying segment can be represented by SNO-X. A long SNO screening window alone does not qualify.
- **GEO.** A polar overpass within a nominal GEO instrument scan footprint. The scan time is estimated. The propagated GEO position on the satellite page is diagnostic. The forecast uses the nominal position. A change in a scan plan, a maneuver or an outage can invalidate a candidate.

The reference implementation uses a time correction table derived from Skyfield 1.55 and approximates UT1−UTC as zero outside the table. Inspect the element epoch when interpreting results. Compare against measured geolocation and timestamps for scientific use.

## Default model boundaries

| Profile | Applicability in this software |
| --- | --- |
| FY-4B / GIIRS | From 2024-03-05 UTC |
| MTG-S1 / IRS | From 2026-07-15 UTC |
| Suomi-NPP | Through 2026-12-11 UTC |

These dates describe the program's configuration. They do not certify data availability or operational status. See [pair eligibility](../src/base.hpp), [crossing detection](../src/crossings.hpp), [window geometry](../src/windows.hpp) and [GEO scans](../src/geo.hpp).

## 如何理解预报

极轨交叉按卫星 1 的 UTC 过境日期归档。SNO 中的“同步”指**准同时观测**，即两颗卫星在允许的时间差范围内观测同一地面区域，而不是在同一瞬间观测同一个点。计算时的时差上限为 900 秒（15 分钟），网页查询时可将最大时差调至 1、5 或 10 分钟。

每颗极轨卫星设置一个跨轨观测幅宽。SCP 根据两星各自的幅宽和观测几何估算候选观测窗口。调整幅宽会影响窗口范围，交点位置和过境时刻保持不变。窗口较长并不自动归为 SNO-X。

SNO-X 按 10 秒间隔检查，要求配对点距离不超过 50 km、轨向夹角小于 1°、绝对时差不超过 900 秒，且连续满足至少两个完整的五分钟块。位于合格近重叠轨段内的交点可以归入 SNO-X。采样点满足条件，不保证两个采样点之间的所有时刻都满足条件。

静轨交叉使用标称星位和估算的扫描时序。卫星概况中的推算星下点仅供参考。上表是本版模型的适用日期，实际扫描、机动、停机和观测质量均需另行核查。

## Full-disk screening presets

The presets are optional. Each uses the polar sub-satellite point, a nominal geostationary longitude and a maximum viewing zenith of 70°. SCP groups 10-second samples by UTC cycle, starting at midnight. The reference time is the cycle midpoint. The GEO window spans the whole cycle. The reported time difference is relative to the midpoint and cannot establish a pixel match. Actual timing, outages, rapid scans and station relocations require operator data. The start dates below define the presets' calculation limits.

| Satellite and sensor | Slot | Minutes | Start (UTC) | Reference |
|---|---:|---:|---|---|
| FY-4B AGRI | 105°E | 15 | 2024-03-05 | [FY-4](https://nsmc.org.cn/nsmc/cn/satellite/FY4.html), [AGRI](https://www.nsmc.org.cn/nsmc/en/instrument/AGRI.html) |
| Himawari-8 AHI | 140.7°E | 10 | 2015-07-07 (limited periods below) | [JMA plan](https://www.data.jma.go.jp/mscweb/en/general/himawari89plan.html), [schedule](https://www.data.jma.go.jp/mscweb/en/oper/fig/Himawari-8%20Imaging%20Schedule.pdf) |
| Himawari-9 AHI | 140.7°E | 10 | 2022-12-13 | [JMA](https://www.jma.go.jp/jma/jma-eng/satellite/HimawariRequest.html) |
| GEO-KOMPSAT-2A AMI | 128.2°E | 10 | 2019-07-25 | [KMA](https://nmsc.kma.go.kr/resources/homepage/pdf/210428_GK2A_Fact_Sheets.pdf) |
| Meteosat-12 (MTG-I1) FCI | 0° | 10 | 2025-06-16 | [EUMETSAT MTG operations](https://user.eumetsat.int/resources/user-guides/mtg-in-operations) |
| Meteosat-9 SEVIRI (IODC) | 45.5°E | 15 | 2022-06-01 | [EUMETSAT IODC](https://user.eumetsat.int/catalogue/EO%3AEUM%3ADAT%3AMSG%3AHRSEVIRI-IODC), [SEVIRI guide](https://user.eumetsat.int/resources/user-guides/msg-high-rate-seviri-level-1-5-data-guide) |
| Meteosat-10 SEVIRI | 0° | 15 | 2025-06-16 | [EUMETSAT MSG service](https://user.eumetsat.int/data/satellites/meteosat-second-generation/0-degree-service?lang=EN) |
| GOES-18 ABI | 137°W | 10 | 2023-01-04 | [NOAA operations](https://www.ospo.noaa.gov/operations/goes/status.html) |
| GOES-19 ABI | 75.2°W | 10 | 2025-04-07 | [NOAA GOES East](https://www.noaa.gov/news-release/noaas-goes-19-satellite-now-operational-providing-critical-new-data-to-forecasters) |

Himawari-8 uses [the start of routine observations](https://www.data.jma.go.jp/mscweb/en/oper/report/2015/Jul_2015.pdf) at 2015-07-07 02:00 UTC and [JMA’s service handovers](https://www.data.jma.go.jp/mscweb/en/oper/opr_pause_H8.html). H9 took over on 2022-12-13 at 05:00 UTC. During the [October 2025 outage](https://www.data.jma.go.jp/mscweb/en/oper/report/2025/Oct_2025.pdf), the H9 preset stops at 2025-10-11 15:30 UTC. For the full-disk preset SCP uses the published switch at 2025-10-12 13:00 UTC, excluding earlier partial service. H8 ends and H9 resumes at 2025-11-26 05:00 UTC. End times are exclusive. Routine short interruptions are not modeled.

Catalog references include [CelesTrak weather satellites](https://celestrak.org/Norad/elements/table.php?FORMAT=csv&GROUP=weather) and [GOES](https://celestrak.org/norad/elements/table.php?FORMAT=2le&GROUP=goes). The ABI preset uses [Mode 6 cadence](https://www.ospo.noaa.gov/data/messages/2019/MSG0861424.html).
