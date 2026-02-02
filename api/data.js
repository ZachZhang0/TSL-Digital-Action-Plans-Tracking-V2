const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// 数据文件路径
const DATA_FILE = path.join(process.cwd(), 'data.json');
console.log('Data file path:', DATA_FILE);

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
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        console.log('数据保存成功:', DATA_FILE);
        // 验证数据是否正确保存
        const savedData = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        console.log('验证保存结果:', { savedProjectCount: savedData.projects.length });
    } catch (error) {
        console.error('数据保存失败:', error);
    }
}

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

module.exports = app;