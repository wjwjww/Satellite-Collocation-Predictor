# Changelog

## 1.1 · 2027-01-01

- Search for satellites by name, alias or NORAD ID and set one cross-track swath per polar satellite. Import and export forecast lists in the bilingual manager.
- Inspect polar altitude ranges and local solar times of equator crossings. Choose GEO instruments individually or define a regional sweep.
- Add nine optional full-disk presets, including Meteosat-12 (MTG-I1) / FCI and Meteosat-9 / SEVIRI. Limit Himawari-8 and Himawari-9 screening to the configured service periods.
- Keep results from different swath widths and scan settings in separate archives.
- Include bilingual examples of polar SNO events and polar–GEO windows, with downloadable event lists for FY-3H.
- GEO CSV files now have 25 columns instead of 26. The polar instrument column was removed and the scan cycle heading was generalized. Check [CSV compatibility](docs/User-Guide.md#upgrading-from-10) before running scripts that use column numbers.

### 1.1 更新说明

- 在网页中通过卫星名称、别名或 NORAD 编号搜索卫星，设置跨轨观测幅宽，导入或导出预报清单。
- 查看极轨卫星高度和赤道过境地方时。静轨仪器可分别启用，也可自定义区域扫描。
- 新增 9 个可选全圆盘扫描预设，包括 Meteosat-12（MTG-I1）/ FCI。按适用时段处理葵花八号和九号的交接。
- 幅宽或扫描参数变化后，预报结果单独归档。新增 FY-3H 极轨和静轨交叉事件的中英文示例与 CSV。
- 静轨 CSV 由 26 列调整为 25 列，删除“极轨仪器”列并更新扫描轮次列名。使用固定列号的脚本请参考[升级说明](docs/User-Guide-ZH.md#从-10-升级)。

## 1.0

- Install SCP in its own folder and use its dedicated shortcuts and settings.
- Display orbital tracks over offline NASA Blue Marble imagery without political boundaries or place labels.
- Predict polar satellite crossings and near-coincident tracks, plus candidate windows for geostationary sounders.
- Browse UTC timelines, inspect tracks and flight directions, and compare passes in a bilingual local viewer.
- Keep daily records by pair. Skip completed work and fill missing dates from the calendar.
- Merge continuous SNO-X segments in daily CSV files while retaining five-minute members in the viewer.
- Use the selected language for daily CSV files and web exports. A desktop rerun can translate existing unedited CSV files from the saved archives.
- Store orbital elements in OrbitElements and daily results in ForecastResults by default. Configure storage, network timeout and local port. Use cached orbital elements in offline mode.

[Validation and limitations](docs/Validation.md) · [中文使用指南](docs/User-Guide-ZH.md)
