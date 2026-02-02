-- 创建用户表
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT DEFAULT 'client',
  name TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 创建项目表
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 创建表单表
CREATE TABLE forms (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL
);

-- 创建行动计划表
CREATE TABLE actions (
  id TEXT PRIMARY KEY,
  form_id TEXT REFERENCES forms(id) ON DELETE CASCADE,
  index INTEGER,
  problem TEXT,
  suggestion TEXT,
  owner TEXT,
  priority TEXT DEFAULT 'medium',
  plan_completion_date TEXT,
  actual_completion_date TEXT,
  status TEXT DEFAULT 'pending',
  remark TEXT,
  images JSONB DEFAULT '[]'
);

-- 创建日志表（使用双引号包裹 user 字段）
CREATE TABLE logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  action TEXT,
  target TEXT,
  description TEXT,
  "user" TEXT,
  timestamp TIMESTAMP DEFAULT NOW()
);

-- 启用 RLS（行级安全）
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE logs ENABLE ROW LEVEL SECURITY;

-- 创建策略：允许所有操作（简化版，生产环境应更严格）
CREATE POLICY "Allow all" ON users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON projects FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON forms FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON actions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON logs FOR ALL USING (true) WITH CHECK (true);
