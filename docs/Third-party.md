# Third-party components and data · 第三方组件与数据

The [Apache License](../LICENSE) covers original SCP software. See [NOTICE](../NOTICE) for credits and license scope. Retain the following notices when redistributing the corresponding components.

| Component | Use | Terms supplied |
| --- | --- | --- |
| SGP4 / SDP4 via [sgp4](https://pypi.org/project/sgp4/) | Orbit propagation | [sgp4](../package/licenses/sgp4-LICENSE.txt) |
| nlohmann/json | JSON | [MIT](../vendor/json-LICENSE.txt) |
| LLVM runtime libraries | Native application | [libc++](../package/licenses/libcxx-LICENSE.txt), [libc++abi](../package/licenses/libcxxabi-LICENSE.txt), [libunwind](../package/licenses/libunwind-LICENSE.txt) |
| Skyfield | Earth rotation table | [License](../package/licenses/skyfield-LICENSE.txt) |
| OpenLayers and Proj4js | Map rendering and projection | [OpenLayers](../package/assets/worldview-ol-license.txt), [Proj4js](../package/map-assets/proj4/LICENSE.txt) |
| Public Sans | Viewer font | [OFL 1.1](../package/assets/worldview-public-sans-OFL.txt) |
| [NASA Worldview](https://github.com/nasa-gibs/worldview) | Applicable Worldview material | [NASA Open Source Agreement 1.3](../package/assets/worldview-NOSA-1.3.md) |

The offline map tiles were generated from NASA Blue Marble imagery. SCP includes no separate country boundary or place-name layer. See [NASA guidance on re-use](https://science.nasa.gov/earth/faq/). Check the original dataset terms for the intended use. A software license does not grant rights over all underlying data.

SCP requests orbital elements from [CelesTrak](https://celestrak.org/) and [IAU SatChecker](https://satchecker.cps.iau.org/). No cache or user forecast archive is included. Instrument references include [WMO OSCAR](https://space.oscar.wmo.int/), [EUMETSAT](https://user.eumetsat.int/) and [NOAA STAR](https://www.star.nesdis.noaa.gov/).

See [GEO scan presets and references](Methods.md#full-disk-screening-presets) for model assumptions and service periods. Consult the instrument documentation for the cross-track swath used in a polar profile.

静轨扫描预设的适用时段和资料来源见[计算方法与适用范围](Methods.md#full-disk-screening-presets)。极轨卫星的跨轨观测幅宽可查阅仪器手册或 WMO OSCAR。

第三方软件、地图、数据和字体分别适用其原有条款。离线底图由 NASA Blue Marble 影像制成，不包含国界和地名图层。列出数据来源不表示相关机构支持或认可本软件。
