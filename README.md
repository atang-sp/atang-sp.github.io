# 窈歌 AI · 更新日志与大版本发布博客

托管于 GitHub Pages（`https://atang-sp.github.io/`）的静态博客，使用 **Astro 5** 构建，专门记录面向创作者的大版本专题与精选版本时间线。

本仓库与产品主源码仓库完全物理隔离，仅发布经人工复核、脱敏后的用户可见更新说明。

## 本地开发与构建

```bash
npm install
npm run dev      # 本地预览
npm run check    # 类型与 Astro 模板检查
npm run build    # 构建静态产物至 dist/
```

## 目录结构

- `src/content/releases/` — 大版本专题 Markdown 文章（`draft: true` 的草稿不会出现在线上）
- `src/data/changelog.json` — 版本时间线数据，支持页面内按类型筛选与搜索
- `src/pages/` — 首页、大版本专题列表/详情、版本时间线、关于页与 RSS（`/rss.xml`）
- `scripts/sync-releases.mjs` — 从私有仓库拉取最新 Release 并生成脱敏草稿的辅助脚本
- `.github/workflows/deploy.yml` — 推送 `main` 后自动构建并部署到 GitHub Pages

## 同步新版本草稿

```bash
# 查看自某个 Tag 以来的脱敏摘要
npm run sync:releases -- --since web-v1.7.323

# 生成 draft: true 草稿文件到 src/content/releases/
npm run sync:releases -- --since web-v1.7.323 --write-draft
```

人工审阅脱敏并润色文案后，将 Frontmatter 中的 `draft` 改为 `false`，按需同步更新 `src/data/changelog.json`，推送至 `main` 即可自动上线。
