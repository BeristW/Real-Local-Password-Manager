# Real Local Password Manager

[English](README-EN.md) | 中文

Real Local Password Manager 是一款本地优先的加密密码管理器。它基于 Tauri v2、React、TypeScript 和 Rust 构建，把密码、API 密钥、安全笔记、图片和文档保存在本机 SQLite 数据库中。

项目目标很直接：数据留在本地，敏感内容加密保存，日常使用足够清晰、快速、可靠。

## 核心功能

- 主密码初始化、解锁、修改和保险库重置
- Argon2id 密钥派生与 AES-256-GCM 数据加密
- 密码、API 密钥、安全笔记、图片/文档保险箱
- 文件夹、标签、收藏、置顶、回收站和批量操作
- 密码强度评估、密码生成器和重复密码检测
- 全局搜索、过滤、排序和快捷键
- 明暗主题、中英文界面和设置持久化
- JSON/CSV 导入导出、本地备份与恢复

## 下载

请前往 [Releases](https://github.com/BeristW/Real-Local-Password-Manager/releases) 下载最新 Windows 安装包。

## 开发

### 环境要求

- Node.js 18+
- Rust 1.70+
- Tauri v2 系统依赖

### 本地运行

```bash
git clone https://github.com/BeristW/Real-Local-Password-Manager.git
cd Real-Local-Password-Manager
npm install
npm run tauri:dev
```

### 构建

```bash
npm run tauri:build
```

构建产物会生成在 `src-tauri/target/release/bundle/`。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 桌面框架 | Tauri v2 |
| 前端 | React 19 + TypeScript + Vite |
| 状态管理 | Zustand |
| 后端 | Rust |
| 数据库 | SQLite |
| 加密 | Argon2id + AES-256-GCM |
| 图标 | Lucide React |

## 安全说明

- 默认不上传任何用户数据。
- 主密码不会以明文保存。
- 敏感记录会加密后写入本地数据库。
- 复制到剪贴板的敏感内容会自动清理。

## 许可证

MIT License