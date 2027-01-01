![卫星轨道交叉预报（SCP）](docs/images/scp-zh.png)

<p align="center">
  <a href="README.md">English</a>　·　<strong>简体中文</strong>　　|　　<a href="https://github.com/wjwjww/Satellite-Collocation-Predictor/releases/tag/v1.1">下载 Windows x64 版 · v1.1</a>　·　<a href="docs/User-Guide-ZH.md">使用指南</a>　·　<a href="docs/Methods.md">计算方法</a>
</p>

**卫星轨道交叉预报（Satellite Collocation Predictor，SCP）** 是一款基于卫星轨道根数的交叉观测预报工具，用于预测两颗卫星的星下点同步观测（Simultaneous Nadir Overpass，SNO）的时间和地理位置，并提供各自的候选观测时间窗口。SNO 被广泛应用于卫星遥感仪器的交叉定标中，也可用于不同卫星遥感反演产品的交叉比对与一致性评估。

SCP 支持极轨卫星之间及极轨与静止轨道卫星之间的交叉预报，为多源卫星遥感数据的时空匹配、观测样本筛选及后续科学研究提供支持。

## 交叉事件列表

选定卫星组合和日期范围后，SCP 可以利用历史轨道根数回算交叉事件，也可以预报未来的交叉机会。**每条 SNO 记录都给出交点经纬度、两颗卫星各自的过境时刻和候选观测时间窗口**，并列出过境时差、升降轨方向和轨迹交角。

下图展示了 FY-3H 在 2026 年 12 月 31 日的交叉预报，最大时差为 15 分钟（用户可自行调整）。每份 CSV 列出图中选定组合的全天结果。所有时刻均为 UTC。

| 极轨交叉 · FY-3H × Metop-SG-A1 | 静轨交叉 · FY-3H × MTG-S1 / IRS |
| :--- | :--- |
| [![南极附近的两条地面轨迹相交，橙点标出交点](docs/images/polar-zh.png)](docs/images/polar-zh.png) | [![FY-3H 穿过 IRS 的 LAC 3 扫描区，橙点标出最小时差位置](docs/images/geo-zh.png)](docs/images/geo-zh.png) |
| 两星的地面轨迹交于 **72.230°S，46.765°W**。Metop-SG-A1 和 FY-3H 分别于 02:30:48.75 和 02:44:22.19 经过交点，相差约 13 分 33 秒。 | FY-3H 于 00:38:00 经过 **13.832°N，15.328°E**。预计 IRS 于 00:37:22 扫过该位置，两者相差 38 秒，是该窗口内的最小时差。 |
| [查看该组合的 29 条 SNO 事件（CSV）](docs/examples/FY3H_METOPSGA1_2026-12-31-zh.csv) | [查看该组合的 22 个候选窗口（CSV）](docs/examples/FY3H_MTGS1_2026-12-31-zh.csv) |

> **说明**　SNO 中的“同步”指**准同时观测**，即两颗卫星在允许的时间差范围内观测同一地面区域，而不是在同一瞬间观测同一个点。

## 使用方法

