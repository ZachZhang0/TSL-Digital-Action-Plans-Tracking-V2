// 全局数据结构
let data = {
    projects: [],
    logs: [],
    users: [
        {
            id: '1',
            username: 'admin',
            password: 'admin123',
            role: 'admin'
        },
        {
            id: '2',
            username: 'client',
            password: 'client123',
            role: 'client'
        },
        {
            id: '3',
            username: 'it',
            password: 'it123',
            role: 'it'
        }
    ]
};

// 全局状态
let currentProjectId = null;
let currentFormId = null;
let editingActionId = null;
let selectedActions = new Set();
let sortField = null;
let sortDirection = 'asc'; // asc 或 desc
let filters = {};
let currentUser = null;
let currentFilterField = null; // 当前筛选的字段名

// 检测环境
const isGitHubPages = window.location.hostname.includes('github.io');
const isVercel = window.location.hostname.includes('.vercel.app');
const isFileProtocol = window.location.protocol === 'file:';
// 根据环境设置API URL
const API_URL = isGitHubPages || isFileProtocol ? null : (isVercel ? '' : 'http://localhost:3001/api');
let syncInterval = null;

// DOM加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    try {
        console.log('DOM加载完成，开始初始化...');
        console.log('当前URL:', window.location.href);
        console.log('登录容器:', document.getElementById('login-container'));
        console.log('登录按钮:', document.getElementById('login-btn'));
        
        // 立即绑定登录按钮事件，确保在initializeApp之前绑定
        bindLoginEvents();
        
        initializeApp();
    } catch (error) {
        console.error('初始化错误:', error);
        showToast('初始化失败，请刷新页面重试', 'error');
    }
});

// 绑定登录事件函数
function bindLoginEvents() {
    console.log('绑定登录事件...');
    
    const loginBtn = document.getElementById('login-btn');
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');
    const passwordToggleBtn = document.getElementById('password-toggle-btn');
    
    if (loginBtn) {
        // 移除之前的事件监听器（如果有）
        loginBtn.replaceWith(loginBtn.cloneNode(true));
        // 重新获取按钮引用
        const newLoginBtn = document.getElementById('login-btn');
        newLoginBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            console.log('登录按钮被点击');
            handleLogin();
        });
        console.log('登录按钮事件已绑定');
    } else {
        console.error('登录按钮未找到');
    }
    
    if (usernameInput) {
        usernameInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleLogin();
            }
        });
    }
    
    if (passwordInput) {
        passwordInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleLogin();
            }
        });
    }
    
    // 密码显示/隐藏切换功能
    if (passwordToggleBtn && passwordInput) {
        passwordToggleBtn.addEventListener('click', function() {
            const icon = passwordToggleBtn.querySelector('i');
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                icon.classList.remove('fa-eye');
                icon.classList.add('fa-eye-slash');
                passwordToggleBtn.title = '隐藏密码';
            } else {
                passwordInput.type = 'password';
                icon.classList.remove('fa-eye-slash');
                icon.classList.add('fa-eye');
                passwordToggleBtn.title = '显示密码';
            }
        });
        console.log('密码切换按钮事件已绑定');
    }
}

// 初始化应用
async function initializeApp() {
    console.log('initializeApp被调用');
    
    // 检查是否已登录
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        showApp();
        await loadData();
        console.log('数据加载完成');
        loadCurrentSelection();
        renderProjectList();
        // 如果有选中的项目和表单，自动选择
        if (currentProjectId && currentFormId) {
            selectForm(currentProjectId, currentFormId);
        }
        setupEventListeners();
        // 启动定时同步
        startSyncInterval();
        console.log('初始化完成');
    } else {
        console.log('用户未登录，显示登录页面');
        showLogin();
    }
}

// 显示登录页面
function showLogin() {
    console.log('显示登录页面');
    
    const loginContainer = document.getElementById('login-container');
    const appContainer = document.getElementById('app-container');
    
    if (loginContainer) loginContainer.style.display = 'flex';
    if (appContainer) appContainer.style.display = 'none';
    
    // 清除错误信息
    const errorElement = document.getElementById('login-error');
    if (errorElement) {
        errorElement.style.display = 'none';
        errorElement.textContent = '';
    }
}

// 显示主应用
function showApp() {
    console.log('showApp被调用');
    
    const loginContainer = document.getElementById('login-container');
    const appContainer = document.getElementById('app-container');
    
    if (loginContainer) loginContainer.style.display = 'none';
    if (appContainer) appContainer.style.display = 'flex';
    
    // 更新当前用户信息
    const currentUserElem = document.getElementById('current-user');
    if (currentUserElem && currentUser) {
        currentUserElem.textContent = `${currentUser.username} (${getRoleLabel(currentUser.role)})`;
    }
    
    // 根据权限显示管理用户按钮（左侧边栏）
    const manageUsersBtn = document.getElementById('manage-users-btn');
    if (manageUsersBtn) {
        if (currentUser && currentUser.role === 'admin') {
            manageUsersBtn.style.display = 'flex';
        } else {
            manageUsersBtn.style.display = 'none';
        }
    }
    
    // 根据权限显示管理用户按钮（顶部工具栏）
    const manageUsersBtnTop = document.getElementById('manage-users-btn-top');
    if (manageUsersBtnTop) {
        if (currentUser && currentUser.role === 'admin') {
            manageUsersBtnTop.style.display = 'flex';
        } else {
            manageUsersBtnTop.style.display = 'none';
        }
    }
    
    // 设置退出登录按钮事件
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.onclick = handleLogout;
    }
    
    // 设置用户管理按钮事件（左侧边栏）
    const manageUsersBtn2 = document.getElementById('manage-users-btn');
    if (manageUsersBtn2) {
        manageUsersBtn2.onclick = showUserManagementModal;
    }
    
    // 设置用户管理按钮事件（顶部工具栏）
    if (manageUsersBtnTop) {
        manageUsersBtnTop.onclick = showUserManagementModal;
    }
    
    // 设置导出Excel按钮事件（顶部工具栏）
    const exportExcelBtnTop = document.getElementById('export-excel-btn-top');
    if (exportExcelBtnTop) {
        const newExportExcelBtn = exportExcelBtnTop.cloneNode(true);
        exportExcelBtnTop.parentNode.replaceChild(newExportExcelBtn, exportExcelBtnTop);
        newExportExcelBtn.addEventListener('click', exportToExcel);
    }
    
    // 设置下载模板按钮事件（顶部工具栏）
    const downloadTemplateBtnTop = document.getElementById('download-template-btn-top');
    if (downloadTemplateBtnTop) {
        const newDownloadTemplateBtn = downloadTemplateBtnTop.cloneNode(true);
        downloadTemplateBtnTop.parentNode.replaceChild(newDownloadTemplateBtn, downloadTemplateBtnTop);
        newDownloadTemplateBtn.addEventListener('click', downloadTemplate);
    }
    
    // 设置导入数据按钮事件（顶部工具栏）
    const importDataBtnTop = document.getElementById('import-data-btn-top');
    const importFileInputTop = document.getElementById('import-file-input-top');
    if (importDataBtnTop && importFileInputTop) {
        const newImportDataBtn = importDataBtnTop.cloneNode(true);
        importDataBtnTop.parentNode.replaceChild(newImportDataBtn, importDataBtnTop);
        newImportDataBtn.addEventListener('click', function() {
            importFileInputTop.click();
        });
        importFileInputTop.onchange = restoreData;
    }
}

// 处理登录
function handleLogin() {
    console.log('handleLogin被调用');
    
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');
    const errorElement = document.getElementById('login-error');
    
    if (!usernameInput || !passwordInput) {
        console.error('登录表单元素未找到');
        return;
    }
    
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    
    console.log('登录尝试:', { username, hasPassword: !!password });
    
    if (!username || !password) {
        if (errorElement) {
            errorElement.textContent = '请输入用户名和密码';
            errorElement.style.display = 'block';
        }
        return;
    }
    
    // 验证用户
    const user = data.users.find(u => u.username === username && u.password === password);
    console.log('用户验证结果:', { found: !!user, usersCount: data.users.length });
    
    if (user) {
        currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(user));
        if (errorElement) {
            errorElement.style.display = 'none';
        }
        console.log('登录成功，准备显示应用');
        showApp();
        // 登录成功后加载数据并初始化界面
        loadData().then(() => {
            console.log('数据加载完成');
            loadCurrentSelection();
            renderProjectList();
            // 如果有选中的项目和表单，自动选择
            if (currentProjectId && currentFormId) {
                selectForm(currentProjectId, currentFormId);
            }
            setupEventListeners();
            // 启动定时同步
            startSyncInterval();
            console.log('登录后初始化完成');
        });
    } else {
        if (errorElement) {
            errorElement.textContent = '用户名或密码错误';
            errorElement.style.display = 'block';
        }
        console.log('登录失败：用户名或密码错误');
    }
}

// 处理退出登录
function handleLogout() {
    console.log('handleLogout被调用');
    if (confirm('确定要退出登录吗？')) {
        console.log('确认退出登录，开始清除所有状态');
        
        // 清除localStorage中的所有相关数据
        localStorage.removeItem('currentUser');
        localStorage.removeItem('currentProjectId');
        localStorage.removeItem('currentFormId');
        
        // 重置所有全局状态变量
        currentUser = null;
        currentProjectId = null;
        currentFormId = null;
        editingActionId = null;
        selectedActions.clear();
        
        console.log('状态已清除，准备显示登录页面');
        
        // 强制刷新页面以确保完全重置状态
        window.location.reload();
    }
}

// 获取角色标签
function getRoleLabel(role) {
    const roleLabels = {
        admin: '管理员',
        client: '客户',
        it: 'IT'
    };
    return roleLabels[role] || role;
}

// 显示用户管理模态框
function showUserManagementModal() {
    if (currentUser.role !== 'admin') return;
    
    const userList = document.getElementById('user-list');
    userList.innerHTML = '';
    
    data.users.forEach(user => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        userItem.innerHTML = `
            <div class="user-info">
                <div class="user-name">${user.username}</div>
                <div class="user-role">${getRoleLabel(user.role)}</div>
            </div>
            <div class="user-actions">
                <button class="user-action-btn" onclick="editUser('${user.id}')">编辑</button>
                <button class="user-action-btn delete" onclick="confirmDeleteUser('${user.id}')">删除</button>
            </div>
        `;
        userList.appendChild(userItem);
    });
    
    // 设置新建用户按钮事件
    document.getElementById('add-user-btn').onclick = function() {
        document.getElementById('edit-user-id').value = '';
        document.getElementById('edit-username').value = '';
        document.getElementById('edit-password').value = '';
        document.getElementById('edit-role').value = 'client';
        document.getElementById('edit-user-title').textContent = '新建用户';
        document.getElementById('edit-user-modal').classList.add('show');
    };
    
    document.getElementById('user-management-modal').classList.add('show');
}

// 关闭用户管理模态框
function closeUserManagementModal() {
    document.getElementById('user-management-modal').classList.remove('show');
}

// 关闭编辑用户模态框
function closeEditUserModal() {
    document.getElementById('edit-user-modal').classList.remove('show');
}

// 从localStorage加载当前选中状态
function loadCurrentSelection() {
    try {
        const savedProjectId = localStorage.getItem('currentProjectId');
        const savedFormId = localStorage.getItem('currentFormId');
        if (savedProjectId) {
            currentProjectId = savedProjectId;
        }
        if (savedFormId) {
            currentFormId = savedFormId;
        }
        console.log('加载选中状态:', { currentProjectId, currentFormId });
    } catch (error) {
        console.error('加载选中状态失败:', error);
    }
}

// 保存当前选中状态到localStorage
function saveCurrentSelection() {
    try {
        localStorage.setItem('currentProjectId', currentProjectId);
        localStorage.setItem('currentFormId', currentFormId);
        console.log('保存选中状态:', { currentProjectId, currentFormId });
    } catch (error) {
        console.error('保存选中状态失败:', error);
    }
}

