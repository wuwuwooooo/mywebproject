# Gitee Pipe HTML 原型项目

> 产品经理向离线原型库，从 `myvbproject` React 工程抽取，用于需求评审、交互说明与研发对齐。

## 目录结构

```
gitee-pipe-prototype/
├── index.html              # 原型索引（入口）
├── assets/
│   ├── proto-shell.css     # 共享布局与设计 Token
│   ├── proto-annotate.css  # 批注样式
│   └── proto-annotate.js   # 批注交互逻辑
├── pages/                  # 各页面高保真原型
└── spec/                   # 批注规范与页面映射
```

## 快速开始

1. 用浏览器打开 `index.html`
2. **0904 迭代**页面（流水线列表、基本信息、插件选人、AI 知识库）可切换批注；其余页面为 UI 参考，无批注
3. 点击橙色序号或右侧批注卡片，双向定位

## 批注（0904 迭代起）

自 0904 迭代起，**仅对本迭代新增/变更的设计加批注**，历史页面不含批注。

- 批注清单：`spec/0904迭代.md`
- 批注数据：页面内 `window.PROTO_ANNOTATIONS`（label 前缀 `[0904]`）
- 可标注元素：`data-annot="key"`

## 版本

- 创建日期：2026-08-14
- 来源工程：myvbproject（Gitee Pipe 前端 Demo）
