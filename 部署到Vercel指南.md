# Vercel + MongoDB 部署指南

## 概述

本指南将帮助您将 TSL数字化项目行动计划跟踪系统 部署到 Vercel，并使用 MongoDB Atlas 作为数据库，实现云端数据共享。

## 部署流程图

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  准备代码    │───→│  创建数据库  │───→│  部署到Vercel│
└─────────────┘    └─────────────┘    └─────────────┘
                                              │
                                              ↓
                                       ┌─────────────┐
                                       │  配置环境变量│
                                       └─────────────┘
```

---

## 第一步：准备工作

### 1.1 注册账号

需要注册以下三个平台的账号：

| 平台 | 用途 | 注册链接 |
|------|------|----------|
| **GitHub** | 代码托管 | https://github.com |
| **Vercel** | 应用部署 | https://vercel.com |
| **MongoDB Atlas** | 数据库 | https://www.mongodb.com/atlas |

### 1.2 安装必要工具

- **Git**: https://git-scm.com/downloads
- **Node.js**: https://nodejs.org (建议 v18+)

---

## 第二步：创建 MongoDB 数据库

### 2.1 注册 MongoDB Atlas

1. 访问 https://www.mongodb.com/atlas
2. 点击 "Try Free" 注册账号（可用 Google 账号快速注册）
3. 选择 "Shared" 免费集群

### 2.2 创建集群

1. 选择云服务提供商：**AWS**
2. 选择区域：**Singapore (ap-southeast-1)** 或 **Tokyo (ap-northeast-1)**
3. 点击 "Create Cluster"
4. 等待 3-5 分钟，集群创建完成

### 2.3 配置数据库访问

#### A. 创建数据库用户

```
Database Access → Add New Database User
```

- **用户名**: `action_tracker_user`
- **密码**: 点击 "Autogenerate Secure Password" 生成强密码
- **权限**: **Read and Write to any database**
- 点击 "Add User"

**⚠️ 重要：保存好密码，后面会用到！**

#### B. 配置网络访问

```
Network Access → Add IP Address
```

- 选择 **"Allow Access from Anywhere"** (0.0.0.0/0)
- 点击 "Confirm"

### 2.4 获取连接字符串

1. 点击 "Database" → "Connect"
2. 选择 "Connect your application"
3. 选择驱动: **Node.js**
4. 选择版本: **4.1 or later**
5. 复制连接字符串，类似这样：

```
mongodb+srv://action_tracker_user:<password>@cluster0.xxxxx.mongodb.net/action_tracker?retryWrites=true&w=majority
```

**⚠️ 将 `<password>` 替换为刚才生成的密码，保存好完整的连接字符串！**

---

## 第三步：准备代码

### 3.1 创建 GitHub 仓库

1. 登录 https://github.com
2. 点击右上角 "+" → "New repository"
3. 填写仓库信息：
   - **Repository name**: `action-tracker`
   - **Description**: TSL数字化项目行动计划跟踪系统
   - **Visibility**: Public 或 Private
4. 点击 "Create repository"

### 3.2 上传代码到 GitHub

在本地项目文件夹中执行：

```bash
# 初始化 Git 仓库
git init

# 添加所有文件
git add .

# 提交代码
git commit -m "Initial commit"

# 关联远程仓库（将下面的 URL 替换为你的仓库地址）
git remote add origin https://github.com/你的用户名/action-tracker.git

