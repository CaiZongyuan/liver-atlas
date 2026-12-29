# Part II · 肝功能、纵向影像与生存分析（L28–31）

2026-12-29 · 第 28 课使用独立编写的合成记录。第 29 课使用两个 TCIA 队列的实测汇总。第 30 课复核配准和候选配对，第 31 课独立分析三个队列。各队列分开存储，分别指定疾病、时间起点和结局定义。[数据与许可](../../DATA.md) · [来源登记与访问状态](registry.json) · [临床事件 JSON Schema](clinical-event.schema.json) · [纵向实验协议](protocol.json)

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


## L30

### 配对、配准与候选追踪

在安装本目录依赖后使用以下命令。L29 的前三例用于原始 SEG 质控。L30 在同一固定 IDC v26 索引内另选两个日期均存在 BAMF 自动掩膜的前三个患者别名，依次为 hcc0001、hcc0005、hcc0006。原先 hcc0002 和 hcc0003 缺少这套自动标注，已有审计记录继续保留。只纳入 CC BY 4.0 的自动分割系列。未使用人工修订掩膜。两个阶段合计涉及五例 HCC。[IDC 数据来源](https://doi.org/10.5281/zenodo.8345959) · [HCC 原始队列](https://doi.org/10.7937/TCIA.5FNA-0924)

~~~sh
python -m research.oncology data fetch --dataset hcc-tace --pairs
python -m research.oncology run --lesson 30
python -m research.oncology evaluate --run runs/oncology/<l30-run>
python -m research.oncology export --run runs/oncology/<l30-run> --profile teaching
~~~

按患者、检查、序列、坐标参考系和逐帧来源核对，在同一采集号内要求每帧恰好一个引用，且只有一个采集能覆盖全部帧。两个时点共享多个符合条件的采集号时取最小值。第一例的基线有 37 个多引用帧，按整组共同采集约束解出一个候选，保留歧义标志。核验方向、间距及镜像后物理角点，原点误差容限 0.01 mm。采集号相同仍需人工确认增强时相。三例均为探索性配准，时相一致性与伪影审核待完成。

以基线为固定图，变换从基线 LPS 指向复查 LPS。各时点独立取自动肝脏与肿块并集的包围盒并外扩 35 mm，在 2.5 mm 等方网格上比较。CT 限幅 −150 到 250 HU。依次运行直接物理坐标、肝脏质心初始化的刚体、仿射和仿射后的微分同胚 Demons。线性配准使用 Mattes 互信息，15% 采样，固定种子 30。非线性阶段 20 次迭代。标签采用最近邻重采样，计算交叠、非正雅可比行列式体素数和采样丢失。肝掩膜参与了初始化，Dice 在固定视野内计算，视野裁剪和自动掩膜误差都影响结果。

肿块各取 26 邻接连通域，原图测量体积和轴位最长体素中心弦长。模型候选数不等于真实病灶数。匈牙利分配最大化 1 + IoU − 距离/25，超过 25 mm 或任一候选在比较网格消失时禁止配对。允许未匹配项，以 IoU ≥ 0.05 的多重交叠提示可能分裂或合并。阈值用于本次实验。未匹配时保留新发、消失、采样遗漏和模型误差等可能性。

| 对照 | 肝 Dice 中位数 | 最低 Dice | 候选对 | 基线 / 复查未配对 | 网格未采样 | 中位耗时 s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 物理坐标 | 0.496 | 0.000 | 2 | 21 / 20 | 19 | 0.15 |
| 刚体 | 0.687 | 0.624 | 5 | 18 / 17 | 15 | 2.67 |
| 仿射 | 0.739 | 0.622 | 5 | 18 / 17 | 15 | 2.66 |
| 形变 | 0.853 | 0.688 | 6 | 17 / 16 | 14 | 8.49 |

三例均完成，非正雅可比体素数为 0。第三个配对病例在四种方法下均无符合条件的配对。全部指标均为几何或算法结果。缺少独立身份标签、人工标志点和存活强化区标注，故 precision、recall、TRE、变化量真值误差与 mRECIST 保留未知。[SimpleITK](https://simpleitk.org/) · [Detect-Then-Track](https://doi.org/10.1007/s10278-024-01132-8)

### 本地阅片

通过 3D Slicer 运行 `slicer_verify.py`，环境变量 `ATLAS_TRACK_RUN` 指向 L30 运行目录。Slicer 5.12.4 已逐例载入两时点的 CT、肝脏和候选编号 NRRD，核对 IJK→RAS 矩阵、形状、分量计数和体积，六次检查通过。程序校验的结果写入 `slicer-qc.json`，人工解剖复核另记。

~~~sh
python -m research.oncology.preview --run runs/oncology/<l30-run>
node scripts/oncology-offline.mjs runs/oncology/<l30-run>
~~~

先导出所选运行的汇总，再打包。打开该目录内的 `Liver-Atlas-L28-L31.html`，切换 HCC 01、05、06 与四种对照。预览采用独立的 3 mm 网格，实际配对量测来自实验文件。切换检查时点选择不同编号，操作员可以为候选记录相同、不同或待复核。切换课程前导出记录。单例数据、原图、变换场、预览及复核记录都保留在本地。公开站点展示汇总计数与具有已知平移的合成体模，模拟检测器刻意收缩边缘并漏掉低对比目标。

## L31

### 可复跑的生存基线

使用 L29 的临床表、源 SEG 和已完成的 008 全队列运行。三个队列按各自的患者键独立建模，协议见 [protocol.json](protocol.json)。

~~~sh
python -m research.oncology data fetch --dataset radiomics
python -m research.oncology run --lesson 31 --native runs/<008-cohort>
python -m research.oncology evaluate --run runs/oncology/<l31-run>
python -m research.oncology export --run runs/oncology/<l31-run> --profile teaching
~~~

- **TCIA CRLM** 从切除日起以记录的无病间隔（月）和进展、复发或死亡的复合标志建模。131 例进展或复发，7 例死亡且无已记录复发，复合标志与源表 DFS 状态逐例相符。临床候选变量为年龄、性别、术前化疗史。影像变量只取 008 自动预测并集体积与连通域数的 log1p，3 例空预测保留。原始病理、参考标注、回顾性保留肝和未来随访均排除在特征之外。入组排除了 90 日内死亡者，精确字段可见时间及预训练重叠未知。
- **HCC-TACE-Seg** 使用 TTP 周数与进展标志，按数据字典处理进展前死亡、治疗切换和失访造成的删失。临床候选为年龄、性别、Child–Pugh B/C 组与 log1p(AFP)。影像候选为读者 1 的基线 RECIST 测量，缺失 9 条。三位读者的 mRECIST 结果有 93 例齐全，其中 43 例编码一致。疗效类别编码映射与随访窗口待核对，保留 TTP 基线，暂缓疗效分类和加入随访变量的 landmark 分析。信息性删失可能影响解释。
- **CRLM Radiomics** 独立分析公开附件，CRS 对照最大病灶的体积、三维最大径及其组合。出版附件与作者 GitHub 压缩包内 8 份 CSV 内容逐字节一致。AuxiliaryData 和 Largest 各有 251 个唯一且配对的 ID，论文报告 241 人。TTR 从完整切除到复发，源表时间尺度暂按日量级选择 365、540、730 三个数值点。正式单位和 10 条差异仍待核实。该结果用于方法复算，不能据此宣称复现论文训练集或独立外部验证。[附件](https://doi.org/10.1371/journal.pone.0307815.s008) · [论文](https://doi.org/10.1371/journal.pone.0307815) · [作者归档](https://github.com/LCTI-AnTang/CRLM_Radiomics/tree/b39eff1fbdd5f3430ae4e4f231aea8555e0f18b4)

按患者进行五折事件分层交叉验证，随机种子 31。仅在训练折估计中位数、标准化参数、删失分布和 Cox 系数。固定 L2 惩罚系数 1，使用 Breslow 处理并列事件与基线累积风险。敏感性分析按训练折 1% 和 99% 分位截尾。C 指数只比较同一留出折中时间严格有序且较早发生事件的患者对，同分计半。动态 AUC 比较截止前事件与截止后仍在险者，Brier 为逆删失概率加权的概率平方误差。按预测风险三等分比较平均预测和 1 − KM。95% 区间使用折内患者重采样 1,000 次，模型保持固定，未覆盖重新训练的变异。[生存预测评价](https://scikit-survival.readthedocs.io/en/stable/user_guide/evaluating-survival-models.html)

| 队列 | 事件 / 人数 | 临床 C | 影像 C | 联合 C（95% 区间） | 时点 | 联合 AUC | 联合 Brier |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| CRLM | 138 / 197 | 0.565 | 0.552 | 0.577（0.526–0.627） | 24 月 | 0.624 | 0.237 |
| HCC | 45 / 105 | 0.535 | 0.575 | 0.522（0.408–0.647） | 52 周 | 0.426 | 0.319 |
| Radiomics | 164 / 251 | 0.579 | 0.551 | 0.592（0.546–0.641） | 540 源单位 | 0.641 | 0.219 |

HCC 联合模型的区分度有限，52 周和 104 周的 AUC 均低于 0.5。模型记录的是已治疗队列的回顾性预后关系，无法估计改变治疗策略的因果获益。网页展示按固定时间网格采样的队列曲线，仅发布汇总统计。个体预测与折号保留在本地。

### 本机开销

复用 008 缓存。两轮独立复跑的数值指标一致。一次 CPU 运行中 L30 用时 56.6 秒、进程峰值工作集 654 MiB，L31 用时 16.3 秒、峰值 226 MiB。影像下载、Slicer 复核及离线预览另计。相对 L29，本机补取的两例原图、三例 AI 标注及两份 Radiomics 归档合计约 593 MiB。一次 L30 运行约 235 MiB，离线预览与教学 HTML 另占约 20 MiB。
