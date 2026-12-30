# Methods and limits · 计算方法与适用范围

## What an event means

SCP propagates orbital elements with SGP4/SDP4 and computes geodetic positions using WGS 84. Pass times are in UTC. Satellite 1 determines the day of a polar event. The two satellites can reach the crossing at different times.

- **SNO.** A candidate ground-track intersection. The screening window uses necessary geometry conditions, including configured swath widths. A geometry-only record should not be treated as a confirmed instrument match.
- **SNO-X.** A near-coincident track segment. SCP checks 10-second samples, requiring separation ≤ 50 km, direction-angle difference < 1° and absolute time offset ≤ 900 s. The minimum duration is two consecutive five-minute blocks. A crossing inside a qualifying segment can be represented by SNO-X. A long SNO screening window alone does not qualify.
- **GEO.** A polar overpass within a nominal sounder scan footprint. The scan time is estimated. The propagated GEO position on the satellite page is diagnostic. The forecast uses the nominal position. A change in a scan plan, a maneuver or an outage can invalidate a candidate.

The reference implementation uses a time correction table derived from Skyfield 1.55 and approximates UT1−UTC as zero outside the table. Inspect the element epoch when interpreting results. Compare against measured geolocation and timestamps for scientific use.

## Version 1.0 model boundaries

| Profile | Applicability in this software |
| --- | --- |
| FY-4B / GIIRS | From 2024-03-05 UTC |
| MTG-S1 / IRS | From 2026-07-15 UTC |
| Suomi-NPP | Through 2026-12-11 UTC |

These dates describe the program's configuration. They do not certify data availability or operational status. See [pair eligibility](../src/base.hpp), [crossing detection](../src/crossings.hpp), [window geometry](../src/windows.hpp) and [GEO scans](../src/geo.hpp).

## 如何理解预报

极轨交叉按卫星 1 的 UTC 过境日期归档。两星可在不同时间经过同一交点。SNO 初筛窗口依据幅宽与观测几何等必要条件估算。窗口较长并不自动归为 SNO-X。

SNO-X 按 10 秒间隔检查，要求配对点距离不超过 50 km、轨向夹角小于 1°、绝对时差不超过 900 秒，且连续满足至少两个完整的五分钟块。位于合格近重叠轨段内的交点可以归入 SNO-X。采样点满足条件，不保证两个采样点之间的所有时刻都满足条件。

静轨交叉使用标称星位和估算的扫描时序。卫星概况中的推算星下点仅供参考。上表是本版模型的适用日期，实际扫描、机动、停机和观测质量均需另行核查。