// 加载数据
async function loadData() {
    console.log('开始加载数据:', { timestamp: new Date().toISOString() });
    updateSyncStatus('syncing', '同步中...');
    try {
        if (API_URL !== null) {
            // 本地或Vercel环境：使用服务器存储
            const apiUrl = API_URL || '/api';
            console.log('从服务器加载数据:', apiUrl);
            const response = await fetch(`${apiUrl}/data`);
            if (response.ok) {
                data = await response.json();
                console.log('服务器数据加载成功:', { projectCount: data.projects.length });
                // 确保logs字段存在
                if (!data.logs) {
                    data.logs = [];
                }
                // 确保users字段存在且有默认用户
                if (!data.users || data.users.length === 0) {
                    data.users = [
                        {
                            id: '1',
                            username: 'admin',
                            password: 'admin123',
                            role: 'admin'
                        },
                        {
                            id: '2',
                            username: 'client',
                            password: 'client123',
                            role: 'client'
                        },
                        {
                            id: '3',
                            username: 'it',
                            password: 'it123',
                            role: 'it'
                        }
                    ];
                    // 保存默认用户到服务器
                    saveData();
                }
                updateSyncStatus('synced', '已同步');
            } else {
                // 服务器错误，使用本地备份
                console.error('从服务器加载数据失败，使用本地备份');
                const stored = localStorage.getItem('actionTrackerBackup');
                if (stored) {
                    data = JSON.parse(stored);
                    console.log('本地备份加载成功:', { projectCount: data.projects.length });
                    if (!data.logs) {
                        data.logs = [];
                    }
                    if (!data.users || data.users.length === 0) {
                    data.users = [
                        {
                            id: '1',
                            username: 'admin',
                            password: 'admin123',
                            role: 'admin'
                        },
                        {
                            id: '2',
                            username: 'client',
                            password: 'client123',
                            role: 'client'
                        },
                        {
                            id: '3',
                            username: 'it',
                            password: 'it123',
                            role: 'it'
                        }
                    ];
                }
                updateSyncStatus('synced', '已同步 (本地)');
            } else {
                data = {
                    projects: [],
                    logs: [],
                    users: [
                        {
                            id: '1',
                            username: 'admin',
                            password: 'admin123',
                            role: 'admin'
                        },
                        {
                            id: '2',
                            username: 'client',
                            password: 'client123',
                            role: 'client'
                        },
                        {
                            id: '3',
                            username: 'it',
                            password: 'it123',
                            role: 'it'
                        }
                    ]
                };
                console.log('无本地备份，初始化默认用户数据');
                updateSyncStatus('synced', '已同步');
            }
        }
    } else {
        // GitHub Pages或本地文件环境：使用localStorage
            const stored = localStorage.getItem('actionTrackerBackup');
            if (stored) {
                data = JSON.parse(stored);
                console.log('本地数据加载成功:', { projectCount: data.projects.length });
                if (!data.logs) {
                    data.logs = [];
                }
                if (!data.users) {
                    data.users = [];
                }
                updateSyncStatus('synced', '已同步');
            } else {
                data = {
                    projects: [],
                    logs: [],
                    users: [
                        {
                            id: '1',
                            username: 'admin',
                            password: 'admin123',
                            role: 'admin'
                        },
                        {
                            id: '2',
                            username: 'client',
                            password: 'client123',
                            role: 'client'
                        },
                        {
                            id: '3',
                            username: 'it',
                            password: 'it123',
                            role: 'it'
                        }
                    ]
                };
                console.log('无本地数据，初始化空数据');
                updateSyncStatus('synced', '已同步');
            }
        }
    } catch (error) {
        console.error('加载数据失败:', error);
        const stored = localStorage.getItem('actionTrackerBackup');
        if (stored) {
            data = JSON.parse(stored);
            console.log('错误时本地备份加载成功:', { projectCount: data.projects.length });
            if (!data.logs) {
                data.logs = [];
            }
            if (!data.users) {
                data.users = [];
            }
            updateSyncStatus('synced', '已同步 (本地)');
        } else {
            data = {
                projects: [],
                logs: [],
                users: [
                    {
                        id: '1',
                        username: 'admin',
                        password: 'admin123',
                        role: 'admin'
                    },
                    {
                        id: '2',
                        username: 'client',
                        password: 'client123',
                        role: 'client'
                    },
                    {
                        id: '3',
                        username: 'it',
                        password: 'it123',
                        role: 'it'
                    }
                ]
            };
            console.log('错误时无本地备份，初始化空数据');
            updateSyncStatus('error', '同步失败');
        }
    } finally {
        console.log('数据加载完成:', { projectCount: data.projects.length });
    }
}

// 保存数据
function saveData() {
    console.log('开始保存数据:', { timestamp: new Date().toISOString(), projectCount: data.projects.length });
    
    // 立即保存本地备份（同步操作，确保数据不丢失）
    try {
        localStorage.setItem('actionTrackerBackup', JSON.stringify(data));
        console.log('本地备份保存成功:', { backupSize: JSON.stringify(data).length });
    } catch (error) {
        console.error('本地备份保存失败:', error);
    }
    
    // 立即更新同步状态为同步中
    updateSyncStatus('syncing', '保存中...');
    
    // 在后台执行网络请求，不阻塞UI
    if (API_URL !== null) {
        const apiUrl = API_URL || '/api';
        console.log('保存到服务器:', apiUrl);
        
        fetch(`${apiUrl}/data`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        }).then(response => {
            if (response.ok) {
                console.log('数据保存到服务器成功');
                updateSyncStatus('synced', '已同步');
            } else {
                console.error('保存到服务器失败');
                updateSyncStatus('error', '保存失败');
            }
        }).catch(error => {
            console.error('保存数据失败:', error);
            updateSyncStatus('synced', '已同步 (本地)');
        });
    } else {
        // GitHub Pages或本地文件环境：直接保存到localStorage
        updateSyncStatus('synced', '已同步');
    }
}

// 更新同步状态
function updateSyncStatus(status, message) {
    const syncStatus = document.getElementById('sync-status');
    if (!syncStatus) return;
    
    // 移除所有状态类
    syncStatus.classList.remove('syncing', 'synced', 'error');
    
    // 添加当前状态类
    syncStatus.classList.add(status);
    
    // 更新消息
    const span = syncStatus.querySelector('span');
    if (span) {
        span.textContent = message;
    }
}

// 启动定时同步
function startSyncInterval() {
    // 只在本地环境下启动同步间隔
    if (API_URL) {
        // 每30秒同步一次数据
        syncInterval = setInterval(async () => {
            try {
                // 检查是否有用户正在编辑，如果有，跳过本次同步
                if (editingActionId) {
                    console.log('用户正在编辑，跳过本次同步');
                    return;
                }
                
                updateSyncStatus('syncing', '同步中...');
                await loadData();
                updateSyncStatus('synced', '已同步');
                // 重新渲染当前视图
                if (currentProjectId && currentFormId) {
                    const project = data.projects.find(p => p.id === currentProjectId);
                    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
                    if (form) {
                        renderActionsTable(filterAndSortActions(form.actions));
                        updateStats(form.actions);
                    }
                } else if (currentProjectId) {
                    renderProjectList();
                }
            } catch (error) {
                console.error('同步错误:', error);
                updateSyncStatus('error', '同步失败');
            }
        }, 30000);
    }
}

// 停止定时同步
function stopSyncInterval() {
    if (syncInterval) {
        clearInterval(syncInterval);
        syncInterval = null;
    }
}

// 生成唯一ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// 添加日志
function addLog(action, target, description) {
    const log = {
        id: generateId(),
        action: action, // create, update, delete
        target: target, // project, form, action
        description: description,
        timestamp: new Date().toISOString(),
        user: currentUser.username
    };
    
    data.logs.push(log);
    // 限制日志数量，只保留最近1000条
    if (data.logs.length > 1000) {
        data.logs = data.logs.slice(data.logs.length - 1000);
    }
    // 异步保存数据，不阻塞UI
    saveData();
}

