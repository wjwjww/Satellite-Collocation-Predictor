# Satellite Collocation Predictor (SCP)

**Windows x64 · Version 1.0**　|　[简体中文](README_zh.md)　|　[User guide](docs/User-Guide.md)　|　[Build](docs/Building.md)　|　[Validation](docs/Validation.md)

SCP helps satellite researchers decide which observation files to compare. Select a UTC date range and a satellite pair to find candidate collocations. Inspect the ground tracks, read the time window for each instrument and export the results.

![A polar crossing between FY-3E and JPSS-2 with pass times and flight directions](docs/images/polar-en.png)

## Run a forecast

1. In **Releases**, download `SCP-Research-1.0-Windows-x64-Setup.exe`. Install it in a writable folder on Windows x64. The installer is unsigned. Check the [SHA-256 digest](docs/User-Guide.md#installation) before running it.
2. Start SCP. Select a short UTC range and a satellite, then choose **Start forecast**. The first run needs internet access to retrieve orbital elements unless suitable files are already cached.
3. Select **View forecasts** to open the local viewer. Drag across the timeline to zoom in and double-click to reset. Closing the desktop app stops the local service.

The Windows installer includes the C++ application, bilingual viewer and offline maps. It needs no separate Python or Node.js installation.

| Question | Where to look |
| --- | --- |
| When do two polar satellites cross or follow similar tracks? | **Polar crossings** shows SNO and five-minute SNO-X events. |
| When might a geostationary sounder cover the same area? | **GEO crossings** displays nominal scan regions and timing estimates. |
| Which dates still need work? | **Forecast records** separates missing data from completed days without events. |

[View the GEO map](docs/images/geo-en.png) · [Explore the calendar](docs/images/records-en.png) · [Release notes](CHANGELOG.md)

**Scientific scope.** Forecasts screen for potential matches. Check the observed timestamps, geolocation, viewing geometry and quality flags before using any pair for calibration. See [methods and data](docs/Methods.md).

## Author and citation

**Junwei Wang** · [Email](mailto:wangjw@cma.gov.cn) · [Personal website](https://www.researchgate.net/profile/Junwei-Wang-28)

If SCP contributes to a publication, please cite the version you used. [Citation metadata](CITATION.cff)

> Wang, J. *Satellite Collocation Predictor (SCP)* (Version 1.0) [Computer software].

## Release statement and license

Junwei Wang publishes SCP as a personal open-source project for scientific research. Forecasts are intended for research use and require observational verification.

Original SCP code is available under the [Apache License 2.0](LICENSE). Third-party software and data retain their own terms. See [NOTICE](NOTICE) and the [component list](docs/Third-party.md).
