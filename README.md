# Gitee Pipe 主机管理（前端原型）

Gitee Pipe 流水线编排与插件中心 AI 助手的前端原型项目（React + Vite + Ant Design）。

## 本地运行

```bash
npm ci
npm run dev
```

浏览器访问 `http://localhost:5173`。

## 构建

```bash
npm run build
npm run preview
```

## CI / 部署

推送至 GitHub `main` 分支后，[`.github/workflows/ci.yml`](.github/workflows/ci.yml) 会自动：

1. 安装依赖并执行 `npm run build`
2. 将 `dist` 部署到 **GitHub Pages**

首次使用需在仓库 **Settings → Pages → Build and deployment** 中选择 **GitHub Actions** 作为来源！！
