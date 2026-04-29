const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('disable-gpu-compositing');

let mainWindow;
let floatingWindow;
let timerWindow;

function createWindow() {
  console.log('开始创建主窗口');
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      devTools: true
    },
    focusable: true,
    acceptFirstMouse: true,
    autoHideMenuBar: false,
    alwaysOnTop: false,
    show: false
  });

  console.log('主窗口创建成功，开始加载文件');
  mainWindow.loadFile('login_fixed.html');

  // 当窗口准备好时，确保获得焦点
  mainWindow.on('ready-to-show', () => {
    console.log('窗口准备就绪，开始显示');
    
    // 最大化窗口
    mainWindow.maximize();
    mainWindow.show();
    
    // 激活窗口
    mainWindow.focus();
    mainWindow.webContents.focus();
    
    // 发送焦点事件
    mainWindow.webContents.send('window-focused');
    mainWindow.webContents.send('window-shown');
    
    // 打开开发者工具
    //mainWindow.webContents.openDevTools();
  });

  // 当窗口获得焦点时，确保webContents获得焦点
  mainWindow.on('focus', () => {
    mainWindow.webContents.focus();
  });

  // 当窗口显示时，确保获得焦点
  mainWindow.on('show', () => {
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.focus();
        mainWindow.webContents.focus();
        mainWindow.webContents.send('window-shown');
      }
    }, 100);
  });

  // 当窗口关闭时，直接退出应用
  mainWindow.on('close', (e) => {
    if (floatingWindow) {
      floatingWindow.destroy();
      floatingWindow = null;
    }
    if (timerWindow) {
      timerWindow.destroy();
      timerWindow = null;
    }
    app.quit();
  });

  // 创建悬浮球
  createFloatingWindow();
  
  // 创建计时器窗口
  createTimerWindow();
}

