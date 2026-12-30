卫星轨道交叉预报  |  Satellite Collocation Predictor (SCP)
SCP  ·  Windows x64  ·  1.0                                      © 王俊伟 Junwei Wang

卫星轨道交叉预报是王俊伟以个人名义发布的开源科研软件。预报结果仅供科研参考。
原创代码采用 Apache License 2.0。许可正文和第三方声明见安装目录中的 LICENSE 与 NOTICE。

首次启动默认使用英文，点击右上角的“中文”即可切换。选择 UTC 起止日期、预报类型和卫星，点“开始预报”。首次计算需要联网获取轨道根数。点“查看预报”打开本机网页，退出程序会关闭本机服务。单次可选 1–366 天，最多预报至今天之后第 6 天。网页时间轴支持拖选放大和双击还原。
同一组合按日跳过已完成的记录，未生成 CSV 的零事件日期也会跳过。仅缺少 CSV 时，再次从桌面启动同一范围即可恢复。根数不足的日期可以稍后重试。

程序使用 SGP4 逐点复核 SNO-X，并在附近时刻搜索匹配。升级保留已完成的历史结果。如需用新算法重算旧日期，请在设置中选一个空的结果目录，保留原根数目录，再选择日期预报。

默认在安装目录保存
  OrbitElements\                  本程序缓存的根数
  ForecastResults\组合\日期.csv   有事件的日期，每个连续 SNO-X 轨段合并展示
  ForecastResults\.scp\           网页轨迹、事件与计算状态，备份时请包含隐藏文件
  settings.json                   用户设置
  satellites.json                 极轨卫星参数

设置可更改目录、端口及每次下载的时限。切换目录不会搬移旧数据。请使用独立目录，避免和开发版数据混用。重装与卸载均保留用户数据及卫星配置。手动替换参数前先备份，变更参数后建议使用新的结果目录。
极轨为 SGP4 推算，静轨预报使用标称星位和估算扫描时序。时间窗口用于筛选，实际匹配需核验观测资料。未获取根数或无同期根数时无法保证预报覆盖。可通过 SCP.exe --offline 仅使用已有根数。

Junwei Wang publishes SCP as a personal open-source project for scientific research. Forecasts are intended for research use and require observational verification.
See LICENSE and NOTICE in the installation folder for the Apache License 2.0 and third-party notices.

SCP rechecks each SNO-X sample with SGP4 and searches nearby times. Previously completed records are kept. To recompute old dates, select an empty result folder while keeping your elements folder.
SCP opens in English by default. Select UTC dates (inclusive), forecast type and satellite. Start a forecast, then open the local viewer. Drag the timeline to zoom and double-click to reset. A run accepts 1–366 days and ends up to 6 days ahead. Completed pair-days are skipped. Closing SCP stops the local service.
By default SCP stores orbital elements in OrbitElements and daily CSV files and the hidden .scp archive in ForecastResults under the installation folder. Back up the whole results folder. Changing paths does not migrate data. User data and satellite profiles are preserved on uninstall. Use a new output folder after changing satellite parameters.
Predicted windows use propagated orbits and nominal scanning models. Validate against actual observations. Download availability and orbit coverage vary.

Orbit elements: CelesTrak, IAU SatChecker. Orbit propagation: Vallado SGP4 (sgp4 2.25), WGS-84 geodetic conversion. Earth rotation data derived from Skyfield 1.55. Offline basemap imagery from NASA Blue Marble. Components include nlohmann/json, OpenLayers, Proj4js and Public Sans. See the in-app information panel and accompanying notices in licenses, assets and map-assets/proj4. Third-party data and software are subject to their own terms.
wangjw@cma.gov.cn  ·  https://www.researchgate.net/profile/Junwei-Wang-28
