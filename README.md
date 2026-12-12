# 细胞练习室

面向丁明孝、王喜忠、张传茂、陈建国《细胞生物学》第 5 版（ISBN 978-7-04-047157-1）。内置 16 章、160 道原创练习，每章含单选、多选、判断、填空、名词解释、简答、论述和记忆卡。题库未经教师逐题审定。章节依据[高等教育出版社教材目录](https://www.hep.com.cn/book/show/0c30a13d-2478-427e-bbef-718d068e0f5d)。

## 下载与安装

| 设备 | 安装方式 |
| --- | --- |
| Windows 10/11 x64 | 在 [Releases](https://github.com/WASD0515/cell-biology-practice/releases) 下载 Windows `.exe` 并运行安装向导。 |
| macOS 13 及以上（Apple 芯片和 Intel） | 下载通用 `.dmg`，将「细胞练习室」拖入「应用程序」。也提供 `.zip`。 |
| Android 8.0 及以上 | 下载并安装 `.apk`，保持系统 WebView 更新。 |
| Linux x64 | 下载 `.AppImage`，赋予执行权限后打开。 |
| iPhone / iPad | 在 Safari 打开[网页版](https://wasd0515.github.io/cell-biology-practice/)，通过分享菜单添加到主屏幕。 |
| 浏览器 | 打开[网页版](https://wasd0515.github.io/cell-biology-practice/)或双击下载后的源码目录中的 `index.html`。 |

安装包内置题库。网页版首次打开并完成缓存后可离线使用。Windows 安装程序没有商业代码签名，macOS 应用没有 Apple Developer ID 签名或公证。各设备的练习数据独立存放，可在「学习设置」导出备份并迁移。

## 练习和考试

- 专项练习可同时筛选章节、题型、作答状态和关键词，并按顺序、随机顺序或未做题顺序练习。
- 客观题自动评分，主观题和记忆卡查看参考答案后自评。最近答错或标记「还需复习」的题会进入错题本，再次答对后移出。
- 模拟考试支持 100 分和 150 分预设，并能调整章节、客观题型、题量、单题分值和时长。交卷后展示答案和解析。
- 每日目标统计不同题目的数量。正确率按内置及导入的有效客观题的首次有效作答计算。

## 导入题库

从「题库管理」下载八题型 JSON 模板。将示例全部替换成自己的题目，填写与教材完全一致的 `topic` 或提供数字章号 `chapter`，使用唯一且稳定的英文 ID。

- `single`、`multiple`、`judge` 使用选项字母数组作为答案；判断题使用 A 表示正确，B 表示错误。
- `fill` 的答案为二维数组，内层数组包含一个空的所有等价答案。
- `definition`、`short`、`essay`、`flashcard` 使用文本数组作为参考答案。
- `status: "review"` 把题目标为待确认，可在题库管理中打开并自评。
- 重复导入同一 ID 会更新题目。若题干、选项、答案、章节、题型或审核状态发生变化，旧作答记录会重置。

练习流程及 JSON 字段参照 [生化练习室](https://github.com/WASD0515/biochem-practice)，站点代码和细胞生物学题目均为本项目编写。

## 本地开发与构建

双击 `index.html` 可直接调试。也可在 Windows 运行 `powershell -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1` 启动本地网页服务器。

桌面构建使用 Node.js 24。执行 `npm ci` 后，用 `npm start` 调试，或在对应系统运行 `npm run build:windows`、`npm run build:macos`、`npm run build:linux`。输出位于 `release/`。Android 使用 JDK 17、Gradle 8.9、Android SDK 35，调试包任务为 `gradle -p native/android :app:assembleDebug`。

GitHub Pages 工作流从 `main` 部署静态文件。推送与 `package.json` 版本一致的 `vX.Y.Z` 标签触发安装包构建及 Release 发布。Android 发布签名使用仓库 Actions Secrets 中的 `CELL_ANDROID_SIGNING_STORE`（Base64 编码 PKCS#12）和 `CELL_ANDROID_STORE_PASSWORD`。升级要沿用相同签名密钥。
