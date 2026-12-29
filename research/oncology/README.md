# Part II · 肝功能与临床队列（L28–29）

2026-12-29 · 描述性数据核验。第 28 课使用独立编写的合成记录。第 29 课使用两个 TCIA 队列的实测汇总。两组记录分开存储，各有自己的疾病、时间起点和结局定义。[数据与许可](../../DATA.md) · [来源登记与访问状态](registry.json) · [临床事件 JSON Schema](clinical-event.schema.json)

## 复跑

在仓库根目录使用 Python 3.12。完整的第 29 课 CRLM 核验复用既有 IDC v26 的本地 SEG 和 008 原图推理目录。将下方 `runs/<008-cohort>` 替换为包含 config、manifest 和 197 例 reference.npz 的目录。首次建立缓存可参考[原图队列说明](../README.md#全队列配对评价)。仅浏览两节课可直接使用仓库内的公开汇总。

~~~sh
python -m pip install -r research/requirements.txt -r research/cohort-requirements.txt
python -m research.oncology doctor
python -m research.oncology run --lesson 28
python -m research.oncology data fetch --dataset crlm
python -m research.oncology data audit --dataset crlm
python -m research.oncology run --lesson 29 --dataset crlm --native runs/<008-cohort>
python -m research.oncology data fetch --dataset hcc-tace --pilot
python -m research.oncology data audit --dataset hcc-tace
python -m research.oncology run --lesson 29 --dataset hcc-tace
~~~

每次 run 会输出独立目录。逐次将下面的路径替换为实际输出目录。data audit 只核对临床表和 IDC 索引，run 另核对本地病例。省略 --pilot 时只下载临床表。HCC 首批固定为原始发布中按患者键排序的前三例，按对象大小、ETag、检查及序列引用核验。重试可复用已下载的有效对象。

~~~sh
python -m research.oncology evaluate --run runs/oncology/<run>
python -m research.oncology export --run runs/oncology/<run> --profile teaching
python -m unittest discover -s research/tests
npm run check
npm run build
~~~

输入存于 `data_local/oncology/`。运行目录包含配置、摘要、耗时、峰值内存、字典、流程计数、指标 JSON/CSV、报告和失败列表。第 29 课另写本地病例量测、`events.parquet` 和 `measurements.parquet`。clinical-event.schema.json 定义事件行，字典保留来源字段及其值域说明。mCODE 和 CDISC 仅作为术语参考。临床表的原始键、自由文本备注及侦察图名称不进入事件表。跨队列使用不同的病例别名空间。教学导出逐文件核对摘要，出现读取失败时拒绝发布。公开临床资产只允许预设字段的计数、固定摘要和版本信息。CI 在合成样本和已发布汇总上执行，无需患者文件。

## L28 · 合成教学案例

原始 ALBI 公式使用总胆红素（µmol/L）的常用对数乘 0.66，再减去白蛋白（g/L）乘 0.085。白蛋白 g/dL 乘 10，总胆红素 mg/dL 乘 17.1。对未舍入分数按 −2.60、−1.39 两个上界分级。验证单位、缺失、非正及非有限输入，缺失时返回 null。HCC 以原文分级作练习，CRLM 只展示连续公式。12 个合成时点按诊断日计时，未测量项不会沿用上次值。公开病例 01 的三维模型仅用于定位解剖结构。[Johnson 等，2015](https://doi.org/10.1200/JCO.2014.57.9151) · [指标词典与来源](../../src/oncology/glossary.js)

## L29 · 临床表与影像

锁定 IDC v26 的索引、原始发布 DOI、CC BY 4.0 和工作簿 SHA-256。CRLM 下载页标示 CSV，实际链接提供带 Data Dictionary 的 XLSX。HCC 使用 V2 工作簿与 glossary。各自按工作簿原始键和本队列的 IDC 患者键严格一对一匹配。空键、所有重复键行与未匹配行分别计数。匹配不使用日期或相似姓名。原始键只在本地读取。[CRLM 数据页](https://www.cancerimagingarchive.net/collection/colorectal-liver-metastases/) · [HCC-TACE-Seg 数据页](https://www.cancerimagingarchive.net/collection/hcc-tace-seg/)

| 实测项 | CRLM | HCC-TACE-Seg |
| --- | ---: | ---: |
| 临床行 / 影像患者 | 197 / 197 | 105 / 105 |
| 唯一匹配 / 重复行 / 未配对行 | 197 / 0 / 0 | 105 / 0 / 0 |
| 原始 CT / SEG 序列 | 197 / 197 | 572 / 105 |
| 临床事件行（含缺失状态） | 4,925 | 5,880 |
| 本地影像核验 / 读取失败 | 197 / 0 | 3 / 0 |

- **CRLM** 按病例检查源 SEG 摘要、患者及序列归属、008 参考掩膜摘要和网格。以原始间距重算肝体积、肿瘤标签并集、肝内交集、每个标签的体积、质心和包围盒。记录原图保留区体积并标为回顾性。临床风险评分 29 行为 −999。病理、随访与回顾性保留区禁止作为术前输入。该手术队列排除了 90 天内死亡患者。[原始论文](https://doi.org/10.1038/s41597-024-02981-2)
- **HCC** 时间锚为基线 CT，OS 与 TTP 单位为周。复查间隔缺失 8 行、非正 1 行。对余下 96 行按临床周数 × 7 和两次影像日期差作质控。76 行相差 ≤1 天，20 行超过 1 天。这个容差只用于找出需要复核的记录。肿瘤大小缺失 52 行，治疗药物描述有 17 行 NA。保留读者各自的 RECIST 和 mRECIST 字段，避免跨读者填补。[原始论文](https://doi.org/10.1038/s41597-023-01928-3)
- **时点与缺失** 两张表均缺逐项结果可见时间，availableTime 保留 null。采集相对日、可见日与结局持续时间分别保存。基线候选字段仍需确认其真实可用性，当前没有进入预测训练的记录。空白、NA、−999、无效间隔与观测值分开，保留合法零值。网页的术前截止点练习使用独立合成时钟。

### HCC 首批影像质控

按检查、序列与 AcquisitionNumber 拆分 1,240 张 CT，得到 18 组可检查的采集。3 个原始 SEG 都对应较早检查。964 个帧中 32 个有单一来源，928 个引用多张图，4 个缺少来源。按帧和序列引用分别核查，第三例的双轴反向、物理角点相符，但 FrameOfReferenceUID 不同。保留异常，未据此自动改写掩膜。三个病例均无法通过单一采集唯一映射检查。采集号不能独立证明增强时相，基线 SEG 也不能充当随访真值。L30 需要先完成相位与引用消歧，再评价配准和追踪。

## 资源记录

本机 i7-12700H，Python 3.12.13，单病例顺序处理，复用 008，使用 CPU。两份表和 3 例 HCC 下载共 685,892,266 字节。一次本地复跑（不含下载）的进程峰值工作集与时间如下。运行时间随磁盘缓存及系统负载变化。

| 任务 | 秒 | 峰值 RAM MiB |
| --- | ---: | ---: |
| L28 合成轨迹 | 0.05 | 104.4 |
| L29 CRLM | 73.11 | 448.6 |
| L29 HCC 首批 | 20.80 | 186.9 |

外部纵向队列的文件访问与重叠关系待核实。MIMIC-IV 和 INSPIRE 要求个人资质与签署 DUA，本阶段只记录公开访问条件。