function createTimerWindow() {
  // 计算初始位置
  const screen = require('electron').screen;
  const display = screen.getPrimaryDisplay();
  const screenWidth = display.workAreaSize.width;
  const screenHeight = display.workAreaSize.height;
  const windowWidth = 200;
  const windowHeight = 100;
  const padding = 50; // 边距
  
  const initialX = screenWidth - windowWidth - padding;
  const initialY = padding;

  timerWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: initialX,
    y: initialY,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      backgroundThrottling: false
    },
    backgroundColor: '#00000000',
    show: false,
    focusable: true
  });

  timerWindow.setHasShadow(false);
  timerWindow.setIgnoreMouseEvents(false);
  
  timerWindow.on('close', (e) => {
    e.preventDefault();
  });
  
  // 移除所有可能导致闪烁的事件监听器
  timerWindow.on('focus', () => {
    // 不做任何操作，避免闪烁
  });
  
  timerWindow.on('blur', () => {
    // 不做任何操作，避免闪烁
  });
  
  timerWindow.on('show', () => {
    // 不做任何操作，避免闪烁
  });
  
  timerWindow.on('hide', () => {
    // 不做任何操作，避免闪烁
  });

  timerWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          width: 100%;
          height: 100%;
          cursor: move;
          -webkit-user-select: none;
          -moz-user-select: none;
          -ms-user-select: none;
          user-select: none;
          -webkit-touch-callout: none;
          -webkit-tap-highlight-color: transparent;
        }
        .timer-container {
          background-color: rgba(255, 255, 255, 0.95);
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
          padding: 20px;
          min-width: 160px;
          text-align: center;
          position: relative;
        }
        .timer-time {
          font-size: 24px;
          font-weight: bold;
          color: #333;
          margin: 0;
        }
        .timer-close {
          position: absolute;
          top: 5px;
          right: 5px;
          background: none;
          border: none;
          font-size: 16px;
          cursor: pointer;
          color: #999;
          padding: 0;
          width: 20px;
          height: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: all 0.2s ease;
        }
        .timer-close:hover {
          background-color: #f0f0f0;
          color: #333;
        }
      </style>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    </head>
    <body>
      <div class="timer-container" id="timer-container">
        <button class="timer-close" id="timer-close">&times;</button>
        <p class="timer-time" id="timer-time">00:00:00</p>
      </div>
      <script>
        const { ipcRenderer } = require('electron');
        
        let isDragging = false;
        let startX, startY;
        let windowStartX, windowStartY;
        
        const container = document.getElementById('timer-container');
        const closeBtn = document.getElementById('timer-close');
        const timeDisplay = document.getElementById('timer-time');
        
        function getClientPos(e) {
          if (e.touches && e.touches.length > 0) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }
          return { x: e.clientX, y: e.clientY };
        }
        
        function handleDown(e) {
          if (e.target.id === 'timer-close') return;
          
          isDragging = true;
          const pos = getClientPos(e);
          startX = pos.x;
          startY = pos.y;
          
          // 获取当前窗口位置
          ipcRenderer.send('get-timer-window-position');
        }
        
        function handleMove(e) {
          if (!isDragging || windowStartX === undefined) return;
          
          const pos = getClientPos(e);
          const deltaX = pos.x - startX;
          const deltaY = pos.y - startY;
          
          // 计算新位置
          const newX = windowStartX + deltaX;
          const newY = windowStartY + deltaY;
          
          // 立即发送移动事件
          ipcRenderer.send('move-timer-window-absolute', newX, newY);
          
          e.preventDefault();
        }
        
        function handleUp(e) {
          // 重置状态
          isDragging = false;
          startX = 0;
          startY = 0;
          windowStartX = undefined;
          windowStartY = undefined;
        }
        
        // 接收窗口位置
        ipcRenderer.on('timer-window-position', (event, x, y) => {
          windowStartX = x;
          windowStartY = y;
        });
        
        // 接收时间更新
        ipcRenderer.on('update-timer', (event, time) => {
          if (timeDisplay) {
            timeDisplay.textContent = time;
          }
        });
        
        // 关闭按钮点击
        closeBtn.addEventListener('click', () => {
          ipcRenderer.send('hide-timer-window');
        });
        
        // 鼠标事件
        container.addEventListener('mousedown', handleDown);
        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleUp);
        
        // 触摸事件
        container.addEventListener('touchstart', handleDown, { passive: true });
        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleUp);
      </script>
    </body>
    </html>
  `)}`);

  // 处理计时器窗口相关的IPC事件
  ipcMain.on('show-timer-window', () => {
    if (timerWindow && !timerWindow.isDestroyed()) {
      timerWindow.show();
      console.log('计时器窗口已显示');
    } else {
      createTimerWindow();
      timerWindow.show();
    }
  });
  
  ipcMain.on('hide-timer-window', () => {
    if (timerWindow && !timerWindow.isDestroyed()) {
      timerWindow.hide();
      console.log('计时器窗口已隐藏');
    }
  });
  
  // 获取计时器窗口位置
  ipcMain.on('get-timer-window-position', (event) => {
    try {
      const [x, y] = timerWindow.getPosition();
      event.sender.send('timer-window-position', x, y);
    } catch (error) {
      console.error('获取计时器窗口位置错误:', error);
    }
  });
  
  // 移动计时器窗口（绝对位置）
  ipcMain.on('move-timer-window-absolute', (event, x, y) => {
    try {
      const [width, height] = timerWindow.getSize();
      
      // 限制在屏幕范围内
      const screen = require('electron').screen;
      const display = screen.getPrimaryDisplay();
      const maxX = display.workAreaSize.width - width;
      const maxY = display.workAreaSize.height - height;
      
      const clampedX = Math.max(0, Math.min(Math.round(x), maxX));
      const clampedY = Math.max(0, Math.min(Math.round(y), maxY));
      
      // 立即设置位置，不使用动画
      timerWindow.setPosition(clampedX, clampedY, true);
    } catch (error) {
      console.error('移动计时器窗口错误:', error);
    }
  });
  
  // 更新计时器显示
  ipcMain.on('update-timer-display', (event, time) => {
    if (timerWindow && !timerWindow.isDestroyed()) {
      timerWindow.webContents.send('update-timer', time);
    }
  });
}