// 设置事件监听器
function setupEventListeners() {
    // 侧边栏切换
    document.getElementById('toggle-sidebar-btn').addEventListener('click', toggleSidebar);
    
    // 项目部分切换
    document.getElementById('projects-section-header').addEventListener('click', function() {
        toggleSection('projects-section');
    });
    
    // 导入导出部分切换（如果存在）
    const importExportSectionHeader = document.getElementById('import-export-section-header');
    if (importExportSectionHeader) {
        importExportSectionHeader.addEventListener('click', function() {
            toggleSection('import-export-section');
        });
    }
    
    // 新建项目按钮
    document.getElementById('add-project-btn').addEventListener('click', function(e) {
        e.stopPropagation();
        showAddProjectModal();
    });
    
    // 导出Excel按钮（左侧栏）
    const exportExcelBtn = document.getElementById('export-excel-btn');
    if (exportExcelBtn) {
        exportExcelBtn.addEventListener('click', exportToExcel);
    }
    
    // 导出数据按钮（左侧栏）
    const exportDataBtn = document.getElementById('export-data-btn');
    if (exportDataBtn) {
        exportDataBtn.addEventListener('click', exportAllData);
    }
    
    // 下载模板按钮（左侧栏）
    const downloadTemplateBtn = document.getElementById('download-template-btn');
    if (downloadTemplateBtn) {
        downloadTemplateBtn.addEventListener('click', downloadTemplate);
    }
    
    // 导入数据按钮（左侧栏）
    const importDataBtn = document.getElementById('import-data-btn');
    if (importDataBtn) {
        importDataBtn.addEventListener('click', function() {
            document.getElementById('restore-input').click();
        });
    }
    
    // 操作日志按钮
    const showLogsBtn = document.getElementById('show-logs-btn');
    if (showLogsBtn) {
        showLogsBtn.addEventListener('click', showLogModal);
    }
    
    // 导入文件输入（左侧栏）
    const restoreInput = document.getElementById('restore-input');
    if (restoreInput) {
        restoreInput.addEventListener('change', restoreData);
    }
    
    // 项目模态框
    const closeProjectModalBtn = document.getElementById('close-project-modal');
    const cancelProjectBtn = document.getElementById('cancel-project-btn');
    const saveProjectBtn = document.getElementById('save-project-btn');
    if (closeProjectModalBtn) closeProjectModalBtn.addEventListener('click', closeProjectModal);
    if (cancelProjectBtn) cancelProjectBtn.addEventListener('click', closeProjectModal);
    if (saveProjectBtn) saveProjectBtn.addEventListener('click', saveProject);
    
    // 表单模态框
    const closeFormModalBtn = document.getElementById('close-form-modal');
    const cancelFormBtn = document.getElementById('cancel-form-btn');
    const saveFormBtn = document.getElementById('save-form-btn');
    if (closeFormModalBtn) closeFormModalBtn.addEventListener('click', closeFormModal);
    if (cancelFormBtn) cancelFormBtn.addEventListener('click', closeFormModal);
    if (saveFormBtn) saveFormBtn.addEventListener('click', saveForm);
    
    // 行动计划模态框
    const closeActionModalBtn = document.getElementById('close-action-modal');
    const cancelActionBtn = document.getElementById('cancel-action-btn');
    const saveActionBtn = document.getElementById('save-action-btn');
    if (closeActionModalBtn) closeActionModalBtn.addEventListener('click', closeActionModal);
    if (cancelActionBtn) cancelActionBtn.addEventListener('click', closeActionModal);
    if (saveActionBtn) saveActionBtn.addEventListener('click', saveAction);
    
    // 确认模态框
    const closeConfirmModalBtn = document.getElementById('close-confirm-modal');
    const cancelConfirmBtn = document.getElementById('cancel-confirm-btn');
    if (closeConfirmModalBtn) closeConfirmModalBtn.addEventListener('click', closeConfirmModal);
    if (cancelConfirmBtn) cancelConfirmBtn.addEventListener('click', closeConfirmModal);
    
    // 图片预览模态框
    const closeImagePreviewModalBtn = document.getElementById('close-image-preview-modal');
    const closePreviewBtn = document.getElementById('close-preview-btn');
    if (closeImagePreviewModalBtn) closeImagePreviewModalBtn.addEventListener('click', closeImagePreviewModal);
    if (closePreviewBtn) closePreviewBtn.addEventListener('click', closeImagePreviewModal);
    
    // 筛选模态框
    const closeFilterModalBtn = document.getElementById('close-filter-modal');
    const resetFilterBtn = document.getElementById('reset-filter-btn');
    const applyFilterBtn = document.getElementById('apply-filter-btn');
    if (closeFilterModalBtn) closeFilterModalBtn.addEventListener('click', closeFilterModal);
    if (resetFilterBtn) resetFilterBtn.addEventListener('click', resetFilters);
    if (applyFilterBtn) applyFilterBtn.addEventListener('click', applyFilters);
    
    // 日志模态框
    const closeLogModalBtn = document.getElementById('close-log-modal');
    const closeLogsBtn = document.getElementById('close-logs-btn');
    if (closeLogModalBtn) closeLogModalBtn.addEventListener('click', closeLogModal);
    if (closeLogsBtn) closeLogsBtn.addEventListener('click', closeLogModal);
    
    // 用户管理模态框
    const closeUserManagementModalBtn = document.getElementById('close-user-management-modal');
    const closeUserManagementBtn = document.getElementById('close-user-management-btn');
    if (closeUserManagementModalBtn) closeUserManagementModalBtn.addEventListener('click', closeUserManagementModal);
    if (closeUserManagementBtn) closeUserManagementBtn.addEventListener('click', closeUserManagementModal);
    
    // 编辑用户模态框
    const closeEditUserModalBtn = document.getElementById('close-edit-user-modal');
    const cancelEditUserBtn = document.getElementById('cancel-edit-user-btn');
    const saveUserBtn = document.getElementById('save-user-btn');
    if (closeEditUserModalBtn) closeEditUserModalBtn.addEventListener('click', closeEditUserModal);
    if (cancelEditUserBtn) cancelEditUserBtn.addEventListener('click', closeEditUserModal);
    if (saveUserBtn) saveUserBtn.addEventListener('click', saveUser);
    
    // 选择所有复选框
    const selectAllCheckbox = document.getElementById('select-all');
    if (selectAllCheckbox) selectAllCheckbox.addEventListener('change', toggleSelectAll);
    
    // 批量删除按钮
    const batchDeleteBtn = document.getElementById('batch-delete-btn');
    if (batchDeleteBtn) batchDeleteBtn.addEventListener('click', batchDeleteActions);
    
    // 新建表单按钮
    const addFormBtn = document.getElementById('add-form-btn');
    if (addFormBtn) {
        addFormBtn.addEventListener('click', function() {
            showAddFormModal(currentProjectId);
        });
    }
    
    // 新建行动计划按钮
    const addActionBtn = document.getElementById('add-action-btn');
    if (addActionBtn) addActionBtn.addEventListener('click', showAddActionModal);
    
    // 表格头部排序和筛选
    document.querySelectorAll('.header-title[data-sort]').forEach(elem => {
        elem.addEventListener('click', function() {
            const field = this.getAttribute('data-sort');
            toggleSort(field);
        });
    });
    
    document.querySelectorAll('.header-action-btn[data-filter]').forEach(elem => {
        elem.addEventListener('click', function() {
            const field = this.getAttribute('data-filter');
            showFilterModal(field);
        });
    });
    
    // 键盘事件
    const projectNameInput = document.getElementById('project-name');
    if (projectNameInput) {
        projectNameInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') saveProject();
        });
    }
    
    const formNameInput = document.getElementById('form-name');
    if (formNameInput) {
        formNameInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') saveForm();
        });
    }
    
    const actionOwnerInput = document.getElementById('action-owner');
    if (actionOwnerInput) {
        actionOwnerInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') saveAction();
        });
    }
}

// 切换侧边栏
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const toggleBtn = document.getElementById('toggle-sidebar-btn');
    const icon = toggleBtn.querySelector('i');
    
    sidebar.classList.toggle('collapsed');
    
    if (sidebar.classList.contains('collapsed')) {
        icon.classList.remove('fa-chevron-left');
        icon.classList.add('fa-chevron-right');
        toggleBtn.title = '展开侧边栏';
    } else {
        icon.classList.remove('fa-chevron-right');
        icon.classList.add('fa-chevron-left');
        toggleBtn.title = '收起侧边栏';
    }
}

// 切换部分展开/折叠
function toggleSection(sectionId) {
    console.log('toggleSection被调用:', sectionId);
    
    const icon = document.getElementById(`${sectionId}-icon`);
    const content = document.getElementById(sectionId === 'projects-section' ? 'project-list' : 'import-export-group');
    
    console.log('icon元素:', icon);
    console.log('content元素:', content);
    
    if (icon) {
        icon.classList.toggle('collapsed');
        if (icon.classList.contains('collapsed')) {
            icon.classList.remove('fa-chevron-down');
            icon.classList.add('fa-chevron-right');
        } else {
            icon.classList.remove('fa-chevron-right');
            icon.classList.add('fa-chevron-down');
        }
        console.log('icon切换完成');
    }
    
    if (content) {
        content.classList.toggle('collapsed');
        if (content.classList.contains('collapsed')) {
            content.style.display = 'none';
        } else {
            content.style.display = 'block';
        }
        console.log('content切换完成');
    }
}

// 渲染项目列表
function renderProjectList() {
    const projectList = document.getElementById('project-list');
    projectList.innerHTML = '';
    
    // 为没有index的action添加序号（兼容旧数据）
    data.projects.forEach(project => {
        project.forms.forEach(form => {
            form.actions.forEach((action, idx) => {
                if (!action.index) {
                    action.index = idx + 1;
                }
            });
        });
    });
    
    data.projects.forEach(project => {
        const projectItem = document.createElement('li');
        projectItem.className = 'project-item';
        
        // 计算项目总行动计划数
        const totalActions = project.forms.reduce((sum, form) => sum + form.actions.length, 0);
        
        projectItem.innerHTML = `
            <div class="project-header ${currentProjectId === project.id ? 'active' : ''}" 
                 onclick="selectProject('${project.id}')">
                <i class="fas fa-chevron-down project-icon" id="project-icon-${project.id}"></i>
                <span class="project-name">${escapeHtml(project.name)}</span>
                <span class="project-count" title="总问题数">${totalActions}</span>
                <div class="project-actions">
                    <button class="project-action-btn" onclick="event.stopPropagation(); showProjectSummary('${project.id}')" title="项目总结">
                        <i class="fas fa-chart-pie"></i>
                    </button>
                    <button class="project-action-btn" onclick="event.stopPropagation(); showAddFormModal('${project.id}')" title="新建表单">
                        <i class="fas fa-plus"></i>
                    </button>
                    <button class="project-action-btn" onclick="event.stopPropagation(); editProject('${project.id}')" title="编辑">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="project-action-btn" onclick="event.stopPropagation(); confirmDeleteProject('${project.id}')" title="删除">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <ul class="form-list" id="form-list-${project.id}">
                ${project.forms.map(form => `
                    <li class="form-item">
                        <div class="form-header ${currentFormId === form.id ? 'active' : ''}" 
                             onclick="event.stopPropagation(); selectForm('${project.id}', '${form.id}')">
                            <i class="fas fa-file-alt form-icon"></i>
                            <span class="form-name">${escapeHtml(form.name)}</span>
                            <span class="form-count">${form.actions.length}</span>
                            <div class="form-actions">
                                <button class="form-action-btn" onclick="event.stopPropagation(); editForm('${project.id}', '${form.id}')" title="编辑">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="form-action-btn" onclick="event.stopPropagation(); confirmDeleteForm('${project.id}', '${form.id}')" title="删除">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </div>
                    </li>
                `).join('')}
            </ul>
        `;
        projectList.appendChild(projectItem);
    });
}

// 选择项目
function selectProject(projectId) {
    // 切换项目展开/折叠状态
    const projectIcon = document.getElementById(`project-icon-${projectId}`);
    if (projectIcon) {
        projectIcon.classList.toggle('collapsed');
        if (projectIcon.classList.contains('collapsed')) {
            projectIcon.classList.remove('fa-chevron-down');
            projectIcon.classList.add('fa-chevron-right');
        } else {
            projectIcon.classList.remove('fa-chevron-right');
            projectIcon.classList.add('fa-chevron-down');
        }
        
        // 切换表单列表显示/隐藏
        const formList = document.getElementById(`form-list-${projectId}`);
        if (formList) {
            formList.classList.toggle('collapsed');
            if (formList.classList.contains('collapsed')) {
                formList.style.display = 'none';
            } else {
                formList.style.display = 'block';
            }
        }
    }
    
    // 只有当点击的是不同项目时才更新当前选择
    if (currentProjectId !== projectId) {
        currentProjectId = projectId;
        currentFormId = null;
        saveCurrentSelection();
        updateBreadcrumb();
        updateToolbar();
        
        const project = data.projects.find(p => p.id === projectId);
        if (project) {
            document.getElementById('add-form-btn').style.display = 'flex';
            document.getElementById('add-action-btn').style.display = 'none';
            document.getElementById('table-container').style.display = 'none';
            document.getElementById('empty-state').style.display = 'flex';
            document.getElementById('stats-bar').style.display = 'none';
        }
    }
}

// 选择表单
function selectForm(projectId, formId) {
    currentProjectId = projectId;
    currentFormId = formId;
    saveCurrentSelection();
    renderProjectList();
    updateBreadcrumb();
    updateToolbar();
    
    const project = data.projects.find(p => p.id === projectId);
    const form = project ? project.forms.find(f => f.id === formId) : null;
    
    if (form) {
        document.getElementById('add-form-btn').style.display = 'none';
        document.getElementById('add-action-btn').style.display = 'flex';
        document.getElementById('table-container').style.display = 'block';
        document.getElementById('empty-state').style.display = 'none';
        document.getElementById('project-summary').style.display = 'none';
        console.log('渲染行动计划表格:', { actionCount: form.actions.length });
        renderActionsTable(filterAndSortActions(form.actions));
        updateStats(filterActions(form.actions));
    }
}

// 更新面包屑
function updateBreadcrumb() {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    document.getElementById('breadcrumb-project').textContent = project ? project.name : '选择项目';
    document.getElementById('breadcrumb-form').textContent = form ? form.name : '选择表单';
    
    document.getElementById('breadcrumb-separator').style.display = project ? 'inline' : 'none';
    document.getElementById('breadcrumb-form').style.display = form ? 'inline' : 'none';
}

// 更新工具栏
function updateToolbar() {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    document.getElementById('add-form-btn').style.display = project && !form ? 'flex' : 'none';
    document.getElementById('add-action-btn').style.display = form ? 'flex' : 'none';
    document.getElementById('batch-delete-btn').style.display = form ? 'flex' : 'none';
    
    // 显示导出Excel、导入模板、导入数据按钮（选择表单后显示）
    const exportExcelBtnTop = document.getElementById('export-excel-btn-top');
    const downloadTemplateBtnTop = document.getElementById('download-template-btn-top');
    const importDataBtnTop = document.getElementById('import-data-btn-top');
    
    if (exportExcelBtnTop) exportExcelBtnTop.style.display = form ? 'flex' : 'none';
    if (downloadTemplateBtnTop) downloadTemplateBtnTop.style.display = form ? 'flex' : 'none';
    if (importDataBtnTop) importDataBtnTop.style.display = form ? 'flex' : 'none';
    
    // 更新批量删除按钮状态
    updateBatchDeleteButton();
}

// 更新批量删除按钮状态
function updateBatchDeleteButton() {
    const batchDeleteBtn = document.getElementById('batch-delete-btn');
    if (batchDeleteBtn) {
        batchDeleteBtn.style.display = selectedActions.size > 0 ? 'flex' : 'none';
    }
}

