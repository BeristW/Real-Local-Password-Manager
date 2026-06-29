# Real Local Password Manager v1.0.0 — 功能规格文档

## 技术架构

| 层级 | 技术栈 | 说明 |
|------|--------|------|
| 桌面框架 | Tauri 2.x | 轻量级 (~5MB)，原生性能 |
| 前端 | React 19 + TypeScript | 组件化架构 |
| 后端 | Rust | 安全关键操作（加密、数据库） |
| 数据库 | SQLite (rusqlite) | 本地存储，零配置 |
| 构建 | Vite 8.x | 快速热重载 |
| UI设计 | 自定义CSS设计系统 | 对齐 ui-redesign.html 设计稿 |

## 安全架构

```
主密码 → Argon2id(64MB, 3轮, 4线程) → 256位密钥
                                          ↓
                    ┌─────────────────────┼─────────────────────┐
                    ↓                     ↓                     ↓
            字段级 AES-256-GCM    内存密钥存储         密码生成 CSPRNG
           (每个敏感字段独立加密)  (zeroize on lock)    (OsRng 安全随机)
```

### 双层加密
1. **应用层**：每个敏感字段（用户名、密码、URL、备注）使用 AES-256-GCM 独立加密，随机12字节 nonce
2. **内存层**：加密密钥使用 `zeroize` 确保锁定时从内存中清除

### 密码哈希
- 存储：Argon2id PHC 格式（自包含算法参数+盐值+哈希）
- 验证：`PasswordVerifier` trait 自动解析并验证

## 数据模型

### 条目 (Entry)
| 字段 | 类型 | 加密 | 说明 |
|------|------|------|------|
| id | UUID v4 | — | 主键 |
| title | TEXT | — | 明文，支持搜索 |
| encrypted_username | BLOB | AES-256-GCM | 用户名 |
| encrypted_password | BLOB | AES-256-GCM | 密码 |
| encrypted_url | BLOB | AES-256-GCM | 网站地址 |
| encrypted_notes | BLOB | AES-256-GCM | 备注 |
| category | TEXT | — | 分类标识 |
| folder_id | TEXT FK | — | 所属文件夹 |
| is_favorite | INTEGER | — | 收藏标记 |
| is_pinned | INTEGER | — | 置顶标记 |
| strength_score | INTEGER | — | 密码强度 0-100 |
| access_count | INTEGER | — | 访问次数 |
| created_at / updated_at | TEXT | — | 时间戳 |
| expires_at | TEXT | — | 过期时间 |

### 文件夹 (Folder)
- 邻接表模式（parent_id 自引用）
- 支持多级嵌套
- 级联删除子文件夹

### 标签 (Tag)
- 独立实体，多对多关联（entry_tags 中间表）
- 自定义颜色
- 删除时级联清理关联

## IPC 命令接口

| 模块 | 命令 | 说明 |
|------|------|------|
| auth | `is_setup` | 检查是否已设置主密码 |
| auth | `setup_master_password` | 设置主密码（创建加密数据库） |
| auth | `unlock` | 验证密码并解锁 |
| auth | `lock` | 锁定（清零密钥，关闭连接） |
| auth | `change_master_password` | 修改密码（重加密所有条目） |
| auth | `reset_vault` | 删除数据库重置 |
| entries | `create_entry` / `get_entry` / `update_entry` / `delete_entry` | CRUD |
| entries | `list_entries` | 列表（轻量级，不含解密数据） |
| entries | `toggle_favorite` / `toggle_pin` | 状态切换 |
| folders | `create_folder` / `rename_folder` / `delete_folder` / `list_folders` | 文件夹 CRUD |
| tags | `create_tag` / `delete_tag` / `assign_tag` / `remove_tag` / `list_tags` | 标签 CRUD |
| search | `search_entries` | 多字段搜索（标题明文 + 字段解密搜索） |
| generator | `generate_password` | CSPRNG 密码生成 |
| data | `export_json` / `import_json` / `export_csv` / `import_csv` | 数据导入导出 |
| data | `create_backup` / `restore_backup` | 备份恢复 |

## 前端状态管理

| Store | 职责 |
|-------|------|
| `auth-store` | 认证状态、锁定/解锁流程 |
| `entries-store` | 条目缓存、CRUD 操作、搜索 |
| `folder-store` | 文件夹树 |
| `tag-store` | 标签列表 |
| `settings-store` | 用户偏好（持久化到 tauri-plugin-store） |
| `ui-store` | 界面状态（侧栏、对话框、主题） |

## 国际化

- 资源文件：`src/locales/zh-CN.json`（200+ 翻译键）
- 工具函数：`t('section.key')` 点式路径访问
- 扩展：添加新语言只需创建 JSON 文件

## 数据安全清单

- [x] 主密码不以明文存储（Argon2id PHC 格式）
- [x] 敏感字段 AES-256-GCM 加密（独立 nonce）
- [x] 加密密钥锁定后从内存清除（zeroize）
- [x] 剪贴板自动清除（可配置 10-120秒或永不）
- [x] 空闲自动锁定（可配置 1-30分钟或永不）
- [x] 数据库文件可独立备份
- [x] 导出数据需手动选择路径（防止自动泄露）