# 推送到 GitHub
git push -u origin main
```

或者使用 VS Code 的 Git 功能：
1. 点击左侧源代码管理图标
2. 点击 "Initialize Repository"
3. 输入提交信息，点击 "Commit"
4. 点击 "Publish to GitHub"

---

## 第四步：部署到 Vercel

### 4.1 导入项目

1. 登录 https://vercel.com
2. 点击 "Add New Project"
3. 选择 "Import Git Repository"
4. 找到并选择你的 `action-tracker` 仓库
5. 点击 "Import"

### 4.2 配置项目

在配置页面中：

- **Framework Preset**: 选择 "Other"
- **Root Directory**: 保持默认 `./`
- **Build Command**: `echo 'Building...'`
- **Output Directory**: 保持默认

### 4.3 配置环境变量

点击 "Environment Variables" 展开：

#### 添加第一个变量
- **NAME**: `MONGODB_URI`
- **VALUE**: 粘贴你的 MongoDB 连接字符串（替换好密码的完整字符串）

#### 添加第二个变量
- **NAME**: `JWT_SECRET`
- **VALUE**: 输入一个随机字符串（用于加密，例如：`your-secret-key-123456`）

点击 "Add" 添加变量。

### 4.4 部署

点击 "Deploy" 按钮，等待部署完成（约 2-3 分钟）。

部署成功后，会显示：
- **Production URL**: `https://action-tracker-xxx.vercel.app`
- **Dashboard**: 项目管理页面

---

## 第五步：验证部署

### 5.1 访问应用

点击 Vercel 提供的 Production URL，例如：
```
https://action-tracker-xxx.vercel.app
```

### 5.2 测试登录

使用默认账号登录：
- **管理员**: admin / admin
- **客户**: client / client
- **IT人员**: it / it

### 5.3 测试数据同步

1. 在电脑A上添加一个项目
2. 在电脑B上刷新页面
3. 验证数据是否同步

---

## 第六步：配置自定义域名（可选）

### 6.1 添加域名

1. 在 Vercel Dashboard 中点击你的项目
2. 点击 "Settings" → "Domains"
3. 输入你的域名，例如：`action-tracker.yourcompany.com`
4. 点击 "Add"

### 6.2 配置 DNS

根据 Vercel 提供的 DNS 记录，在你的域名服务商处添加：

- **Type**: CNAME
- **Name**: action-tracker
- **Value**: cname.vercel-dns.com

等待 DNS 生效（通常 5-30 分钟）。

---

## 常见问题

### Q1: 部署失败，提示 "Build Failed"

**解决方法：**
1. 检查 package.json 中的依赖是否正确
2. 检查 api/index.js 是否有语法错误
3. 查看 Vercel 的 Build Logs 获取详细错误信息

### Q2: 数据库连接失败

**解决方法：**
1. 检查 MONGODB_URI 环境变量是否正确设置
2. 检查 MongoDB Atlas 的 Network Access 是否允许所有IP
3. 检查密码是否正确（注意特殊字符需要URL编码）

### Q3: 如何更新代码？

**解决方法：**
```bash
# 修改代码后
git add .
git commit -m "Update feature"
git push
```
Vercel 会自动重新部署。

### Q4: 如何备份数据？

**解决方法：**
1. 登录 MongoDB Atlas
2. 点击 "Backup" → "Take Snapshot"
3. 或导出为 JSON/CSV

### Q5: 免费额度够用吗？

**Vercel 免费额度：**
- 带宽: 100GB/月
- 构建: 6000分钟/月
- 足够 10-50 人团队使用

**MongoDB Atlas 免费额度：**
- 存储: 512MB
- 足够存储 1000-5000 条记录（不含大图）

---

## 费用说明

### 免费方案
- **Vercel**: Pro 以下免费
- **MongoDB Atlas**: M0 集群免费
- **总费用**: ¥0/月

### 升级方案（数据量大时）
- **MongoDB Atlas M10**: 约 $60/月（4GB存储）
- **Vercel Pro**: $20/月/成员

---

## 安全建议

1. **修改默认密码**
   - 登录后立即修改 admin 密码
   - 为每个用户设置独立密码

2. **启用 HTTPS**
   - Vercel 自动提供 HTTPS
   - 强制 HTTPS 访问

3. **定期备份**
   - 每周导出数据备份
   - 存储到安全位置

4. **监控日志**
   - 定期检查 MongoDB Atlas 日志
   - 关注异常访问

---

## 技术支持

如有问题，请联系：
- Vercel 文档: https://vercel.com/docs
- MongoDB 文档: https://docs.mongodb.com
- 项目技术说明文档: [技术说明文档.md](./技术说明文档.md)

---

**部署完成！🎉**

您的系统现在已部署到云端，可以通过任何设备访问，数据实时同步！
