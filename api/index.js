const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();

// 中间件
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// 环境变量
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// 连接 MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => console.log('MongoDB 连接成功'))
  .catch(err => console.error('MongoDB 连接失败:', err));

// 数据模型定义

// 用户模型
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'client', 'it'], default: 'client' },
  name: String,
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// 项目模型
const projectSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: String,
  forms: [{
    id: String,
    name: String,
    actions: [{
      id: String,
      index: Number,
      problem: String,
      suggestion: String,
      owner: String,
      priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
      planCompletionDate: String,
      actualCompletionDate: String,
      status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending' },
      remark: String,
      images: [String]
    }]
  }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const Project = mongoose.model('Project', projectSchema);

// 日志模型
const logSchema = new mongoose.Schema({
  action: String,
  target: String,
  description: String,
  user: String,
  timestamp: { type: Date, default: Date.now }
});

const Log = mongoose.model('Log', logSchema);

// JWT 验证中间件
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: '未提供认证令牌' });
    }
    
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: '认证失败' });
  }
};

// 初始化默认用户
async function initializeDefaultUsers() {
  const defaultUsers = [
    { username: 'admin', password: 'admin', role: 'admin', name: '管理员' },
    { username: 'client', password: 'client', role: 'client', name: '客户' },
    { username: 'it', password: 'it', role: 'it', name: 'IT人员' }
  ];

  for (const userData of defaultUsers) {
    const existingUser = await User.findOne({ username: userData.username });
    if (!existingUser) {
      const hashedPassword = await bcrypt.hash(userData.password, 10);
      await User.create({
        ...userData,
        password: hashedPassword
      });
      console.log(`创建默认用户: ${userData.username}`);
    }
  }
}

// API 路由

// 登录
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const token = jwt.sign(
      { userId: user._id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        role: user.role,
        name: user.name
      }
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ error: '登录失败' });
  }
});

// 获取所有数据（需要认证）
app.get('/api/data', authMiddleware, async (req, res) => {
  try {
    const projects = await Project.find().sort({ updatedAt: -1 });
    const logs = await Log.find().sort({ timestamp: -1 }).limit(100);
    const users = await User.find().select('-password');
    
    res.json({
      projects: projects.map(p => ({
        id: p._id.toString(),
        name: p.name,
        description: p.description,
        forms: p.forms
      })),
      logs: logs.map(l => ({
        id: l._id.toString(),
        action: l.action,
        target: l.target,
        description: l.description,
        user: l.user,
        timestamp: l.timestamp
      })),
      users: users.map(u => ({
        id: u._id.toString(),
        username: u.username,
        role: u.role,
        name: u.name
      }))
    });
  } catch (error) {
    console.error('获取数据错误:', error);
    res.status(500).json({ error: '获取数据失败' });
  }
});

// 保存所有数据（需要认证）
app.post('/api/data', authMiddleware, async (req, res) => {
  try {
    const { projects } = req.body;
    
    // 更新或创建项目
    for (const projectData of projects) {
      await Project.findOneAndUpdate(
        { _id: projectData.id },
        {
          name: projectData.name,
          description: projectData.description,
          forms: projectData.forms,
          updatedAt: new Date()
        },
        { upsert: true, new: true }
      );
    }
    
    res.json({ success: true, message: '数据保存成功' });
  } catch (error) {
    console.error('保存数据错误:', error);
    res.status(500).json({ error: '保存数据失败' });
  }
});

// 创建项目
app.post('/api/projects', authMiddleware, async (req, res) => {
  try {
    const { name, description } = req.body;
    
    const project = new Project({
      name,
      description,
      forms: []
    });
    
    await project.save();
    
    // 记录日志
    await Log.create({
      action: 'create',
      target: 'project',
      description: `创建项目: ${name}`,
      user: req.user.username
    });
    
    res.json({
      success: true,
      project: {
        id: project._id.toString(),
        name: project.name,
        description: project.description,
        forms: []
      }
    });
  } catch (error) {
    console.error('创建项目错误:', error);
    res.status(500).json({ error: '创建项目失败' });
  }
});

// 更新项目
app.put('/api/projects/:id', authMiddleware, async (req, res) => {
  try {
    const { name, description } = req.body;
    
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      { name, description, updatedAt: new Date() },
      { new: true }
    );
    
    if (!project) {
      return res.status(404).json({ error: '项目不存在' });
    }
    
    await Log.create({
      action: 'update',
      target: 'project',
      description: `更新项目: ${name}`,
      user: req.user.username
    });
    
    res.json({ success: true, project });
  } catch (error) {
    console.error('更新项目错误:', error);
    res.status(500).json({ error: '更新项目失败' });
  }
});

// 删除项目
app.delete('/api/projects/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ error: '项目不存在' });
    }
    
    await Project.findByIdAndDelete(req.params.id);
    
    await Log.create({
      action: 'delete',
      target: 'project',
      description: `删除项目: ${project.name}`,
      user: req.user.username
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('删除项目错误:', error);
    res.status(500).json({ error: '删除项目失败' });
  }
});

// 创建表单
app.post('/api/projects/:projectId/forms', authMiddleware, async (req, res) => {
  try {
    const { name } = req.body;
    const project = await Project.findById(req.params.projectId);
    
    if (!project) {
      return res.status(404).json({ error: '项目不存在' });
    }
    
    const newForm = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2),
      name,
      actions: []
    };
    
    project.forms.push(newForm);
    project.updatedAt = new Date();
    await project.save();
    
    await Log.create({
      action: 'create',
      target: 'form',
      description: `创建表单: ${name}`,
      user: req.user.username
    });
    
    res.json({ success: true, form: newForm });
  } catch (error) {
    console.error('创建表单错误:', error);
    res.status(500).json({ error: '创建表单失败' });
  }
});

// 生成ID
app.get('/api/generate-id', authMiddleware, (req, res) => {
  const id = Date.now().toString(36) + Math.random().toString(36).substr(2);
  res.json({ id });
});

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 初始化
initializeDefaultUsers();

// 导出 app（用于 Vercel）
module.exports = app;

// 本地开发时启动服务器
if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
  });
}