// 更新筛选按钮状态
function updateFilterButtonStates() {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    document.querySelectorAll('.header-action-btn[data-filter]').forEach(btn => {
        const field = btn.getAttribute('data-filter');
        if (filters[field] && filters[field].length > 0) {
            // 检查是否为全选
            let isAllSelected = false;
            if (form) {
                const allValues = new Set();
                form.actions.forEach(action => {
                    if (action[field]) {
                        allValues.add(action[field]);
                    }
                });
                // 如果筛选值数量等于所有值数量，认为是全选
                isAllSelected = filters[field].length === allValues.size;
            }
            
            if (isAllSelected) {
                btn.classList.remove('active-filter');
                btn.title = '筛选 (全选)';
            } else {
                btn.classList.add('active-filter');
                btn.title = `已筛选: ${filters[field].map(v => formatValue(v, field)).join(', ')}`;
            }
        } else {
            btn.classList.remove('active-filter');
            btn.title = '筛选';
        }
    });
}

// 渲染行动计划表格
function renderActionsTable(actions) {
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    
    // 更新筛选按钮状态
    updateFilterButtonStates();
    
    // 获取原始表单数据以计算正确的序号
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    const totalCount = form ? form.actions.length : actions.length;
    
    // 添加现有行动计划
    actions.forEach((action, index) => {
        const tr = document.createElement('tr');
        tr.id = `action-row-${action.id}`;
        
        if (editingActionId === action.id) {
            tr.className = 'editing';
            
            // 根据用户角色生成编辑内容
            let editContent = `
                <td style="width: 40px; text-align: center;" class="col-fixed-left col-fixed-left-1">
                    <input type="checkbox" ${selectedActions.has(action.id) ? 'checked' : ''} 
                           onchange="toggleSelectAction('${action.id}')" ${currentUser.role === 'it' ? 'disabled' : ''}>
                </td>
                <td style="width: 50px; text-align: left;" class="col-fixed-left col-fixed-left-2">
                    <div class="action-btns">
                        <button class="table-action-btn save" onclick="saveInlineEdit('${action.id}')" title="保存">
                            <i class="fas fa-check"></i>
                        </button>
                        <button class="table-action-btn cancel" onclick="cancelInlineEdit('${action.id}')" title="取消">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </td>
                <td style="width: 60px; text-align: center;">${action.index || index + 1}</td>
                <td style="width: 250px; text-align: left;">
                    <textarea id="edit-problem-${action.id}" 
                              style="width: 100%; height: 80px; resize: vertical;" ${currentUser.role === 'it' ? 'disabled' : ''}>${escapeHtml(action.problem || '')}</textarea>
                </td>
                <td style="width: 250px; text-align: left;">
                    <textarea id="edit-suggestion-${action.id}" 
                              style="width: 100%; height: 80px; resize: vertical;" ${currentUser.role === 'it' ? 'disabled' : ''}>${escapeHtml(action.suggestion || '')}</textarea>
                </td>
                <td style="width: 120px; text-align: center;">
                    <input type="file" id="edit-image-${action.id}" accept="image/*" multiple onchange="handleImageUpload(event, '${action.id}')" ${currentUser.role === 'it' ? 'disabled' : ''}>
                    ${(action.images && action.images.length > 0) ? `
                        <div class="image-cell">
                            ${action.images.map((image, index) => `
                                <div style="margin-top: 5px; margin-bottom: 5px;">
                                    <img src="${image}" style="max-width: 110px; max-height: 110px; border-radius: 4px; cursor: pointer;" onclick="previewImageModal('${action.id}', ${index})">
                                    ${currentUser.role !== 'it' ? `
                                        <button class="image-delete-btn" onclick="event.stopPropagation(); deleteActionImage('${action.id}', ${index})" title="删除图片">
                                            <i class="fas fa-trash"></i> 删除
                                        </button>
                                    ` : ''}
                                </div>
                            `).join('')}
                        </div>
                    ` : action.image ? `
                        <div class="image-cell">
                            <img src="${action.image}" style="max-width: 110px; max-height: 110px; margin-top: 5px; border-radius: 4px; cursor: pointer;" onclick="previewImageModal('${action.id}')">
                            ${currentUser.role !== 'it' ? `
                                <button class="image-delete-btn" onclick="event.stopPropagation(); deleteActionImage('${action.id}')" title="删除图片">
                                    <i class="fas fa-trash"></i> 删除
                                </button>
                            ` : ''}
                        </div>
                    ` : ''}
                </td>
                <td style="width: 100px; text-align: left;">
                    <select id="edit-priority-${action.id}" ${currentUser.role === 'it' ? 'disabled' : ''}>
                        <option value="high" ${action.priority === 'high' ? 'selected' : ''}>高</option>
                        <option value="medium" ${action.priority === 'medium' ? 'selected' : ''}>中</option>
                        <option value="low" ${action.priority === 'low' ? 'selected' : ''}>低</option>
                    </select>
                </td>
                <td style="width: 120px; text-align: left;">
                    <input type="text" id="edit-owner-${action.id}" value="${escapeHtml(action.owner || '')}">
                </td>
                <td style="width: 120px; text-align: left;">
                    <input type="date" id="edit-plan-completion-${action.id}" value="${action.planCompletionDate || ''}">
                </td>
                <td style="width: 120px; text-align: left;">
                    <input type="date" id="edit-actual-completion-${action.id}" value="${action.actualCompletionDate || ''}">
                </td>
                <td style="width: 100px; text-align: left;">
                    <select id="edit-status-${action.id}">
                        <option value="pending" ${action.status === 'pending' ? 'selected' : ''}>未开始</option>
                        <option value="in_progress" ${action.status === 'in_progress' ? 'selected' : ''}>进行中</option>
                        <option value="completed" ${action.status === 'completed' ? 'selected' : ''}>已完成</option>
                    </select>
                </td>
                <td style="width: 200px; text-align: left;">
                    <textarea id="edit-remark-${action.id}" 
                              style="width: 100%; height: 80px; resize: vertical;">${escapeHtml(action.remark || '')}</textarea>
                </td>
            `;
            
            tr.innerHTML = editContent;
        } else {
            // 根据用户角色生成查看内容
            let viewContent = `
                <td style="width: 40px; text-align: center;" class="col-fixed-left col-fixed-left-1">
                    <input type="checkbox" ${selectedActions.has(action.id) ? 'checked' : ''} 
                           onchange="toggleSelectAction('${action.id}')" ${currentUser.role === 'it' ? 'disabled' : ''}>
                </td>
                <td style="width: 50px; text-align: left;" class="col-fixed-left col-fixed-left-2">
                    <div class="action-btns">
                        ${currentUser.role !== 'it' ? `
                            <button class="table-action-btn delete" onclick="confirmDeleteAction('${action.id}')" title="删除">
                                <i class="fas fa-trash"></i>
                            </button>
                        ` : ''}
                    </div>
                </td>
                <td style="width: 60px; text-align: center;">${action.index || index + 1}</td>
                <td style="width: 250px; text-align: left;" ${currentUser.role !== 'it' ? `class="editable-cell" onclick="startInlineEdit('${action.id}')"` : ''}>${escapeHtml(action.problem || '-')}</td>
                <td style="width: 250px; text-align: left;" ${currentUser.role !== 'it' ? `class="editable-cell" onclick="startInlineEdit('${action.id}')"` : ''}>${escapeHtml(action.suggestion || '-')}</td>
                <td style="width: 120px; text-align: center;">
                    ${action.images && action.images.length > 0 ? `
                        <div class="image-cell">
                            ${action.images.map((image, index) => `
                                <div style="margin-bottom: 8px;">
                                    <img src="${image}" style="max-width: 110px; max-height: 110px; border-radius: 4px; cursor: pointer;" onclick="previewImageModal('${action.id}', ${index})">
                                </div>
                            `).join('')}
                        </div>
                    ` : action.image ? `
                        <div class="image-cell">
                            <img src="${action.image}" style="max-width: 110px; max-height: 110px; border-radius: 4px; cursor: pointer;" onclick="previewImageModal('${action.id}')">
                        </div>
                    ` : '<span style="color: #999;">无</span>'}
                </td>
                <td style="width: 100px; text-align: left;" ${currentUser.role !== 'it' ? `class="editable-cell" onclick="startInlineEdit('${action.id}')"` : ''}><span class="priority-tag priority-${action.priority}">${getPriorityLabel(action.priority)}</span></td>
                <td style="width: 120px; text-align: left;" class="editable-cell" onclick="startInlineEdit('${action.id}')">${escapeHtml(action.owner || '-')}</td>
                <td style="width: 120px; text-align: left;" class="editable-cell" onclick="startInlineEdit('${action.id}')">${action.planCompletionDate || '-'}</td>
                <td style="width: 120px; text-align: left;" class="editable-cell" onclick="startInlineEdit('${action.id}')">${action.actualCompletionDate || '-'}</td>
                <td style="width: 100px; text-align: left;" class="editable-cell" onclick="startInlineEdit('${action.id}')"><span class="status-tag status-${action.status}">${getStatusLabel(action.status)}</span></td>
                <td style="width: 200px; text-align: left;" class="editable-cell" onclick="startInlineEdit('${action.id}')">${escapeHtml(action.remark || '-')}</td>
            `;
            
            tr.innerHTML = viewContent;
        }
        
        tbody.appendChild(tr);
    });
    
    // 只有非IT用户才能看到新增行
    if (currentUser.role !== 'it') {
        const addRow = document.createElement('tr');
        addRow.className = 'add-row';
        addRow.innerHTML = `
            <td style="width: 40px; text-align: center;" class="col-fixed-left col-fixed-left-1">
                <input type="checkbox" disabled>
            </td>
            <td style="width: 50px; text-align: left;" class="col-fixed-left col-fixed-left-2">
                <div class="action-btns">
                    <button class="table-action-btn save" onclick="addNewAction()" title="添加">
                        <i class="fas fa-plus"></i>
                    </button>
                </div>
            </td>
            <td style="width: 60px; text-align: center;">${totalCount + 1}</td>
            <td style="width: 250px; text-align: left;">
                <textarea id="new-problem" placeholder="问题描述" style="width: 100%; height: 60px; resize: vertical;"></textarea>
            </td>
            <td style="width: 250px; text-align: left;">
                <textarea id="new-suggestion" placeholder="修改建议" style="width: 100%; height: 60px; resize: vertical;"></textarea>
            </td>
            <td style="width: 120px; text-align: center;">
                <input type="file" id="new-image" accept="image/*" multiple onchange="previewNewImage(this)">
                <div id="new-image-preview" style="margin-top: 5px; max-width: 110px; max-height: 110px; display: none">
                    <img id="new-preview-img" src="" style="max-width: 100%; max-height: 100%; border-radius: 4px;">
                    <p style="font-size: 12px; color: #666; margin-top: 5px;">支持多选</p>
                </div>
            </td>
            <td style="width: 100px; text-align: left;">
                <select id="new-priority">
                    <option value="medium">中</option>
                    <option value="high">高</option>
                    <option value="low">低</option>
                </select>
            </td>
            <td style="width: 120px; text-align: left;">
                <input type="text" id="new-owner" placeholder="负责人">
            </td>
            <td style="width: 120px; text-align: left;">
                <input type="date" id="new-plan-completion">
            </td>
            <td style="width: 120px; text-align: left;">
                <input type="date" id="new-actual-completion">
            </td>
            <td style="width: 100px; text-align: left;">
                <select id="new-status">
                    <option value="pending">未开始</option>
                    <option value="in_progress">进行中</option>
                    <option value="completed">已完成</option>
                </select>
            </td>
            <td style="width: 200px; text-align: left;">
                <textarea id="new-remark" placeholder="备注" style="width: 100%; height: 60px; resize: vertical;"></textarea>
            </td>
        `;
        tbody.appendChild(addRow);
        
        if (actions.length === 0) {
            // 如果没有数据，自动聚焦到新增行
            setTimeout(() => {
                document.getElementById('new-owner').focus();
            }, 100);
        }
    }
}

