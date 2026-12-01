# 箱市

<img src="./site-icon.png" alt="箱市图标" width="96" height="96">

本地使用 Node.js 24，运行 `npm ci`、`npm run dev`。页面直接读取已提交的行情 JSON。手动更新时，在项目根目录的 .env 文件中填写 STEAMDT_API_KEY，再运行 `npm run data:update`。运行 `npm run build` 可生成 dist 下的静态站点。

## 目录结构

```
index.html            Vite 入口
vite.config.js        Vite 配置（base 为相对路径，便于 GitHub Pages）
src/                  前端源码：main.jsx、Plot.jsx、style.css、cases.json、components/
public/               静态资源：站点图标、cases/ 箱子图片、history/ 已提交的行情 JSON
scripts/              Node 脚本：update-history.mjs 负责抓取并归档行情
scripts/lib/          归档逻辑：market.js（日线解析、按日合并、折扣计算）
dist/                 构建产物，不入库
```

## GitHub Pages

在仓库 Settings → Secrets and variables → Actions 新增仓库密钥 STEAMDT_API_KEY。在 Settings → Pages 将 Source 设为 GitHub Actions。工作流使用 main 分支，归档任务需要允许 Actions 向该分支提交行情文件。能修改 main 上采集脚本或工作流的人员应当受信任。

北京时间每天 12:17 触发更新，也支持推送 main 或手动运行。归档按北京时间划分日期，此仓库自 2026-06-21 起保存。每个箱子每天取一次三平台日线，同日重复构建复用归档。接口返回整段历史，本地保留已有收盘值，刷新上一次采集时尚未收盘的一天，补入新日期和接口后来提供的缺失值。缺失日期的值为 null。

折扣使用买入日悠悠日线收盘值和七天后 Steam 日线收盘值，预计净到账为 Steam 收盘值除以 1.15。最新七天留空。图中当日价格为采集时的日线值。

## 许可证

本项目源码采用 [GNU Affero General Public License v3.0（AGPL-3.0-only）](./LICENSE)。
