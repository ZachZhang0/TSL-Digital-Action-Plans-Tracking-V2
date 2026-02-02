const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();

// 中间件
app.use(require('cors')());
app.use(express.json({ limit: '50mb' }));

// 环境变量
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// 创建 Supabase 客户端
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY || SUPABASE_ANON_KEY);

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

// 初始化数据库表
async function initializeDatabase() {
  try {
    // 检查并创建用户表
    const { error: userError } = await supabase
      .from('users')
      .select('id')
      .limit(1);
    
    if (userError && userError.code === '42P01') {
      // 表不存在，创建表
      await supabase.rpc('create_tables');
    }
    
    // 创建默认用户
    await initializeDefaultUsers();
  } catch (error) {
    console.error('初始化数据库错误:', error);
  }
}

// 初始化默认用户
async function initializeDefaultUsers() {
  const defaultUsers = [
    { username: 'admin', password: 'admin', role: 'admin', name: '管理员' },
    { username: 'client', password: 'client', role: 'client', name: '客户' },
    { username: 'it', password: 'it', role: 'it', name: 'IT人员' }
  ];

  for (const userData of defaultUsers) {
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('username', userData.username)
      .single();
    
    if (!existingUser) {
      const hashedPassword = await bcrypt.hash(userData.password, 10);
      await supabase.from('users').insert({
        username: userData.username,
        password: hashedPassword,
        role: userData.role,
        name: userData.name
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
    
    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('username', username)
      .single();
    
    if (error || !user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const token = jwt.sign(
      { userId: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      token,
      user: {
        id: user.id,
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

// 获取所有数据
app.get('/api/data', authMiddleware, async (req, res) => {
  try {
    // 获取项目
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('*')
      .order('updated_at', { ascending: false });
    
    if (projectsError) throw projectsError;
    
    // 获取表单
    const { data: forms, error: formsError } = await supabase
      .from('forms')
      .select('*');
    
    if (formsError) throw formsError;
    
    // 获取行动计划
    const { data: actions, error: actionsError } = await supabase
      .from('actions')
      .select('*');
    
    if (actionsError) throw actionsError;
    
    // 获取日志
    const { data: logs, error: logsError } = await supabase
      .from('logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(100);
    
    if (logsError) throw logsError;
    
    // 获取用户
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, username, role, name');
    
    if (usersError) throw usersError;
    
    // 组装数据结构
    const formattedProjects = projects.map(project => ({
      id: project.id,
      name: project.name,
      description: project.description,
      forms: forms
        .filter(f => f.project_id === project.id)
        .map(form => ({
          id: form.id,
          name: form.name,
          actions: actions
            .filter(a => a.form_id === form.id)
            .map(action => ({
              id: action.id,
              index: action.index,
              problem: action.problem,
              suggestion: action.suggestion,
              owner: action.owner,
              priority: action.priority,
              planCompletionDate: action.plan_completion_date,
              actualCompletionDate: action.actual_completion_date,
              status: action.status,
              remark: action.remark,
              images: action.images || []
            }))
        }))
    }));
    
    res.json({
      projects: formattedProjects,
      logs: logs.map(l => ({
        id: l.id,
        action: l.action,
        target: l.target,
        description: l.description,
        user: l["user"],
        timestamp: l.timestamp
      })),
      users
    });
  } catch (error) {
    console.error('获取数据错误:', error);
    res.status(500).json({ error: '获取数据失败' });
  }
});

// 保存所有数据
app.post('/api/data', authMiddleware, async (req, res) => {
  try {
    const { projects } = req.body;
    
    for (const projectData of projects) {
      // 保存项目
      await supabase.from('projects').upsert({
        id: projectData.id,
        name: projectData.name,
        description: projectData.description,
        updated_at: new Date()
      });
      
      // 保存表单
      for (const form of projectData.forms) {
        await supabase.from('forms').upsert({
          id: form.id,
          project_id: projectData.id,
          name: form.name
        });
        
        // 保存行动计划
        for (const action of form.actions) {
          await supabase.from('actions').upsert({
            id: action.id,
            form_id: form.id,
            index: action.index,
            problem: action.problem,
            suggestion: action.suggestion,
            owner: action.owner,
            priority: action.priority,
            plan_completion_date: action.planCompletionDate,
            actual_completion_date: action.actualCompletionDate,
            status: action.status,
            remark: action.remark,
            images: action.images
          });
        }
      }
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
    const id = Date.now().toString(36) + Math.random().toString(36).substr(2);
    
    const { data: project, error } = await supabase
      .from('projects')
      .insert({ id, name, description })
      .select()
      .single();
    
    if (error) throw error;
    
    await supabase.from('logs').insert({
      action: 'create',
      target: 'project',
      description: `创建项目: ${name}`,
      "user": req.user.username
    });
    
    res.json({
      success: true,
      project: { ...project, forms: [] }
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
    
    const { data: project, error } = await supabase
      .from('projects')
      .update({ name, description, updated_at: new Date() })
      .eq('id', req.params.id)
      .select()
      .single();
    
    if (error) throw error;
    
    await supabase.from('logs').insert({
      action: 'update',
      target: 'project',
      description: `更新项目: ${name}`,
      "user": req.user.username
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
    const { data: project } = await supabase
      .from('projects')
      .select('name')
      .eq('id', req.params.id)
      .single();
    
    await supabase.from('projects').delete().eq('id', req.params.id);
    
    await supabase.from('logs').insert({
      action: 'delete',
      target: 'project',
      description: `删除项目: ${project?.name}`,
      "user": req.user.username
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
    const id = Date.now().toString(36) + Math.random().toString(36).substr(2);
    
    const { data: form, error } = await supabase
      .from('forms')
      .insert({ id, project_id: req.params.projectId, name })
      .select()
      .single();
    
    if (error) throw error;
    
    await supabase.from('logs').insert({
      action: 'create',
      target: 'form',
      description: `创建表单: ${name}`,
      "user": req.user.username
    });
    
    res.json({ success: true, form: { ...form, actions: [] } });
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
initializeDatabase();

// 导出 app
module.exports = app;

// 本地开发
if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
  });
}
