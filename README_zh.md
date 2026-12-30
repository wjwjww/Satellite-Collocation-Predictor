# 卫星轨道交叉预报（SCP）

**Windows x64 · 1.0 版**　|　[English](README.md)　|　[使用指南](docs/User-Guide-ZH.md)　|　[编译与测试](docs/Building.md)　|　[验证结果](docs/Validation.md)

在做卫星交叉定标或多源观测比对前，可以用 SCP 确定先调取哪些观测文件。选定 UTC 日期和卫星组合后，点击交叉事件，即可在地图上查看飞行方向、交叉位置及两星过境时刻，并从 CSV 中读取各自的候选匹配窗口。

![FY-3E 与 JPSS-2 的极轨交叉、时间轴和飞行方向](docs/images/polar-zh.png)

## 第一次使用

1. 从仓库 **Releases** 下载 `SCP-Research-1.0-Windows-x64-Setup.exe` 和同名的 `.sha256` 文件。安装包尚未签名，建议先按[使用指南](docs/User-Guide-ZH.md)核对校验值，安装到可写的独立目录。
2. 首次启动默认显示英文，点击右上角的 **中文** 即可切换。选择一个 UTC 日期和一颗卫星，点击 **开始预报**。本地没有适用根数时，程序会联网获取。下载和计算进度显示在桌面日志中。
3. 点击 **查看预报** 打开本机网页。在时间轴上拖动可放大选中时段，双击恢复。退出桌面程序后，本地服务随之关闭。

安装包包含 C++ 主程序、中英文网页和离线底图，无须另装 Python 或 Node.js。

| 想查什么 | 查看位置 |
| --- | --- |
| 两颗极轨卫星何时相交或近重叠 | **极轨交叉**，可筛选 SNO 和 SNO-X |
| 极轨卫星过境时，静轨探测仪可能扫描到哪里 | [静轨交叉地图](docs/images/geo-zh.png)，显示标称扫描区域和估算时刻 |
| 哪些日期还没算完 | [预报记录](docs/images/records-zh.png)，按组合查看日历，补算缺失项 |

**科研使用提示**　预报窗口用于筛选候选数据。实际定标前仍需核查观测时刻、像元位置、视角和质量标识。详见[计算方法与数据](docs/Methods.md)及[版本记录](CHANGELOG.md)。

## 作者与引用

**王俊伟（Junwei Wang）** · [邮箱](mailto:wangjw@cma.gov.cn) · [个人主页](https://www.researchgate.net/profile/Junwei-Wang-28)

如在研究中使用本软件，欢迎引用实际使用的版本。[获取引用信息](CITATION.cff)

> Wang, J. *Satellite Collocation Predictor (SCP)* (Version 1.0) [Computer software].

## 发布声明与许可

卫星轨道交叉预报是王俊伟以个人名义发布的开源科研软件。预报结果仅供科研参考。

原创代码采用 [Apache License 2.0](LICENSE)。第三方组件和数据遵循各自的条款。详见 [NOTICE](NOTICE) 和[第三方清单](docs/Third-party.md)。
