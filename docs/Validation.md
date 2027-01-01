# SCP 1.1 validation · 版本验证

## November 2026 regression

We compared the installed Windows x64 builds of SCP 1.0 and 1.1 using the same archived orbital elements for 1–30 November 2026 UTC. The default list covered 36 polar pairs and 18 polar–GEO pairs. Each offline run produced 1,620 daily archives and 842 nonempty CSV files (302 polar and 540 GEO).

| Daily CSV records | SCP 1.0 | SCP 1.1 |
| --- | ---: | ---: |
| SNO | 7,834 | 7,834 |
| SNO-X, continuous segments | 192 | 192 |
| MTG-S1 / IRS | 7,681 | 7,681 |
| FY-4B / GIIRS | 1,435 | 1,435 |
| **Total** | **17,142** | **17,142** |

Times, positions and candidate windows matched for all 17,142 records. We compared equivalent fields across the two schemas. Version 1.1 omits the polar instrument column in GEO files, generalizes the scan cycle heading and no longer adds a CrIS status note to Suomi-NPP events. See [Upgrading from 1.0](User-Guide.md#upgrading-from-10).

## Language, upgrade and profile checks

- English and Chinese 1.1 runs produced byte-identical daily archives. The CSV rows matched after accounting for translated text. Web exports in both languages had 17 polar columns and 25 GEO columns.
- Installing 1.1 over 1.0 preserved all 1,620 archives and 842 CSV files byte for byte. The viewer read all 3,281 five-minute SNO-X members. Submitting the same job again returned complete without recalculating it.
- Separate tests covered adding Aqua, changing swaths, regional scans and the nine optional full-disk presets, including date restrictions. The FY-3H × Meteosat-12 / FCI test returned 40 candidate windows on 19 November 2026 UTC. These optional presets are outside the monthly comparison above.

## Scope and repeatability

These tests check consistency on fixed inputs. Actual orbit accuracy, instrument schedules and pixel matches require independent observations. An earlier check of the 1.0 reference used Skyfield to repropagate 98,622 distinct SNO-X samples at 10-second spacing. All sampled points met the [SNO-X limits](Methods.md). Skyfield also uses SGP4. That check covers only the sampled times.

See [Build and tests](Building.md). The original orbital-element cache and comparison archives are not distributed. To compare builds, retain the same orbital elements, satellite configuration, model parameters and UTC dates. Use separate empty result folders. Newly downloaded elements may differ by epoch or provider.

## 中文摘要

使用相同的历史轨道根数，分别运行 1.0 和 1.1 的 Windows x64 安装版，离线计算 2026 年 11 月 1 日至 30 日（UTC）的 54 个默认组合。按对应字段逐条核对，17,142 条记录的时刻、位置和候选观测窗口全部一致。1.1 中英文运行生成的 1,620 份日档案逐字节一致。静轨 CSV 的列数和字段名有调整，详见[升级说明](User-Guide-ZH.md#从-10-升级)。

覆盖安装后，1,620 份日档案和 842 份 CSV 内容均未改变，网页可读取全部 3,281 条 SNO-X 五分钟记录。再次提交相同任务时，程序跳过已完成的计算。另行测试了幅宽调整、区域扫描和 9 个全圆盘预设。以上结果反映固定输入下的软件一致性，实际观测仍需结合轨道、扫描时序和像元数据核验。