// 更新统计信息
function updateStats(actions) {
    const total = actions.length;
    const completed = actions.filter(a => a.status === 'completed').length;
    const inProgress = actions.filter(a => a.status === 'in_progress').length;
    const pending = actions.filter(a => a.status === 'pending').length;
    
    document.getElementById('total-count').textContent = total;
    document.getElementById('completed-count').textContent = completed;
    document.getElementById('in-progress-count').textContent = inProgress;
    document.getElementById('pending-count').textContent = pending;
    document.getElementById('stats-bar').style.display = 'flex';
}

// 根据状态筛选
function filterByStatus(status) {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    if (!form) return;
    
    if (status === 'all') {
        // 显示全部 - 清除状态筛选
        delete filters['status'];
        showToast('显示全部数据', 'success');
    } else {
        // 根据状态筛选 - 使用英文状态值
        filters['status'] = [status];
        const statusLabelMap = {
            'completed': '已完成',
            'in_progress': '进行中',
            'pending': '未开始'
        };
        showToast(`已筛选: ${statusLabelMap[status]}`, 'success');
    }
    
    // 更新筛选按钮状态
    updateFilterButtonStates();
    
    // 重新渲染表格
    renderActionsTable(filterAndSortActions(form.actions));
    // 统计始终显示全部数据的统计
    updateStats(form.actions);
}

// 开始内联编辑
function startInlineEdit(actionId) {
    console.log('startInlineEdit被调用:', { actionId, currentUser: currentUser?.username, role: currentUser?.role });
    
    // IT用户可以编辑特定字段（负责人、计划完成日期、实际完成日期、状态、备注）
    // 管理员和客户可以编辑所有字段
    
    editingActionId = actionId;
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    if (form) {
        console.log('开始渲染编辑表格');
        renderActionsTable(filterAndSortActions(form.actions));
    } else {
        console.error('表单未找到');
    }
}

// 保存内联编辑
function saveInlineEdit(actionId) {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    if (!form) {
        showToast('请先选择一个表单', 'error');
        return;
    }
    
    const action = form.actions.find(a => a.id === actionId);
    if (!action) return;
    
    const oldOwner = action.owner;
    action.owner = document.getElementById(`edit-owner-${action.id}`).value.trim();
    action.planCompletionDate = document.getElementById(`edit-plan-completion-${action.id}`).value;
    action.actualCompletionDate = document.getElementById(`edit-actual-completion-${action.id}`).value;
    action.priority = document.getElementById(`edit-priority-${action.id}`).value;
    action.status = document.getElementById(`edit-status-${action.id}`).value;
    
    // IT用户只能编辑特定字段
    if (currentUser.role !== 'it') {
        action.problem = document.getElementById(`edit-problem-${action.id}`).value.trim();
        action.suggestion = document.getElementById(`edit-suggestion-${action.id}`).value.trim();
    }
    
    action.remark = document.getElementById(`edit-remark-${action.id}`).value.trim();
    
    addLog('update', 'action', `更新行动计划: ${oldOwner} → ${action.owner} (表单: ${form.name})`);
    
    editingActionId = null;
    saveData(); // 后台保存，不阻塞UI
    renderProjectList();
    renderActionsTable(filterAndSortActions(form.actions));
    updateStats(filterActions(form.actions));
    showToast('保存成功', 'success');
}

// 取消内联编辑
function cancelInlineEdit(actionId) {
    editingActionId = null;
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    if (form) {
        renderActionsTable(filterAndSortActions(form.actions));
    }
}

// 切换全选
function toggleSelectAll() {
    const selectAll = document.getElementById('select-all');
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    if (!form) {
        showToast('请先选择一个表单', 'error');
        return;
    }
    
    if (selectAll.checked) {
        form.actions.forEach(action => selectedActions.add(action.id));
    } else {
        selectedActions.clear();
    }
    
    renderActionsTable(filterAndSortActions(form.actions));
    updateBatchDeleteButton();
}

// 切换选择单个行动计划
function toggleSelectAction(actionId) {
    if (selectedActions.has(actionId)) {
        selectedActions.delete(actionId);
    } else {
        selectedActions.add(actionId);
    }
    
    // 更新批量删除按钮状态
    updateBatchDeleteButton();
}

// 显示添加项目模态框
function showAddProjectModal() {
    document.getElementById('project-modal-title').textContent = '新建项目';
    document.getElementById('project-name').value = '';
    document.getElementById('project-desc').value = '';
    document.getElementById('project-modal').classList.add('show');
    document.getElementById('project-name').focus();
}

// 关闭项目模态框
function closeProjectModal() {
    document.getElementById('project-modal').classList.remove('show');
}

// 保存项目
function saveProject() {
    const name = document.getElementById('project-name').value.trim();
    const desc = document.getElementById('project-desc').value.trim();
    
    if (!name) {
        showToast('请输入项目名称', 'error');
        return;
    }
    
    const project = {
        id: generateId(),
        name: name,
        description: desc,
        forms: []
    };
    
    data.projects.push(project);
    addLog('create', 'project', `创建项目: ${project.name}`);
    saveData(); // 后台保存，不阻塞UI
    renderProjectList();
    closeProjectModal();
    showToast('项目创建成功', 'success');
}

// 编辑项目
function editProject(projectId) {
    const project = data.projects.find(p => p.id === projectId);
    if (!project) return;
    
    document.getElementById('project-modal-title').textContent = '编辑项目';
    document.getElementById('project-name').value = project.name;
    document.getElementById('project-desc').value = project.description || '';
    document.getElementById('project-modal').classList.add('show');
    
    const saveBtn = document.getElementById('save-project-btn');
    const originalOnClick = saveBtn.onclick;
    
    saveBtn.onclick = function() {
        const name = document.getElementById('project-name').value.trim();
        const desc = document.getElementById('project-desc').value.trim();
        
        if (!name) {
            showToast('请输入项目名称', 'error');
            return;
        }
        
        const oldName = project.name;
        project.name = name;
        project.description = desc;
        addLog('update', 'project', `更新项目: ${oldName} → ${name}`);
        saveData(); // 后台保存，不阻塞UI
        renderProjectList();
        updateBreadcrumb();
        closeProjectModal();
        showToast('项目更新成功', 'success');
        
        // 恢复原始点击事件
        saveBtn.onclick = originalOnClick;
    };
}

// 确认删除项目
function confirmDeleteProject(projectId) {
    const project = data.projects.find(p => p.id === projectId);
    if (!project) return;
    
    document.getElementById('confirm-message').textContent = 
        `确定要删除项目"${project.name}"及其所有表单和行动计划吗？此操作不可撤销。`;
    
    const confirmBtn = document.getElementById('confirm-delete-btn');
    confirmBtn.onclick = function() {
        const projectName = project.name;
        data.projects = data.projects.filter(p => p.id !== projectId);
        addLog('delete', 'project', `删除项目: ${projectName}`);
        if (currentProjectId === projectId) {
            currentProjectId = null;
            currentFormId = null;
            updateBreadcrumb();
            updateToolbar();
            document.getElementById('table-container').style.display = 'none';
            document.getElementById('empty-state').style.display = 'flex';
            document.getElementById('stats-bar').style.display = 'none';
        }
        saveData(); // 后台保存，不阻塞UI
        renderProjectList();
        closeConfirmModal();
        showToast('项目删除成功', 'success');
    };
    
    document.getElementById('confirm-modal').classList.add('show');
}

// 显示添加表单模态框
function showAddFormModal(projectId) {
    currentProjectId = projectId;
    document.getElementById('form-modal-title').textContent = '新建表单';
    document.getElementById('form-name').value = '';
    document.getElementById('form-desc').value = '';
    document.getElementById('form-modal').classList.add('show');
    document.getElementById('form-name').focus();
}

// 关闭表单模态框
function closeFormModal() {
    document.getElementById('form-modal').classList.remove('show');
}

// 保存表单
function saveForm() {
    const name = document.getElementById('form-name').value.trim();
    const desc = document.getElementById('form-desc').value.trim();
    
    if (!name) {
        showToast('请输入表单名称', 'error');
        return;
    }
    
    const project = data.projects.find(p => p.id === currentProjectId);
    if (!project) return;
    
    const form = {
        id: generateId(),
        name: name,
        description: desc,
        actions: []
    };
    
    project.forms.push(form);
    addLog('create', 'form', `创建表单: ${form.name} (项目: ${project.name})`);
    saveData(); // 后台保存，不阻塞UI
    renderProjectList();
    closeFormModal();
    showToast('表单创建成功', 'success');
}

// 编辑表单
function editForm(projectId, formId) {
    const project = data.projects.find(p => p.id === projectId);
    const form = project ? project.forms.find(f => f.id === formId) : null;
    if (!form) {
        showToast('请先选择一个表单', 'error');
        return;
    }
    
    document.getElementById('form-modal-title').textContent = '编辑表单';
    document.getElementById('form-name').value = form.name;
    document.getElementById('form-desc').value = form.description || '';
    document.getElementById('form-modal').classList.add('show');
    
    const saveBtn = document.getElementById('save-form-btn');
    const originalOnClick = saveBtn.onclick;
    
    saveBtn.onclick = function() {
        const name = document.getElementById('form-name').value.trim();
        const desc = document.getElementById('form-desc').value.trim();
        
        if (!name) {
            showToast('请输入表单名称', 'error');
            return;
        }
        
        const oldName = form.name;
        form.name = name;
        form.description = desc;
        addLog('update', 'form', `更新表单: ${oldName} → ${name} (项目: ${project.name})`);
        saveData(); // 后台保存，不阻塞UI
        renderProjectList();
        updateBreadcrumb();
        closeFormModal();
        showToast('表单更新成功', 'success');
        
        // 恢复原始点击事件
        saveBtn.onclick = originalOnClick;
    };
}

// 确认删除表单
function confirmDeleteForm(projectId, formId) {
    const project = data.projects.find(p => p.id === projectId);
    const form = project ? project.forms.find(f => f.id === formId) : null;
    if (!form) return;
    
    document.getElementById('confirm-message').textContent = 
        `确定要删除表单"${form.name}"及其所有行动计划吗？此操作不可撤销。`;
    
    const confirmBtn = document.getElementById('confirm-delete-btn');
    confirmBtn.onclick = function() {
        const formName = form.name;
        project.forms = project.forms.filter(f => f.id !== formId);
        addLog('delete', 'form', `删除表单: ${formName} (项目: ${project.name})`);
        if (currentFormId === formId) {
            currentFormId = null;
            updateBreadcrumb();
            updateToolbar();
            document.getElementById('table-container').style.display = 'none';
            document.getElementById('empty-state').style.display = 'flex';
            document.getElementById('stats-bar').style.display = 'none';
        }
        saveData(); // 后台保存，不阻塞UI
        renderProjectList();
        closeConfirmModal();
        showToast('表单删除成功', 'success');
    };
    
    document.getElementById('confirm-modal').classList.add('show');
}

// 显示添加行动计划模态框
function showAddActionModal() {
    document.getElementById('action-modal-title').textContent = '新建行动计划';
    document.getElementById('action-owner').value = '';
    document.getElementById('action-priority').value = 'medium';
    document.getElementById('action-plan-completion').value = '';
    document.getElementById('action-actual-completion').value = '';
    document.getElementById('action-status').value = 'pending';
    document.getElementById('action-problem').value = '';
    document.getElementById('action-suggestion').value = '';
    document.getElementById('action-image').value = '';
    document.getElementById('action-remark').value = '';
    document.getElementById('image-preview').style.display = 'none';
    document.getElementById('action-modal').classList.add('show');
    document.getElementById('action-owner').focus();
}

// 关闭行动计划模态框
function closeActionModal() {
    document.getElementById('action-modal').classList.remove('show');
}

