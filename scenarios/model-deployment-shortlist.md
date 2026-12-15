# 图像分类公开权重选型短名单

## 适用场景

部署工程师用这份报告从七组 TorchVision 图像分类权重中选出真机实测候选。指标卡汇总结果，散点图核对准确率与运算量，条形图核对参数量，证据表列出未入围原因及对应权重来源

## 输入与数据口径

- 数据：TorchVision v0.25.0 的 ImageNet-1K 公开元数据，每行对应一个权重版本
- 门槛：Top-1 ≥ 75%、前向运算量 ≤ 0.50 GFLOPS、参数量 ≤ 5,400,000，均含边界
- 按整数参数量筛选，图表按百万展示；入围者按 Top-1 降序，平局依次比较较低运算量、较低参数量及模型名

| 模型与权重 | Top-1 (%) | GFLOPS | 参数个数 | 官方来源 |
| --- | ---: | ---: | ---: | --- |
| MobileNet V3 Small / IMAGENET1K_V1 | 67.668 | 0.06 | 2,542,856 | [权重元数据](https://github.com/pytorch/vision/blob/v0.25.0/torchvision/models/mobilenetv3.py#L342-L361) |
| MobileNet V3 Large / IMAGENET1K_V2 | 75.274 | 0.22 | 5,483,032 | [权重元数据](https://github.com/pytorch/vision/blob/v0.25.0/torchvision/models/mobilenetv3.py#L316-L337) |
| EfficientNet B0 / IMAGENET1K_V1 | 77.692 | 0.39 | 5,288,548 | [权重元数据](https://github.com/pytorch/vision/blob/v0.25.0/torchvision/models/efficientnet.py#L441-L460) |
| RegNet Y 400MF / IMAGENET1K_V2 | 75.804 | 0.40 | 4,344,144 | [0.25 权重文档](https://docs.pytorch.org/vision/0.25/models/generated/torchvision.models.regnet_y_400mf.html#torchvision.models.RegNet_Y_400MF_Weights) |
| ResNet 18 / IMAGENET1K_V1 | 69.758 | 1.81 | 11,689,512 | [权重元数据](https://github.com/pytorch/vision/blob/v0.25.0/torchvision/models/resnet.py#L313-L330) |
| ResNet 50 / IMAGENET1K_V2 | 80.858 | 4.09 | 25,557,032 | [权重元数据](https://github.com/pytorch/vision/blob/v0.25.0/torchvision/models/resnet.py#L375-L395) |
| EfficientNet V2 S / IMAGENET1K_V1 | 84.228 | 8.37 | 21,458,488 | [权重元数据](https://github.com/pytorch/vision/blob/v0.25.0/torchvision/models/efficientnet.py#L657-L682) |

## 实现步骤

1. 将内联元数据统一转换成含 `status` 和 `failures` 的视图数据，先按原始精度判定，再做显示格式化
2. 从空 `#container` 创建标题、指标卡、图形父容器及表格，双列在窄屏变为单列；图容器显式高度，G2 实例使用 `autoFit: true`
3. [散点](../charts/scatter.md) 用 `point` 表现运算量与准确率，以 `view` 和两个 `line` 子标记绘制门槛；准确率轴从 64% 开始以区分差异，散点不用长度做比较
4. [横向条形](../charts/bar.md) 用 `interval` 配合 `transpose` 比较参数量，使用从零开始的数值轴，并叠加参数门槛线
5. 两图用同一颜色映射；证据表提供「入围/未入围」和具体原因、精确权重枚举与来源链接，可用键盘聚焦并横向滚动

## 易错点

- 散点图只显示两条门槛。MobileNet V3 Large 通过这两条，但 5,483,032 个参数超过上限
- 入围后须在目标设备测延迟和内存，并验证目标数据上的准确率；公开权重的预处理及输入尺寸可能不同

## 完整案例

| 链接 | 场景 | 关键配置 |
| --- | --- | --- |
| [model-deployment-shortlist.ts](../examples/scenarios/model-deployment-shortlist.ts) | 按公开权重元数据建立设备实测候选短名单 | 单快照，原生 DOM/CSS，G2 v5 `point` 和 `interval + transpose`，统一阈值、颜色映射及证据表 |

按 [G2 v5 API 速查](../references/g2-v5-cheatsheet.md)接入已有的 TypeScript 浏览器项目，从空 `<div id="container"></div>` 加载模块。宿主也可用 `mount(container)` 手动挂载，通过 `ready` 等待出图，用 `destroy()` 清理

**结果**：2/7 通过全部门槛，3/7 通过准确率与运算量门槛。入围者为 EfficientNet B0 和 RegNet Y 400MF，B0 的 Top-1 更高
