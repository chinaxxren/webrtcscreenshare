/**
 * WebRTC 信令服务器
 * 用于 Android 屏幕共享应用
 * 
 * 安装依赖：
 * npm install ws
 * 
 * 运行：
 * node signaling-server.js
 */

const WebSocket = require('ws');

// 创建 WebSocket 服务器，监听 5000 端口
const wss = new WebSocket.Server({ port: 5000 });

// 存储已连接的客户端（用户名 -> WebSocket 连接）
const clients = new Map();

console.log('🚀 WebRTC 信令服务器启动中...');
console.log('📡 监听端口: 3000');
console.log('🌐 访问地址: ws://localhost:5000');
console.log('📱 模拟器地址: ws://10.0.2.2:5000');
console.log('');

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  console.log(`✅ 新客户端连接: ${clientIp}`);

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      console.log(`📨 收到消息 [${data.type}] 来自: ${data.username || '未知'}`);

      // 处理用户登录
      if (data.type === 'SignIn') {
        const username = data.username;
        
        // 检查用户名是否已存在
        if (clients.has(username)) {
          console.log(`⚠️  用户名 ${username} 已存在，断开旧连接`);
          const oldClient = clients.get(username);
          if (oldClient.readyState === WebSocket.OPEN) {
            oldClient.close(1000, '重复登录');
          }
        }
        
        clients.set(username, ws);
        console.log(`✅ 用户 ${username} 已登录 (总用户数: ${clients.size})`);
        return;
      }

      // 转发消息给目标用户
      if (data.target && clients.has(data.target)) {
        const targetClient = clients.get(data.target);
        if (targetClient.readyState === WebSocket.OPEN) {
          targetClient.send(JSON.stringify(data));
          console.log(`📤 消息已转发: ${data.username} → ${data.target} [${data.type}]`);
        } else {
          console.log(`❌ 目标用户 ${data.target} 连接已关闭`);
          clients.delete(data.target);
        }
      } else if (data.target) {
        console.log(`⚠️  目标用户 ${data.target} 不在线`);
      }
    } catch (e) {
      console.error('❌ 解析消息错误:', e.message);
      console.error('原始消息:', message.toString());
    }
  });

  ws.on('close', (code, reason) => {
    // 从客户端列表中移除
    for (const [username, client] of clients.entries()) {
      if (client === ws) {
        clients.delete(username);
        console.log(`👋 用户 ${username} 已断开连接 (剩余用户: ${clients.size})`);
        break;
      }
    }
  });

  ws.on('error', (error) => {
    console.error('❌ WebSocket 错误:', error.message);
  });
});

// 处理服务器关闭
process.on('SIGINT', () => {
  console.log('\n🛑 正在关闭服务器...');
  wss.close(() => {
    console.log('✅ 服务器已关闭');
    process.exit(0);
  });
});

// 定期显示在线用户数
setInterval(() => {
  if (clients.size > 0) {
    console.log(`📊 当前在线用户数: ${clients.size}`);
  }
}, 30000); // 每30秒

console.log('✅ 服务器已启动，等待客户端连接...\n');