// 保存行动计划
function saveAction() {
    const owner = document.getElementById('action-owner').value.trim();
    const priority = document.getElementById('action-priority').value;
    const planCompletionDate = document.getElementById('action-plan-completion').value;
    const actualCompletionDate = document.getElementById('action-actual-completion').value;
    const status = document.getElementById('action-status').value;
    const problem = document.getElementById('action-problem').value.trim();
    const suggestion = document.getElementById('action-suggestion').value.trim();
    const remark = document.getElementById('action-remark').value.trim();
    const imageInput = document.getElementById('action-image');
    
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    if (!form) {
        showToast('请先选择一个表单', 'error');
        return;
    }
    
    const action = {
        id: generateId(),
        index: form.actions.length + 1, // 添加序号，保持唯一不变
        owner: owner,
        priority: priority,
        planCompletionDate: planCompletionDate,
        actualCompletionDate: actualCompletionDate,
        status: status,
        problem: problem,
        suggestion: suggestion,
        remark: remark,
        images: []
    };
    
    if (imageInput.files && imageInput.files.length > 0) {
        try {
            // 处理多张图片
            const files = Array.from(imageInput.files);
            const readers = [];
            
            files.forEach(file => {
                const reader = new FileReader();
                readers.push(new Promise((resolve, reject) => {
                    reader.onload = function(e) {
                        action.images.push(e.target.result);
                        resolve();
                    };
                    reader.onerror = function(error) {
                        console.error('图片处理失败:', error);
                        reject(error);
                    };
                    reader.readAsDataURL(file);
                }));
            });
            
            Promise.all(readers).then(() => {
                form.actions.push(action);
                addLog('create', 'action', `创建行动计划: ${action.owner || '未指定负责人'} (表单: ${form.name})`);
                saveData(); // 后台保存，不阻塞UI
                renderProjectList();
                renderActionsTable(filterAndSortActions(form.actions));
                updateStats(filterActions(form.actions));
                closeActionModal();
                showToast('行动计划创建成功', 'success');
            }).catch(error => {
                console.error('图片处理失败:', error);
                showToast('图片处理失败，请重试', 'error');
            });
        } catch (error) {
            console.error('图片处理失败:', error);
            showToast('图片处理失败，请重试', 'error');
        }
    } else {
        form.actions.push(action);
        addLog('create', 'action', `创建行动计划: ${action.owner || '未指定负责人'} (表单: ${form.name})`);
        saveData(); // 后台保存，不阻塞UI
        renderProjectList();
        renderActionsTable(filterAndSortActions(form.actions));
        updateStats(filterActions(form.actions));
        // 重置表单
        resetNewActionForm();
        showToast('行动计划创建成功', 'success');
    }
}

// 添加新行动计划（从表格行）
function addNewAction() {
    console.log('addNewAction被调用');
    
    const owner = document.getElementById('new-owner').value.trim();
    const priority = document.getElementById('new-priority').value;
    const planCompletionDate = document.getElementById('new-plan-completion').value;
    const actualCompletionDate = document.getElementById('new-actual-completion').value;
    const status = document.getElementById('new-status').value;
    const problem = document.getElementById('new-problem').value.trim();
    const suggestion = document.getElementById('new-suggestion').value.trim();
    const remark = document.getElementById('new-remark').value.trim();
    const imageInput = document.getElementById('new-image');
    
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    if (!form) {
        showToast('请先选择一个表单', 'error');
        return;
    }
    
    // 验证必填字段 - 任意字段有内容即可保存
    if (!owner && !problem && !suggestion && !remark) {
        showToast('请至少填写一个字段', 'error');
        return;
    }
    
    const action = {
        id: generateId(),
        owner: owner,
        priority: priority,
        planCompletionDate: planCompletionDate,
        actualCompletionDate: actualCompletionDate,
        status: status,
        problem: problem,
        suggestion: suggestion,
        remark: remark,
        images: []
    };
    
    if (imageInput.files && imageInput.files.length > 0) {
        try {
            const files = Array.from(imageInput.files);
            const readers = [];
            
            files.forEach(file => {
                const reader = new FileReader();
                readers.push(new Promise((resolve, reject) => {
                    reader.onload = function(e) {
                        action.images.push(e.target.result);
                        resolve();
                    };
                    reader.onerror = function(error) {
                        console.error('图片处理失败:', error);
                        reject(error);
                    };
                    reader.readAsDataURL(file);
                }));
            });
            
            Promise.all(readers).then(() => {
                form.actions.push(action);
                addLog('create', 'action', `创建行动计划: ${action.owner || '未指定负责人'} (表单: ${form.name})`);
                saveData();
                renderProjectList();
                renderActionsTable(filterAndSortActions(form.actions));
                updateStats(filterActions(form.actions));
                resetNewActionForm();
                showToast('行动计划创建成功', 'success');
            }).catch(error => {
                console.error('图片处理失败:', error);
                showToast('图片处理失败，请重试', 'error');
            });
        } catch (error) {
            console.error('图片处理失败:', error);
            showToast('图片处理失败，请重试', 'error');
        }
    } else {
        form.actions.push(action);
        addLog('create', 'action', `创建行动计划: ${action.owner || '未指定负责人'} (表单: ${form.name})`);
        saveData();
        renderProjectList();
        renderActionsTable(filterAndSortActions(form.actions));
        updateStats(filterActions(form.actions));
        resetNewActionForm();
        showToast('行动计划创建成功', 'success');
    }
}

// 重置新增行动计划表单
function resetNewActionForm() {
    document.getElementById('new-owner').value = '';
    document.getElementById('new-priority').value = 'medium';
    document.getElementById('new-plan-completion').value = '';
    document.getElementById('new-actual-completion').value = '';
    document.getElementById('new-status').value = 'pending';
    document.getElementById('new-problem').value = '';
    document.getElementById('new-suggestion').value = '';
    document.getElementById('new-remark').value = '';
    document.getElementById('new-image').value = '';
    document.getElementById('new-image-preview').style.display = 'none';
}

// 预览新图片
function previewNewImage(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('new-preview-img').src = e.target.result;
            document.getElementById('new-image-preview').style.display = 'block';
        };
        reader.readAsDataURL(input.files[0]);
    }
}

// 编辑用户
function editUser(userId) {
    if (currentUser.role !== 'admin') return;
    
    if (userId) {
        const user = data.users.find(u => u.id === userId);
        if (user) {
            document.getElementById('edit-user-id').value = user.id;
            document.getElementById('edit-username').value = user.username;
            document.getElementById('edit-password').value = '';
            document.getElementById('edit-role').value = user.role;
            document.getElementById('edit-user-title').textContent = '编辑用户';
        }
    }
    
    // 设置保存按钮事件
    document.getElementById('save-user-btn').onclick = saveUser;
    
    document.getElementById('edit-user-modal').classList.add('show');
}

// 保存用户
function saveUser() {
    if (currentUser.role !== 'admin') return;
    
    const userId = document.getElementById('edit-user-id').value;
    const username = document.getElementById('edit-username').value.trim();
    const password = document.getElementById('edit-password').value;
    const role = document.getElementById('edit-role').value;
    
    if (!username) {
        showToast('请输入用户名', 'error');
        return;
    }
    
    // 检查用户名是否已存在
    const existingUser = data.users.find(u => u.username === username && u.id !== userId);
    if (existingUser) {
        showToast('用户名已存在', 'error');
        return;
    }
    
    if (userId) {
        // 编辑用户
        const user = data.users.find(u => u.id === userId);
        if (user) {
            user.username = username;
            if (password) {
                user.password = password;
            }
            user.role = role;
            showToast('用户编辑成功', 'success');
        }
    } else {
        // 新建用户
        const newUser = {
            id: generateId(),
            username: username,
            password: password || '123456',
            role: role
        };
        data.users.push(newUser);
        showToast('用户创建成功', 'success');
    }
    
    saveData();
    showUserManagementModal();
    document.getElementById('edit-user-modal').classList.remove('show');
}

// 确认删除用户
function confirmDeleteUser(userId) {
    if (currentUser.role !== 'admin') return;
    
    const user = data.users.find(u => u.id === userId);
    if (!user) return;
    
    document.getElementById('confirm-message').textContent = 
        `确定要删除用户"${user.username}"吗？此操作不可撤销。`;
    
    const confirmBtn = document.getElementById('confirm-delete-btn');
    confirmBtn.onclick = function() {
        data.users = data.users.filter(u => u.id !== userId);
        saveData();
        showUserManagementModal();
        closeConfirmModal();
        showToast('用户删除成功', 'success');
    };
    
    document.getElementById('confirm-modal').classList.add('show');
}

// 处理图片上传
function handleImageUpload(event, actionId) {
    const input = event.target;
    if (input.files && input.files.length > 0) {
        const project = data.projects.find(p => p.id === currentProjectId);
        const form = project ? project.forms.find(f => f.id === currentFormId) : null;
        const action = form ? form.actions.find(a => a.id === actionId) : null;
        
        if (action) {
            // 确保 action.images 是数组
            if (!action.images) {
                action.images = [];
            }
            
            // 处理多张图片
            const files = Array.from(input.files);
            const readers = [];
            
            files.forEach(file => {
                const reader = new FileReader();
                readers.push(new Promise((resolve, reject) => {
                    reader.onload = function(e) {
                        action.images.push(e.target.result);
                        resolve();
                    };
                    reader.onerror = function(error) {
                        console.error('图片处理失败:', error);
                        reject(error);
                    };
                    reader.readAsDataURL(file);
                }));
            });
            
            Promise.all(readers).then(() => {
                saveData(); // 后台保存，不阻塞UI
                renderProjectList();
                renderActionsTable(filterAndSortActions(form.actions));
                showToast(`成功上传 ${files.length} 张图片`, 'success');
            }).catch(error => {
                console.error('图片处理失败:', error);
                showToast('图片处理失败，请重试', 'error');
            });
        }
    }
}

// 确认删除行动计划
function confirmDeleteAction(actionId) {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    const action = form ? form.actions.find(a => a.id === actionId) : null;
    
    if (!action) return;
    
    document.getElementById('confirm-message').textContent = 
        `确定要删除行动计划"${action.owner}"吗？此操作不可撤销。`;
    
    const confirmBtn = document.getElementById('confirm-delete-btn');
    confirmBtn.onclick = function() {
        form.actions = form.actions.filter(a => a.id !== actionId);
        addLog('delete', 'action', `删除行动计划: ${action.owner} (表单: ${form.name})`);
        saveData(); // 后台保存，不阻塞UI
        renderProjectList();
        renderActionsTable(filterAndSortActions(form.actions));
        updateStats(filterActions(form.actions));
        closeConfirmModal();
        showToast('行动计划删除成功', 'success');
    };
    
    document.getElementById('confirm-modal').classList.add('show');
}

// 批量删除行动计划
function batchDeleteActions() {
    if (selectedActions.size === 0) {
        showToast('请先选择要删除的行动计划', 'error');
        return;
    }
    
    document.getElementById('confirm-message').textContent = 
        `确定要删除选中的${selectedActions.size}个行动计划吗？此操作不可撤销。`;
    
    const confirmBtn = document.getElementById('confirm-delete-btn');
    confirmBtn.onclick = function() {
        const project = data.projects.find(p => p.id === currentProjectId);
        const form = project ? project.forms.find(f => f.id === currentFormId) : null;
        if (form) {
            form.actions = form.actions.filter(action => !selectedActions.has(action.id));
            addLog('delete', 'action', `批量删除行动计划: ${selectedActions.size}个 (表单: ${form.name})`);
            saveData(); // 后台保存，不阻塞UI
            selectedActions.clear();
            renderProjectList();
            renderActionsTable(filterAndSortActions(form.actions));
            updateStats(filterActions(form.actions));
            updateBatchDeleteButton();
            closeConfirmModal();
            showToast(`成功删除${selectedActions.size}个行动计划`, 'success');
        }
    };
    
    document.getElementById('confirm-modal').classList.add('show');
}

