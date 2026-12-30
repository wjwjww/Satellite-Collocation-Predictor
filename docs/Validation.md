# Validation for SCP 1.0

This regression check used archived orbital elements for 1–30 November 2026 UTC. It tests software behavior on fixed inputs. It does not establish the accuracy of any satellite's real position, scan schedule or observed field of view.

## Results

The installed Windows x64 build ran in offline mode with a fresh output folder. It completed 36 polar pairs and 18 polar–GEO pairs over 30 days. All 1,620 daily archives and 842 nonempty CSV files were byte-identical to the reference build. Submitting the same job again returned “complete”.

| Daily CSV classification | Rows |
| --- | ---: |
| SNO | 7,834 |
| SNO-X after merging | 192 |
| MTG-S1 / IRS | 7,681 |
| FY-4B / GIIRS | 1,435 |
| Total | 17,142 |

The viewer returned the same 3,281 five-minute SNO-X members as the reference. A prior Skyfield check of that reference repropagated 98,622 distinct samples at 10-second spacing. None exceeded the time limit of 900 s or separation limit of 50 km, or reached the 1° angle limit. This check does not cover times between samples. Skyfield also uses SGP4, so this is a consistency test and not an independent source of orbit truth.

## English and Chinese CSV checks

Two fresh offline runs of the same month each produced 302 polar and 540 GEO CSV files. All 17,142 data rows matched after translating the localized text. All 1,620 daily archives were byte-identical across languages, and the Chinese CSV files matched the reference byte for byte. The browser test also checked the header and column count in all four combinations of language and forecast type.

## Repeating a check

See [Build and tests](Building.md). The original orbital-element cache and comparison archives are not distributed. Downloaded elements can differ by epoch and provider. To compare two builds, retain the same input files, satellite configuration, model parameters, language and UTC dates. Use separate empty result folders.

## 中文摘要

使用固定根数离线计算 2026 年 11 月，共 54 个组合、1,620 个组合日。与基准版本逐文件比较，842 份非空 CSV 和 1,620 份日档案完全一致。网页中的 3,281 个 SNO-X 五分钟成员也一致。基准结果曾用 Skyfield 对 98,622 个采样点复算。以上结果只反映给定输入下的软件一致性，无法代替实际轨道与仪器观测验证。