function createFloatingWindow() {
  // 计算右下角位置
  const screen = require('electron').screen;
  const display = screen.getPrimaryDisplay();
  const screenWidth = display.workAreaSize.width;
  const screenHeight = display.workAreaSize.height;
  const windowWidth = 60;
  const windowHeight = 60;
  const padding = 20; // 边距
  
  const initialX = screenWidth - windowWidth - padding;
  const initialY = screenHeight - windowHeight - padding;

  floatingWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: initialX,
    y: initialY,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      backgroundThrottling: false
    },
    backgroundColor: '#00000000',
    show: true,
    focusable: false
  });

  floatingWindow.setHasShadow(false);
  floatingWindow.setIgnoreMouseEvents(false);
  
  floatingWindow.on('close', (e) => {
    e.preventDefault();
  });
  
  // 移除所有可能导致闪烁的事件监听器
  floatingWindow.on('focus', () => {
    // 不做任何操作，避免闪烁
  });
  
  floatingWindow.on('blur', () => {
    // 不做任何操作，避免闪烁
  });
  
  floatingWindow.on('show', () => {
    // 不做任何操作，避免闪烁
  });
  
  floatingWindow.on('hide', () => {
    // 不做任何操作，避免闪烁
  });

  floatingWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          margin: 0;
          padding: 0;
          display: flex;
          justify-content: center;
          align-items: center;
          width: 100%;
          height: 100%;
          cursor: pointer;
          -webkit-user-select: none;
          -moz-user-select: none;
          -ms-user-select: none;
          user-select: none;
          -webkit-touch-callout: none;
          -webkit-tap-highlight-color: transparent;
        }
        .floating-ball {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: linear-gradient(135deg, #3b82f6, #8b5cf6);
          display: flex;
          justify-content: center;
          align-items: center;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          -webkit-tap-highlight-color: transparent;
          will-change: transform;
        }
        .floating-ball:hover {
          transform: scale(1.1);
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4);
        }
        .floating-ball:active {
          transform: scale(0.95);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        }
        .floating-ball.active {
          transform: scale(0.95);
        }
        .floating-ball i {
          color: white;
          font-size: 24px;
          pointer-events: none;
        }
      </style>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    </head>
    <body>
      <div class="floating-ball" id="floating-ball">
        <i class="fas fa-star"></i>
      </div>
      <script>
        const { ipcRenderer } = require('electron');
        
        let isDragging = false;
        let startX, startY;
        let windowStartX, windowStartY;
        
        const ball = document.getElementById('floating-ball');
        
        function getClientPos(e) {
          if (e.touches && e.touches.length > 0) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }
          return { x: e.clientX, y: e.clientY };
        }
        
        function handleDown(e) {
          isDragging = true;
          const pos = getClientPos(e);
          startX = pos.x;
          startY = pos.y;
          
          // 获取当前窗口位置
          ipcRenderer.send('get-window-position');
          
          // 视觉反馈
          if (ball) {
            ball.style.transform = 'scale(0.95)';
          }
        }
        
        function handleMove(e) {
          if (!isDragging || windowStartX === undefined) return;
          
          const pos = getClientPos(e);
          const deltaX = pos.x - startX;
          const deltaY = pos.y - startY;
          
          // 计算新位置
          const newX = windowStartX + deltaX;
          const newY = windowStartY + deltaY;
          
          // 立即发送移动事件
          ipcRenderer.send('move-floating-window-absolute', newX, newY);
          
          e.preventDefault();
        }
        
        function handleUp(e) {
          // 移除视觉反馈
          if (ball) {
            ball.style.transform = 'scale(1)';
          }
          
          // 触发点击事件（如果没有拖动）
          const pos = getClientPos(e);
          const distance = Math.sqrt(Math.pow(pos.x - startX, 2) + Math.pow(pos.y - startY, 2));
          if (distance < 5) {
            ipcRenderer.send('toggle-main-window');
          }
          
          // 重置状态
          isDragging = false;
          startX = 0;
          startY = 0;
          windowStartX = undefined;
          windowStartY = undefined;
        }
        
        // 接收窗口位置
        ipcRenderer.on('window-position', (event, x, y) => {
          windowStartX = x;
          windowStartY = y;
        });
        
        // 鼠标事件
        ball.addEventListener('mousedown', handleDown);
        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleUp);
        
        // 触摸事件
        ball.addEventListener('touchstart', handleDown, { passive: true });
        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleUp);
      </script>
    </body>
    </html>
  `)}`);

  ipcMain.on('toggle-main-window', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  
  // 获取悬浮球窗口位置
  ipcMain.on('get-window-position', (event) => {
    try {
      const [x, y] = floatingWindow.getPosition();
      event.sender.send('window-position', x, y);
    } catch (error) {
      console.error('获取窗口位置错误:', error);
    }
  });
  
  // 移动悬浮球窗口（相对移动）
  ipcMain.on('move-floating-window', (event, deltaX, deltaY) => {
    try {
      const [currentX, currentY] = floatingWindow.getPosition();
      const [width, height] = floatingWindow.getSize();
      
      // 计算新位置
      const newX = currentX + Math.round(deltaX);
      const newY = currentY + Math.round(deltaY);
      
      // 限制在屏幕范围内
      const screen = require('electron').screen;
      const display = screen.getPrimaryDisplay();
      const maxX = display.workAreaSize.width - width;
      const maxY = display.workAreaSize.height - height;
      
      const clampedX = Math.max(0, Math.min(newX, maxX));
      const clampedY = Math.max(0, Math.min(newY, maxY));
      
      // 立即设置位置，不使用动画
      floatingWindow.setPosition(clampedX, clampedY, true);
    } catch (error) {
      console.error('移动悬浮球错误:', error);
    }
  });
  
  // 移动悬浮球窗口（绝对位置）
  ipcMain.on('move-floating-window-absolute', (event, x, y) => {
    try {
      const [width, height] = floatingWindow.getSize();
      
      // 限制在屏幕范围内
      const screen = require('electron').screen;
      const display = screen.getPrimaryDisplay();
      const maxX = display.workAreaSize.width - width;
      const maxY = display.workAreaSize.height - height;
      
      const clampedX = Math.max(0, Math.min(Math.round(x), maxX));
      const clampedY = Math.max(0, Math.min(Math.round(y), maxY));
      
      // 立即设置位置，不使用动画
      floatingWindow.setPosition(clampedX, clampedY, true);
    } catch (error) {
      console.error('移动悬浮球错误:', error);
    }
  });
  
  ipcMain.on('force-window-focus', () => {
    console.log('收到强制窗口焦点请求');
    if (mainWindow && !mainWindow.isDestroyed()) {
      console.log('强制设置窗口焦点');
      
      // 强制设置窗口焦点
      mainWindow.focus();
      mainWindow.webContents.focus();
    }
  });
  
  ipcMain.on('force-input-focus', (event, inputId) => {
    console.log('收到强制输入框焦点请求:', inputId);
    if (mainWindow && !mainWindow.isDestroyed()) {
      console.log('强制设置输入框焦点:', inputId);
      
      // 确保输入ID是有效的字符串
      if (typeof inputId === 'string' && inputId.trim() !== '') {
        // 先强制窗口获得焦点
        mainWindow.focus();
        mainWindow.webContents.focus();
        
        // 使用更直接的方法设置焦点
        mainWindow.webContents.executeJavaScript(`
          // 直接操作DOM，绕过可能的焦点问题
          const inputElement = document.getElementById('${inputId}');
          if (inputElement) {
            console.log('找到输入元素:', '${inputId}');
            
            // 确保输入框可见且可交互
            inputElement.style.display = 'block';
            inputElement.style.visibility = 'visible';
            inputElement.style.opacity = '1';
            inputElement.style.pointerEvents = 'auto';
            inputElement.style.zIndex = '99999';
            inputElement.style.position = 'relative';
            
            // 移除可能影响焦点的属性
            inputElement.removeAttribute('readonly');
            inputElement.removeAttribute('disabled');
            inputElement.setAttribute('autofocus', 'autofocus');
            inputElement.setAttribute('tabindex', '0');
            
            // 确保输入框在视口中
            inputElement.scrollIntoView({ behavior: 'auto', block: 'center' });
            
            // 强制浏览器重绘
            inputElement.style.transform = 'scale(1.001)';
            inputElement.offsetHeight; // 触发重排
            inputElement.style.transform = 'scale(1)';
            
            // 使用原生方法设置焦点
            inputElement.focus({ preventScroll: false });
            
            // 对于输入框，全选内容
            if (inputElement.tagName === 'INPUT') {
              inputElement.select();
            }
            
            // 模拟用户点击事件
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: inputElement.getBoundingClientRect().left + 10,
              clientY: inputElement.getBoundingClientRect().top + 10
            });
            inputElement.dispatchEvent(clickEvent);
            
            console.log('输入框焦点设置完成，活动元素:', document.activeElement ? document.activeElement.id : '无');
          } else {
            console.error('输入元素不存在:', '${inputId}');
          }
        `).then(result => {
          console.log('执行JavaScript完成:', result);
        }).catch(error => {
          console.error('执行JavaScript失败:', error);
        });
      } else {
        console.error('无效的输入元素ID:', inputId);
      }
    }
  });
  
  // 新增：专门处理登录表单焦点的IPC处理程序 - 使用更直接的方法
  ipcMain.on('focus-login-input', (event, inputId) => {
    console.log('收到登录输入框焦点请求:', inputId);
    if (mainWindow && !mainWindow.isDestroyed()) {
      console.log('处理登录输入框焦点:', inputId);
      
      // 1. 强制窗口获得焦点
      mainWindow.focus();
      mainWindow.webContents.focus();
      
      // 2. 使用executeJavaScript获取输入框位置并设置焦点
      mainWindow.webContents.executeJavaScript(`
        (function() {
          const inputElement = document.getElementById('${inputId}');
          if (inputElement) {
            // 获取输入框的位置和尺寸
            const rect = inputElement.getBoundingClientRect();
            inputElement.focus();
            console.log('焦点设置完成，输入框位置:', rect.left + rect.width/2, rect.top + rect.height/2);
            return {
              x: rect.left + rect.width/2,
              y: rect.top + rect.height/2
            };
          }
          return null;
        })();
      `).then((result) => {
        if (result) {
          console.log('模拟鼠标点击:', result.x, result.y);
          // 3. 模拟鼠标移动到输入框中心
          mainWindow.webContents.sendInputEvent({
            type: 'mouseMove',
            x: Math.round(result.x),
            y: Math.round(result.y)
          });
          
          // 4. 模拟鼠标按下
          mainWindow.webContents.sendInputEvent({
            type: 'mouseDown',
            x: Math.round(result.x),
            y: Math.round(result.y),
            button: 'left',
            clickCount: 1
          });
          
          // 5. 模拟鼠标释放
          mainWindow.webContents.sendInputEvent({
            type: 'mouseUp',
            x: Math.round(result.x),
            y: Math.round(result.y),
            button: 'left',
            clickCount: 1
          });
          
          console.log('鼠标点击模拟完成');
        }
      }).catch(err => {
        console.error('执行JavaScript失败:', err);
      });
    }
  });
  
  // 强制窗口激活和焦点
  ipcMain.on('force-window-activate', () => {
    console.log('收到强制窗口激活请求');
    if (mainWindow && !mainWindow.isDestroyed()) {
      console.log('强制激活窗口');
      
      // 激活窗口
      mainWindow.focus();
      mainWindow.setAlwaysOnTop(true);
      mainWindow.setAlwaysOnTop(false);
      mainWindow.webContents.focus();
      
      // 发送窗口激活事件
      mainWindow.webContents.send('window-activated');
      
      console.log('窗口激活完成');
    }
  });
  
  // 登录窗口功能已移除，使用直接跳转方式
  
  // 处理登录结果 - 已不再使用，因为登录成功后直接跳转到主页面
  ipcMain.on('login-result', (event, result) => {
    console.log('收到登录结果:', result);
    // 发送登录结果给主窗口
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('teacher-login-success', result);
    }
  });
  
  // 控制悬浮球的显示和隐藏
  ipcMain.on('toggle-floating-window', (event, visible) => {
    console.log('收到控制悬浮球请求:', visible);
    if (floatingWindow && !floatingWindow.isDestroyed()) {
      if (visible) {
        floatingWindow.show();
        console.log('悬浮球已显示');
      } else {
        floatingWindow.hide();
        console.log('悬浮球已隐藏');
      }
    }
  });

}

app.whenReady().then(() => {
  if (!mainWindow) {
    createWindow();
  }

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0 && !mainWindow) {
      createWindow();
    }
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});