// 关闭确认模态框
function closeConfirmModal() {
    document.getElementById('confirm-modal').classList.remove('show');
}

// 预览图片模态框
function previewImageModal(actionId, imageIndex = 0) {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    const action = form ? form.actions.find(a => a.id === actionId) : null;
    
    if (action) {
        if (action.images && action.images.length > 0 && action.images[imageIndex]) {
            document.getElementById('preview-image').src = action.images[imageIndex];
            document.getElementById('image-preview-modal').classList.add('show');
        } else if (action.image) {
            document.getElementById('preview-image').src = action.image;
            document.getElementById('image-preview-modal').classList.add('show');
        }
    }
}

// 关闭图片预览模态框
function closeImagePreviewModal() {
    document.getElementById('image-preview-modal').classList.remove('show');
}

// 删除行动计划图片
function deleteActionImage(actionId, imageIndex) {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    const action = form ? form.actions.find(a => a.id === actionId) : null;
    
    if (!action) return;
    
    // 检查图片数据结构
    const hasOldImage = action.image;
    const hasNewImages = action.images && action.images.length > 0;
    
    if (!hasOldImage && !hasNewImages) return;
    
    if (confirm('确定要删除这张图片吗？')) {
        if (imageIndex !== undefined && hasNewImages) {
            // 删除指定索引的图片
            action.images.splice(imageIndex, 1);
        } else if (hasOldImage) {
            // 兼容旧数据结构
            delete action.image;
        } else if (hasNewImages) {
            // 删除所有图片
            action.images = [];
        }
        
        addLog('update', 'action', `删除行动计划图片: ${action.owner || '未指定负责人'} (表单: ${form.name})`);
        saveData();
        renderProjectList();
        renderActionsTable(filterAndSortActions(form.actions));
        showToast('图片删除成功', 'success');
    }
}

// 显示筛选模态框
function showFilterModal(field) {
    currentFilterField = field; // 保存当前筛选字段名
    document.getElementById('filter-modal-title').textContent = `筛选${getFieldLabel(field)}`;
    document.getElementById('filter-content').innerHTML = generateFilterContent(field);
    document.getElementById('filter-modal').classList.add('show');
}

// 生成筛选内容
function generateFilterContent(field) {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    if (!form) return '';
    
    // 获取该字段的所有唯一值
    const values = new Set();
    form.actions.forEach(action => {
        if (action[field]) {
            values.add(action[field]);
        }
    });
    
    // 获取该字段已筛选的值
    const selectedValues = filters[field] || [];
    
    // 将值转换为数组并排序
    const valuesArray = Array.from(values).sort();
    
    let content = `<div class="form-group">
        <label>选择${getFieldLabel(field)}</label>
        <input type="text" id="filter-search" class="filter-search-input" placeholder="输入关键字搜索..." oninput="filterOptions('${field}', this.value)">
        <div class="filter-options" id="filter-options-list">`;
    
    valuesArray.forEach(value => {
        const isChecked = selectedValues.includes(value) ? 'checked' : '';
        content += `<div class="filter-option" data-value="${escapeHtml(value)}">
            <input type="checkbox" id="filter-${field}-${value}" value="${value}" ${isChecked}>
            <label for="filter-${field}-${value}">${formatValue(value, field)}</label>
        </div>`;
    });
    
    content += `</div>
    </div>`;
    return content;
}

// 筛选选项搜索功能
function filterOptions(field, searchTerm) {
    const optionsList = document.getElementById('filter-options-list');
    if (!optionsList) return;
    
    const options = optionsList.querySelectorAll('.filter-option');
    const searchLower = searchTerm.toLowerCase();
    
    options.forEach(option => {
        const value = option.getAttribute('data-value');
        const label = option.querySelector('label').textContent.toLowerCase();
        
        if (value.toLowerCase().includes(searchLower) || label.includes(searchLower)) {
            option.style.display = 'flex';
        } else {
            option.style.display = 'none';
        }
    });
}

// 重置筛选
function resetFilters() {
    filters = {};
    closeFilterModal();
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    if (form) {
        renderActionsTable(filterAndSortActions(form.actions));
        updateStats(filterActions(form.actions));
    }
}

// 应用筛选
function applyFilters() {
    const filterCheckboxes = document.querySelectorAll('#filter-content input[type="checkbox"]:checked');
    const selectedValues = Array.from(filterCheckboxes).map(cb => cb.value);
    
    if (selectedValues.length > 0) {
        filters[currentFilterField] = selectedValues;
    } else {
        delete filters[currentFilterField];
    }
    
    closeFilterModal();
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    if (form) {
        renderActionsTable(filterAndSortActions(form.actions));
        updateStats(filterActions(form.actions));
    }
}

// 关闭筛选模态框
function closeFilterModal() {
    document.getElementById('filter-modal').classList.remove('show');
}

// 显示日志模态框
function showLogModal() {
    const logList = document.getElementById('log-list');
    logList.innerHTML = '';
    
    // 按时间倒序排序日志
    const sortedLogs = [...data.logs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    sortedLogs.forEach(log => {
        const logItem = document.createElement('li');
        logItem.className = 'log-item';
        logItem.innerHTML = `
            <div class="log-time">${formatDate(log.timestamp)}</div>
            <div class="log-content">
                <span class="log-action log-action-${log.action}">${getActionLabel(log.action)}</span>
                <span class="log-target">${getTargetLabel(log.target)}</span>
                <span class="log-description">${escapeHtml(log.description)}</span>
            </div>
            <div class="log-user-row">
                <span class="log-user">${log.user}</span>
            </div>
        `;
        logList.appendChild(logItem);
    });
    
    document.getElementById('log-modal').classList.add('show');
}

// 关闭日志模态框
function closeLogModal() {
    document.getElementById('log-modal').classList.remove('show');
}

// 导出到Excel
function exportToExcel() {
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    
    if (!form) {
        showToast('请先选择一个表单', 'error');
        return;
    }
    
    const actions = filterActions(form.actions);
    if (actions.length === 0) {
        showToast('没有数据可导出', 'error');
        return;
    }
    
    try {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('行动计划');
        
        // 设置列宽
        worksheet.columns = [
            { header: '序号', key: 'index', width: 8 },
            { header: '问题描述', key: 'problem', width: 40 },
            { header: '修改建议', key: 'suggestion', width: 40 },
            { header: '负责人', key: 'owner', width: 15 },
            { header: '计划完成日期', key: 'planCompletionDate', width: 15 },
            { header: '实际完成日期', key: 'actualCompletionDate', width: 15 },
            { header: '优先级', key: 'priority', width: 10 },
            { header: '状态', key: 'status', width: 10 },
            { header: '备注', key: 'remark', width: 30 }
        ];
        
        // 添加数据
        actions.forEach((action, index) => {
            worksheet.addRow({
                index: index + 1,
                problem: action.problem || '',
                suggestion: action.suggestion || '',
                owner: action.owner || '',
                planCompletionDate: action.planCompletionDate || '',
                actualCompletionDate: action.actualCompletionDate || '',
                priority: getPriorityLabel(action.priority),
                status: getStatusLabel(action.status),
                remark: action.remark || ''
            });
        });
        
        // 生成Excel文件
        workbook.xlsx.writeBuffer().then(buffer => {
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            saveAs(blob, `${form.name}_行动计划_${formatDate(new Date().toISOString())}.xlsx`);
            showToast('导出成功', 'success');
        });
    } catch (error) {
        console.error('导出失败:', error);
        showToast('导出失败，请重试', 'error');
    }
}

// 导出所有数据
function exportAllData() {
    try {
        const dataToExport = {
            projects: data.projects,
            logs: data.logs,
            users: data.users
        };
        
        const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' });
        saveAs(blob, `行动计划数据_${formatDate(new Date().toISOString())}.json`);
        showToast('导出成功', 'success');
    } catch (error) {
        console.error('导出失败:', error);
        showToast('导出失败，请重试', 'error');
    }
}

// 下载导入模板
function downloadTemplate() {
    try {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('导入模板');
        
        // 设置列宽 - 按照表格实际显示顺序：问题描述、修改建议、优先级、负责人、计划完成日期、实际完成日期、状态、备注
        worksheet.columns = [
            { header: '问题描述', key: 'problem', width: 40 },
            { header: '修改建议', key: 'suggestion', width: 40 },
            { header: '优先级', key: 'priority', width: 10 },
            { header: '负责人', key: 'owner', width: 15 },
            { header: '计划完成日期', key: 'planCompletionDate', width: 15 },
            { header: '实际完成日期', key: 'actualCompletionDate', width: 15 },
            { header: '状态', key: 'status', width: 10 },
            { header: '备注', key: 'remark', width: 30 }
        ];
        
        // 添加示例数据
        worksheet.addRow({
            problem: '示例问题描述',
            suggestion: '示例修改建议',
            priority: '中',
            owner: '张三',
            planCompletionDate: '2024-12-31',
            actualCompletionDate: '',
            status: '未开始',
            remark: '示例备注'
        });
        
        // 添加说明行 - 将说明放在对应字段下方
        worksheet.addRow({
            problem: '',
            suggestion: '',
            priority: '【说明】高、中、低',
            owner: '',
            planCompletionDate: '【说明】YYYY-MM-DD',
            actualCompletionDate: '',
            status: '【说明】未开始、进行中、已完成',
            remark: ''
        });
        
        // 生成Excel文件
        workbook.xlsx.writeBuffer().then(buffer => {
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            saveAs(blob, `行动计划导入模板.xlsx`);
            showToast('模板下载成功', 'success');
        });
    } catch (error) {
        console.error('下载模板失败:', error);
        showToast('下载模板失败，请重试', 'error');
    }
}

// 恢复数据
function restoreData(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const fileName = file.name.toLowerCase();
    
    if (fileName.endsWith('.json')) {
        // 导入JSON数据
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const importedData = JSON.parse(e.target.result);
                if (importedData.projects) {
                    data.projects = importedData.projects;
                    if (importedData.logs) {
                        data.logs = importedData.logs;
                    }
                    if (importedData.users) {
                        data.users = importedData.users;
                    }
                    saveData();
                    renderProjectList();
                    showToast('数据导入成功', 'success');
                } else {
                    showToast('无效的数据文件', 'error');
                }
            } catch (error) {
                console.error('导入失败:', error);
                showToast('导入失败，请检查文件格式', 'error');
            }
        };
        reader.readAsText(file);
    } else if (fileName.endsWith('.xlsx')) {
        // 导入Excel数据
        const project = data.projects.find(p => p.id === currentProjectId);
        const form = project ? project.forms.find(f => f.id === currentFormId) : null;
        
        if (!form) {
            showToast('请先选择一个表单', 'error');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const buffer = e.target.result;
                const workbook = new ExcelJS.Workbook();
                workbook.xlsx.load(buffer).then(() => {
                    const worksheet = workbook.worksheets[0];
                    const importedActions = [];
                    
                    worksheet.eachRow((row, rowNumber) => {
                        if (rowNumber > 1) { // 跳过表头
                            // 跳过说明行（包含【说明】字样）
                            const priorityCell = row.getCell('C').value || '';
                            const statusCell = row.getCell('G').value || '';
                            if (typeof priorityCell === 'string' && priorityCell.includes('【说明】')) {
                                return;
                            }
                            if (typeof statusCell === 'string' && statusCell.includes('【说明】')) {
                                return;
                            }
                            
                            // 按照模板列顺序读取：问题描述、修改建议、优先级、负责人、计划完成日期、实际完成日期、状态、备注
                            const action = {
                                id: generateId(),
                                problem: row.getCell('A').value || '',
                                suggestion: row.getCell('B').value || '',
                                priority: getPriorityValue(row.getCell('C').value || '中'),
                                owner: row.getCell('D').value || '',
                                planCompletionDate: row.getCell('E').value ? row.getCell('E').value.toString().split('T')[0] : '',
                                actualCompletionDate: row.getCell('F').value ? row.getCell('F').value.toString().split('T')[0] : '',
                                status: getStatusValue(row.getCell('G').value || '未开始'),
                                remark: row.getCell('H').value || '',
                                images: []
                            };
                            importedActions.push(action);
                        }
                    });
                    
                    // 导入数据
                    importedActions.forEach(action => {
                        // 检查是否重复
                        const isDuplicate = form.actions.some(a => 
                            a.problem === action.problem && 
                            a.suggestion === action.suggestion && 
                            a.owner === action.owner
                        );
                        
                        if (!isDuplicate) {
                            form.actions.push(action);
                        }
                    });
                    
                    saveData();
                    renderProjectList();
                    renderActionsTable(filterAndSortActions(form.actions));
                    updateStats(filterActions(form.actions));
                    showToast(`成功导入 ${importedActions.length} 条数据`, 'success');
                });
            } catch (error) {
                console.error('导入失败:', error);
                showToast('导入失败，请检查文件格式', 'error');
            }
        };
        reader.readAsArrayBuffer(file);
    } else {
        showToast('不支持的文件格式', 'error');
    }
    
    // 重置文件输入
    event.target.value = '';
}

