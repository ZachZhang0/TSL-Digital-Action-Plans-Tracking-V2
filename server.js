const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_FILE = path.join(__dirname, 'data.json');

// 中间件
app.use(cors());
// 增加请求体大小限制，支持大型图片数据
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(__dirname));

// 初始化数据文件
function initializeData() {
    if (!fs.existsSync(DATA_FILE)) {
        const initialData = {
            projects: [],
            logs: []
        };
        fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
    }
}

// 读取数据
function readData() {
    initializeData();
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
}

// 写入数据
function writeData(data) {
    console.log('服务器保存数据:', { projectCount: data.projects.length, timestamp: new Date().toISOString() });
    try {
        // 确保目录存在
        const dir = path.dirname(DATA_FILE);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        console.log('数据保存成功:', DATA_FILE);
        // 验证数据是否正确保存
        const savedData = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        console.log('验证保存结果:', { savedProjectCount: savedData.projects.length });
    } catch (error) {
        console.error('数据保存失败:', error);
    }
}

// API endpoints

// 获取所有数据
app.get('/api/data', (req, res) => {
    try {
        const data = readData();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: '读取数据失败' });
    }
});

// 保存所有数据
app.post('/api/data', (req, res) => {
    try {
        const data = req.body;
        writeData(data);
        res.json({ success: true, message: '数据保存成功' });
    } catch (error) {
        res.status(500).json({ error: '保存数据失败' });
    }
});

// 生成ID
app.get('/api/generate-id', (req, res) => {
    const id = Date.now().toString(36) + Math.random().toString(36).substr(2);
    res.json({ id });
});

// 根路径重定向到index.html
app.get('/', (req, res) => {
    res.redirect('/index.html');
});

// 启动服务器
console.log('开始启动服务器...');
console.log(`PORT: ${PORT}`);
console.log(`DATA_FILE: ${DATA_FILE}`);

app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`请在浏览器中访问 http://localhost:${PORT}/index.html`);
    console.log('服务器已成功启动！');
});

// 测试服务器是否正常响应
app.get('/api/test', (req, res) => {
    res.json({ success: true, message: '服务器测试成功', timestamp: new Date().toISOString() });
});