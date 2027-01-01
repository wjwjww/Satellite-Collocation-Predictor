Satellite Collocation Predictor (SCP) 1.1  |  卫星轨道交叉预报
Windows x64  ·  © Junwei Wang 王俊伟
https://github.com/wjwjww/Satellite-Collocation-Predictor

ENGLISH

SCP uses orbital elements to reconstruct past crossings and predict future
ones. Each polar SNO record gives the intersection, two UTC pass times and
a candidate observation window for each satellite. In an SNO, the sensors
observe the same area within the allowed time difference. Exact coincidence
in both space and time is rare. SCP also predicts near-overlapping polar
tracks (SNO-X) and polar passes through geostationary (GEO) scan areas.

Getting started
1. Choose an inclusive UTC date range, crossing type and satellite. Click
   Start forecast. A run covers 1–366 days and may end up to six days ahead.
   Missing elements and online searches require internet access. Use
   SCP.exe --offline with a suitable local cache to work offline.
2. Keep SCP open and click View forecasts. Choose a satellite pair or GEO
   instrument and a maximum time offset of 1, 5, 10 or 15 minutes. Search
   and select a row to see the location, tracks and timing. Use Details
   for both polar tracks or inspect the GEO coverage area on the map.
3. Export CSV saves the filtered event list. Use the coordinates and each
   satellite’s UTC times to locate the observations. Confirm pixel times,
   positions, viewing angles and quality flags in the measured products.
4. Forecast records shows completed, missing and inapplicable dates for
   each pair. Fill gaps as needed. Closing SCP stops the local service.

Satellites and instruments
SCP was developed for intercalibration of hyperspectral infrared sounders.
Defaults use swath widths for HIRAS, IASI, IASI-NG and CrIS, plus the
GIIRS and IRS scan models. Open Settings → Satellites and instruments.
Search by name, alias or NORAD ID. Choose one full cross-track swath per
polar satellite to estimate polar-pair windows. Enable a GEO preset or
configure a regional sweep using the instrument’s scan schedule.

For Aqua and MTG-I1, select Aqua and enter the swath of your instrument.
Enable Meteosat-12 / FCI in the GEO tab. Its 10-minute full-disk preset
uses the cycle midpoint as the time estimate and the full cycle as the
candidate interval. Verify actual scan times in the observation data.
Export the list before replacing it with an import. Changes to swath or
scan settings use separate archives.

Data and upgrades
The default folders are OrbitElements and ForecastResults under the
installation folder. Each pair has one daily CSV per UTC day with events.
Daily CSVs merge continuous SNO-X segments. The viewer shows 5-minute
members. Completed pair-days are skipped, including days with no events.
To restore a missing CSV from an archive, rerun the dates in the desktop app.
Back up ForecastResults including its hidden .scp directory, OrbitElements,
settings.json, profiles.json (if present) and satellites.json. Changing paths
does not move data. Upgrades and uninstallation retain user data.
The interface starts in English and remembers your language. The local
viewer uses port 8767 by default. Change paths, timeout or port in Settings.

中文

SCP 根据轨道根数回算历史交叉事件或预报未来的交叉机会。每条极轨 SNO 记录给出交点经纬度、两颗卫星各自的 UTC 过境时刻和候选观测窗口。SNO 中的“同步”指准同时观测，即两颗卫星在允许的时间差范围内观测同一地面区域，而不是在同一瞬间观测同一个点。SCP 还支持极轨近重叠轨段（SNO-X）和极轨与静轨交叉预报。

使用方法
1. 选择 UTC 起止日期、交叉类型和卫星，点击“开始预报”。一次可选 1–366 天，含首尾两天，最晚至今天之后第 6 天。获取缺失根数、在线搜索卫星需要联网。有适用根数时，可用 SCP.exe --offline 离线计算。
2. 保持程序运行，点击“查看预报”。在网页中选择卫星组合或静轨仪器，设置最大时差（1、5、10 或 15 分钟）并查询。选中事件查看交叉位置、轨迹和时刻。极轨页可打开“详细轨道”，静轨页可查看仪器覆盖范围。
3. 点击“导出 CSV”保存筛选后的事件列表。用经纬度和各自的 UTC 时间窗口定位观测时次，再结合实测像元的采集时刻、位置、观测角度和质量标识核验匹配结果。
4. “预报记录”按组合显示已完成、缺失和不适用的日期，可按需补算。退出程序后本机服务关闭。

卫星与仪器
SCP 最初为红外高光谱探测仪之间的交叉定标而开发，默认配置采用 HIRAS、IASI、IASI-NG 和 CrIS 的观测幅宽以及 GIIRS 和 IRS 的扫描模型。打开“设置 → 卫星与仪器管理”，按名称、别名或 NORAD 编号查找卫星。每颗极轨卫星设置一个跨轨全幅宽，用于估算极轨双星的候选窗口。静轨仪器可启用预设，也可按实际扫描计划配置区域扫描。

以 Aqua 和 MTG-I1 为例，选择 Aqua 并填写所用仪器的观测幅宽。在静轨页启用 Meteosat-12 / FCI。其全圆盘扫描预设以 10 分钟周期的中点估算时刻，以完整周期作为候选区间。实际扫描时刻请核对观测产品。导入会替换清单，建议先导出备份。改变幅宽或扫描参数后，结果单独归档。

数据与升级
默认在安装目录的 OrbitElements 中保存根数，在 ForecastResults 中按卫星组合和 UTC 日期保存 CSV。没有事件的日期不生成 CSV。日文件合并连续 SNO-X 轨段，网页按 5 分钟展示。已完成的组合和日期会自动跳过，包括零事件日期。误删 CSV 后可在桌面程序重新提交相同日期，从档案恢复。
备份时请保留整个 ForecastResults（含隐藏的 .scp 目录）、OrbitElements、settings.json、satellites.json 和已有的 profiles.json。切换目录不会搬移旧数据。升级和卸载保留用户数据。首次启动默认英文，可切换中文并记住选择。网页默认端口 8767，可在设置中修改目录、下载超时和端口。

Sources and attribution  |  来源与署名
Orbital elements from CelesTrak and IAU SatChecker. Offline imagery from
NASA Blue Marble. See LICENSE and NOTICE for Apache 2.0 and third-party
terms. This is a personal research project maintained by Junwei Wang.
本软件由王俊伟以个人名义维护，不代表所在单位的官方发布。原创代码采用 Apache 2.0 许可，第三方资料和组件适用各自条款，详见 LICENSE 与 NOTICE。
wangjw@cma.gov.cn  ·  https://www.researchgate.net/profile/Junwei-Wang-28
