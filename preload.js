// 预加载脚本
const { contextBridge, ipcRenderer } = require('electron');

console.log('preload.js 开始加载');

// 强制设置输入框焦点
function forceFocusInput(inputElement) {
  if (!inputElement) {
    console.log('输入元素不存在');
    return;
  }
  
  console.log('强制设置输入框焦点:', inputElement.id);
  
  // 对于登录相关的输入框，使用专门的IPC处理程序
  if (inputElement.id === 'admin-pwd-input' || inputElement.id === 'teacher-pwd-input') {
    console.log('使用专门的登录输入框焦点设置');
    try {
      ipcRenderer.send('focus-login-input', inputElement.id);
      console.log('发送登录输入框焦点请求');
    } catch (error) {
      console.error('发送登录输入框焦点请求失败:', error);
      //  fallback到本地焦点设置
      inputElement.focus();
    }
  } else {
    // 其他输入框使用本地焦点设置
    inputElement.focus();
  }
}

// 使用contextBridge暴露API给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 强制设置输入框焦点
  forceFocusInput: (inputElement) => {
    forceFocusInput(inputElement);
  },
  // 根据ID强制设置输入框焦点
  forceInputFocus: (inputId) => {
    console.log('强制设置输入框焦点，ID:', inputId);
    try {
      ipcRenderer.send('force-input-focus', inputId);
      console.log('发送强制输入框焦点请求');
    } catch (error) {
      console.error('发送强制输入框焦点请求失败:', error);
      // 备用方法：直接通过ID获取元素并设置焦点
      const inputElement = document.getElementById(inputId);
      if (inputElement) {
        inputElement.focus();
      }
    }
  },
  // 发送登录结果
  sendLoginResult: (result) => {
    ipcRenderer.send('login-result', result);
  },
  // 打开登录窗口
  openLoginWindow: () => {
    ipcRenderer.send('open-login-window');
  },
  // 监听登录成功事件
  onTeacherLoginSuccess: (callback) => {
    ipcRenderer.on('teacher-login-success', (event, result) => {
      callback(result);
    });
  },
  // 移除所有监听器
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },
  // 计时器窗口相关
  showTimerWindow: () => {
    ipcRenderer.send('show-timer-window');
  },
  hideTimerWindow: () => {
    ipcRenderer.send('hide-timer-window');
  },
  updateTimerDisplay: (time) => {
    ipcRenderer.send('update-timer-display', time);
  }

});

// 同时暴露forceFocusInput函数
contextBridge.exposeInMainWorld('forceFocusInput', forceFocusInput);

console.log('preload.js 加载完成');