1. **选择预报范围。** [安装 Windows x64 版](docs/User-Guide-ZH.md#安装与校验)后，设置 UTC 起止日期，选择交叉类型和卫星，点击 **开始预报**。选择 FY-3H 可计算所有涉及它的组合，选择 **所有卫星** 可批量计算全部已启用的组合。
2. **在网页中查询事件。** 保持桌面程序运行，点击 **查看预报**。在网页中选择日期范围、卫星组合或静轨仪器，设置最大时差并点击 **查询**。
3. **查看事件详情。** 选中一条记录，右侧地图会显示卫星轨迹、交叉位置、飞行方向和过境时刻等信息。在 **极轨交叉** 页，点击 **详细轨道** 可查看[双星轨迹和各自的候选观测窗口](docs/images/tracks-zh.png)。在 **静轨交叉** 页，可查看仪器覆盖范围、预计扫描时刻和时差最小的位置。
4. **导出事件列表。** 点击 **导出 CSV**，保存当前查询范围内的全部记录。根据交点经纬度、过境时刻和各自的候选观测窗口，可批量定位两颗卫星对应的观测时次。

首次获取或补充轨道根数、在线搜索卫星需要联网。已有适用根数时可离线计算，地图和已保存的结果也可离线查看。

<details>
<summary><strong>只算一组卫星，或查找某天缺失的结果</strong></summary>

打开 **查看预报 → 预报记录**，设置日期范围并选中一组卫星，点击 **补算本组合**。也可在[日历](docs/images/records-zh.png)中选一天补算。SCP 自动跳过已完成的日期和组合。当天没有事件就不生成 CSV。

每天的完整结果默认保存在 `ForecastResults/卫星组合/日期.csv`。网页导出的表头跟随网页语言。更改目录、恢复文件和备份档案见[结果与补算](docs/User-Guide-ZH.md#结果与补算)。

</details>

## 方法与原理

SCP 根据轨道根数，用 SGP4/SDP4 推算卫星位置，再按 WGS 84 计算带时间标记的星下点轨迹。

- **极轨交点（SNO）**　SCP 计算两条星下点轨迹的交点及两颗卫星分别经过该点的时刻，再结合跨轨幅宽和观测几何估算各自的候选观测窗口。
- **极轨近重叠轨段（SNO-X）**　SCP 每 10 秒采样一次。至少连续两个完整的 5 分钟段内，每个采样点都要满足配对距离 ≤ 50 km、轨向夹角 < 1°、绝对时差 ≤ 900 秒。网页按 5 分钟展示，逐日 CSV 将连续轨段合并为一条。
- **极轨与静轨交叉**　SCP 沿极轨卫星的星下点轨迹查找静轨仪器覆盖的区域，再根据标称星位和扫描时序估算观测时刻。全圆盘扫描、区域扫描和分区轮扫的覆盖范围和扫描时序各不相同，需要按仪器的实际观测模式配置。SCP 内置了多种常用静轨卫星及仪器的配置，用户可直接启用。

计算时的时差上限为 900 秒（15 分钟）。查询时可将 **最大时差** 调至 1、5 或 10 分钟，进一步筛选交叉事件。

[计算细节与模型适用期](docs/Methods.md) · [验证结果](docs/Validation.md)

## 添加卫星组合

SCP 最初为红外高光谱探测仪之间的交叉定标而开发，因此默认配置采用极轨探测仪 HIRAS、IASI、IASI-NG 和 CrIS 的观测幅宽，以及静轨探测仪 GIIRS 和 IRS 的扫描模型。

在 **SCP 1.1** 中，打开 **设置 → 卫星与仪器管理**，即可添加和配置其他卫星与载荷。SCP 会根据启用的清单自动生成卫星组合。

以 **Aqua × MTG-I1 / FCI** 为例。查找成像仪 FCI 时，请在清单中选择 MTG-I1 的业务名称 [Meteosat-12](https://www-cdn.eumetsat.int/files/2026-06/MTG-I_Facts%20and%20Figures_web.pdf#page=3)。

1. 在极轨页选中 Aqua，选择或输入所用仪器的**跨轨观测幅宽**，点击 **保存并应用**。幅宽表示仪器垂直于飞行方向的地面覆盖宽度，用于估算两颗极轨卫星交叉时的候选观测窗口。
2. 在静轨页找到 **Meteosat-12 / FCI**，启用其 10 分钟全圆盘扫描预设。SCP 以每个扫描周期的中点估算观测时刻。
3. 返回桌面程序，选择 Aqua 和 **静轨交叉**，运行预报后在网页中选择 Meteosat-12 / FCI 查看结果。

[管理界面](docs/images/manager-zh.png) · [查询幅宽、添加自定义扫描与共享清单](docs/User-Guide-ZH.md#添加卫星与仪器)

<details>
<summary><strong>查看内置清单　9 颗极轨卫星 · 10 颗静轨卫星 · 11 个静轨仪器预设</strong></summary>

| 类别 | 卫星与仪器 |
| :--- | :--- |
| 极轨卫星 | FY-3E、FY-3F、FY-3H、Suomi-NPP、JPSS-1、JPSS-2、Metop-B、Metop-C、Metop-SG-A1 |
| 静轨专用模型，默认开启 | FY-4B / GIIRS、MTG-S1 / IRS |
| 静轨全圆盘，按需开启 | FY-4B / AGRI、Himawari-8 和 9 / AHI、GEO-KOMPSAT-2A / AMI、Meteosat-12（MTG-I1）/ FCI、Meteosat-9 和 10 / SEVIRI、GOES-18 和 19 / ABI |

Himawari-8 仅适用于主星业务期和 2025 年临时代班期。超出模型适用期的组合会自动跳过，其他组合继续计算。

</details>

## 项目信息

**王俊伟（Junwei Wang）** · [wangjw@cma.gov.cn](mailto:wangjw@cma.gov.cn) · [个人主页](https://www.researchgate.net/profile/Junwei-Wang-28)

SCP 是作者以个人名义维护的开源科研项目，不代表所在单位的官方发布。论文中引用时，请注明实际使用的版本。[获取引用信息](CITATION.cff)

© Junwei Wang。原创代码采用 [Apache 2.0](LICENSE) 许可。NASA Blue Marble 影像、轨道根数和第三方组件适用各自的条款，详见[数据来源与第三方组件](docs/Third-party.md)及 [NOTICE](NOTICE)。

[编译与测试](docs/Building.md) · [版本记录](CHANGELOG.md) · [反馈问题](https://github.com/wjwjww/Satellite-Collocation-Predictor/issues)