// 显示提示框
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    
    setTimeout(() => {
        toast.className = 'toast';
    }, 3000);
}

// 切换排序
function toggleSort(field) {
    if (sortField === field) {
        sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        sortField = field;
        sortDirection = 'asc';
    }
    
    const project = data.projects.find(p => p.id === currentProjectId);
    const form = project ? project.forms.find(f => f.id === currentFormId) : null;
    if (form) {
        renderActionsTable(filterAndSortActions(form.actions));
    }
}

// 筛选和排序行动计划
function filterAndSortActions(actions) {
    // 先筛选
    let filtered = filterActions(actions);
    // 再排序
    return sortActions(filtered);
}

// 筛选行动计划
function filterActions(actions) {
    return actions.filter(action => {
        for (const [field, values] of Object.entries(filters)) {
            if (!values.includes(action[field])) {
                return false;
            }
        }
        return true;
    });
}

// 排序行动计划
function sortActions(actions) {
    if (!sortField) return actions;
    
    return actions.sort((a, b) => {
        let aVal = a[sortField];
        let bVal = b[sortField];
        
        // 处理日期
        if (sortField.includes('Date')) {
            aVal = new Date(aVal || 0);
            bVal = new Date(bVal || 0);
        }
        
        // 处理字符串
        if (typeof aVal === 'string' && typeof bVal === 'string') {
            aVal = aVal.toLowerCase();
            bVal = bVal.toLowerCase();
        }
        
        if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
        return 0;
    });
}

// 获取字段标签
function getFieldLabel(field) {
    const labels = {
        owner: '负责人',
        priority: '优先级',
        status: '状态',
        planCompletionDate: '计划完成日期',
        actualCompletionDate: '实际完成日期',
        problem: '问题描述',
        suggestion: '修改建议',
        remark: '备注'
    };
    return labels[field] || field;
}

// 获取操作标签
function getActionLabel(action) {
    const labels = {
        create: '创建',
        update: '更新',
        delete: '删除'
    };
    return labels[action] || action;
}

// 获取目标标签
function getTargetLabel(target) {
    const labels = {
        project: '项目',
        form: '表单',
        action: '行动计划'
    };
    return labels[target] || target;
}

// 获取优先级标签
function getPriorityLabel(priority) {
    const labels = {
        high: '高',
        medium: '中',
        low: '低'
    };
    return labels[priority] || priority;
}

// 获取状态标签
function getStatusLabel(status) {
    const labels = {
        pending: '未开始',
        in_progress: '进行中',
        completed: '已完成'
    };
    return labels[status] || status;
}

// 获取优先级值
function getPriorityValue(label) {
    const values = {
        '高': 'high',
        '中': 'medium',
        '低': 'low'
    };
    return values[label] || 'medium';
}

// 获取状态值
function getStatusValue(label) {
    const values = {
        '未开始': 'pending',
        '进行中': 'in_progress',
        '已完成': 'completed'
    };
    return values[label] || 'pending';
}

// 格式化日期
function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

// 格式化值
function formatValue(value, field) {
    if (field === 'priority') {
        return getPriorityLabel(value);
    } else if (field === 'status') {
        return getStatusLabel(value);
    } else if (field.includes('Date')) {
        return value;
    }
    return value;
}

// HTML转义
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 关闭所有模态框
function closeAllModals() {
    document.querySelectorAll('.modal.show').forEach(modal => {
        modal.classList.remove('show');
    });
}

// 点击模态框外部关闭
window.addEventListener('click', function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('show');
    }
});

// 键盘事件
window.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        closeAllModals();
    }
});

// 工具栏点击事件委托处理函数
function handleToolbarClick(e) {
    // 检查点击的是否是管理用户按钮
    const manageUsersBtn = e.target.closest('#manage-users-btn-top');
    if (manageUsersBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('管理用户按钮被点击（事件委托）');
        showUserManagementModal();
        return;
    }
    
    // 检查点击的是否是批量删除按钮
    const batchDeleteBtn = e.target.closest('#batch-delete-btn');
    if (batchDeleteBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('批量删除按钮被点击（事件委托）');
        batchDeleteActions();
        return;
    }
    
    // 检查点击的是否是新建表单按钮
    const addFormBtn = e.target.closest('#add-form-btn');
    if (addFormBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('新建表单按钮被点击（事件委托）');
        showAddFormModal(currentProjectId);
        return;
    }
    
    // 检查点击的是否是新建行动计划按钮
    const addActionBtn = e.target.closest('#add-action-btn');
    if (addActionBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('新建行动计划按钮被点击（事件委托）');
        showAddActionModal();
        return;
    }
    
    // 检查点击的是否是导出Excel按钮
    const exportExcelBtn = e.target.closest('#export-excel-btn-top');
    if (exportExcelBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('导出Excel按钮被点击（事件委托）');
        exportToExcel();
        return;
    }
    
    // 检查点击的是否是下载模板按钮
    const downloadTemplateBtn = e.target.closest('#download-template-btn-top');
    if (downloadTemplateBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('下载模板按钮被点击（事件委托）');
        downloadTemplate();
        return;
    }
    
    // 检查点击的是否是导入数据按钮
    const importDataBtn = e.target.closest('#import-data-btn-top');
    if (importDataBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('导入数据按钮被点击（事件委托）');
        document.getElementById('import-file-input-top').click();
        return;
    }
}

// ==================== 项目总结功能 ====================

// 显示项目总结页面
function showProjectSummary(projectId) {
    currentProjectId = projectId;
    currentFormId = null;
    saveCurrentSelection();
    
    // 隐藏其他视图
    document.getElementById('table-container').style.display = 'none';
    document.getElementById('empty-state').style.display = 'none';
    document.getElementById('stats-bar').style.display = 'none';
    document.getElementById('project-summary').style.display = 'block';
    
    // 更新面包屑
    const project = data.projects.find(p => p.id === projectId);
    document.getElementById('breadcrumb-project').textContent = project ? project.name : '选择项目';
    document.getElementById('breadcrumb-form').textContent = '项目总结';
    document.getElementById('breadcrumb-separator').style.display = 'inline';
    document.getElementById('breadcrumb-form').style.display = 'inline';
    
    // 更新工具栏
    document.getElementById('add-form-btn').style.display = 'flex';
    document.getElementById('add-action-btn').style.display = 'none';
    document.getElementById('batch-delete-btn').style.display = 'none';
    document.getElementById('export-excel-btn-top').style.display = 'none';
    document.getElementById('download-template-btn-top').style.display = 'none';
    document.getElementById('import-data-btn-top').style.display = 'none';
    
    // 渲染项目总结数据
    renderProjectSummary(projectId);
}

// 渲染项目总结数据
function renderProjectSummary(projectId) {
    const project = data.projects.find(p => p.id === projectId);
    if (!project) return;
    
    // 统计所有表单的数据
    let totalActions = 0;
    let completedCount = 0;
    let inProgressCount = 0;
    let pendingCount = 0;
    let highPriorityCount = 0;
    let mediumPriorityCount = 0;
    let lowPriorityCount = 0;
    
    const formsStats = [];
    
    project.forms.forEach(form => {
        const formStat = {
            formId: form.id,
            formName: form.name,
            total: form.actions.length,
            completed: 0,
            inProgress: 0,
            pending: 0
        };
        
        form.actions.forEach(action => {
            totalActions++;
            
            // 统计状态
            if (action.status === 'completed') {
                completedCount++;
                formStat.completed++;
            } else if (action.status === 'in_progress') {
                inProgressCount++;
                formStat.inProgress++;
            } else {
                pendingCount++;
                formStat.pending++;
            }
            
            // 统计优先级
            if (action.priority === 'high') {
                highPriorityCount++;
            } else if (action.priority === 'medium') {
                mediumPriorityCount++;
            } else {
                lowPriorityCount++;
            }
        });
        
        formsStats.push(formStat);
    });
    
    // 更新统计卡片
    document.getElementById('summary-total').textContent = totalActions;
    document.getElementById('summary-completed').textContent = completedCount;
    document.getElementById('summary-in-progress').textContent = inProgressCount;
    document.getElementById('summary-pending').textContent = pendingCount;
    
    // 计算百分比
    const completedPercent = totalActions > 0 ? Math.round((completedCount / totalActions) * 100) : 0;
    const inProgressPercent = totalActions > 0 ? Math.round((inProgressCount / totalActions) * 100) : 0;
    const pendingPercent = totalActions > 0 ? Math.round((pendingCount / totalActions) * 100) : 0;
    
    document.getElementById('summary-completed-percent').textContent = completedPercent + '%';
    document.getElementById('summary-in-progress-percent').textContent = inProgressPercent + '%';
    document.getElementById('summary-pending-percent').textContent = pendingPercent + '%';
    
    // 更新进度条
    document.getElementById('chart-completed-bar').style.width = completedPercent + '%';
    document.getElementById('chart-in-progress-bar').style.width = inProgressPercent + '%';
    document.getElementById('chart-pending-bar').style.width = pendingPercent + '%';
    
    // 更新图例
    document.getElementById('legend-completed').textContent = completedCount;
    document.getElementById('legend-in-progress').textContent = inProgressCount;
    document.getElementById('legend-pending').textContent = pendingCount;
    
    // 更新优先级统计
    document.getElementById('priority-high').textContent = highPriorityCount;
    document.getElementById('priority-medium').textContent = mediumPriorityCount;
    document.getElementById('priority-low').textContent = lowPriorityCount;
    
    // 渲染各表单统计
    renderFormsSummaryGrid(formsStats);
}

// 渲染各表单统计网格
function renderFormsSummaryGrid(formsStats) {
    const gridContainer = document.getElementById('forms-summary-grid');
    gridContainer.innerHTML = '';
    
    formsStats.forEach(stat => {
        const card = document.createElement('div');
        card.className = 'form-summary-card';
        card.innerHTML = `
            <div class="form-summary-header">
                <span class="form-summary-name">${escapeHtml(stat.formName)}</span>
                <span class="form-summary-total">${stat.total}</span>
            </div>
            <div class="form-summary-stats">
                <div class="form-stat completed">
                    <span class="form-stat-value">${stat.completed}</span>
                    <span class="form-stat-label">已完成</span>
                </div>
                <div class="form-stat in-progress">
                    <span class="form-stat-value">${stat.inProgress}</span>
                    <span class="form-stat-label">进行中</span>
                </div>
                <div class="form-stat pending">
                    <span class="form-stat-value">${stat.pending}</span>
                    <span class="form-stat-label">未开始</span>
                </div>
            </div>
        `;
        
        // 添加点击事件，跳转到该表单
        card.addEventListener('click', () => {
            selectForm(currentProjectId, stat.formId);
        });
        
        gridContainer.appendChild(card);
    });
}