# WebRTC 屏幕共享应用使用说明

## 概述

这是一个基于 WebRTC 的 Android 屏幕共享应用，允许两个设备之间建立点对点连接进行屏幕共享。

## 系统架构

应用使用以下组件：
1. **WebSocket 信令服务器**：用于交换 SDP Offer/Answer 和 ICE candidates
2. **TURN 服务器**：用于 NAT 穿透（已配置：`turn:openrelay.metered.ca:443`）
3. **WebRTC**：用于实际的音视频传输

## 前置要求

### 1. 信令服务器

应用需要一个 WebSocket 信令服务器。当前配置：
- **模拟器**：`ws://10.0.2.2:5000`（Android 模拟器的本地主机地址）
- **真机**：`ws://192.168.31.90:5000`（已配置）

#### 信令服务器示例（Node.js）

创建一个简单的 WebSocket 服务器：

```javascript
// server.js
const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 5000 });

const clients = new Map();

wss.on('connection', (ws) => {
  console.log('新客户端连接');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      console.log('收到消息:', data);

      // 处理登录
      if (data.type === 'SignIn') {
        clients.set(data.username, ws);
        console.log(`用户 ${data.username} 已登录`);
        return;
      }

      // 转发消息给目标用户
      if (data.target && clients.has(data.target)) {
        const targetClient = clients.get(data.target);
        if (targetClient.readyState === WebSocket.OPEN) {
          targetClient.send(JSON.stringify(data));
          console.log(`消息已转发给 ${data.target}`);
        }
      }
    } catch (e) {
      console.error('解析消息错误:', e);
    }
  });

  ws.on('close', () => {
    // 从客户端列表中移除
    for (const [username, client] of clients.entries()) {
      if (client === ws) {
        clients.delete(username);
        console.log(`用户 ${username} 已断开连接`);
        break;
      }
    }
  });
});

console.log('WebSocket 服务器运行在 ws://localhost:5000');
```

安装和运行：
```bash
npm install ws
node server.js
```

### 2. 修改服务器地址（真机使用）

如果要在真机上使用，需要修改 `SocketClient.kt` 中的服务器地址：

**文件位置**：`app/src/main/java/com/codewithkael/webrtcscreenshare/socket/SocketClient.kt`

**第 31 行**，将：
```kotlin
webSocket= object : WebSocketClient(URI("ws://10.0.2.2:3000")){
```

改为你的服务器地址，例如：
```kotlin
webSocket= object : WebSocketClient(URI("ws://192.168.1.100:3000")){  // 替换为你的服务器 IP
```

## 使用步骤

### 步骤 1：启动信令服务器

在服务器上运行 WebSocket 服务器：
```bash
node server.js
```

### 步骤 2：启动应用

1. 安装并启动应用
2. 在登录界面输入一个**唯一的用户名**（例如：`user1`）
3. 点击"Enter"按钮

### 步骤 3：建立连接

#### 场景 A：发起屏幕共享（发送方）

1. 在"Target Username"输入框中输入**接收方的用户名**（例如：`user2`）
2. 点击"Request"按钮
3. 授予屏幕录制权限
4. 等待接收方接受连接

#### 场景 B：接收屏幕共享（接收方）

1. 当收到连接请求时，会显示通知
2. 点击"Accept"接受连接，或"Decline"拒绝
3. 接受后，将看到发送方的屏幕内容

### 步骤 4：断开连接

点击"Disconnect"按钮结束连接。

## 连接流程

```
1. 用户 A 登录 → WebSocket 发送 SignIn 消息
2. 用户 B 登录 → WebSocket 发送 SignIn 消息
3. 用户 A 输入用户 B 的用户名并点击 Request
   → 发送 StartStreaming 消息给用户 B
4. 用户 B 收到请求通知，点击 Accept
   → 用户 A 创建 Offer → 通过 WebSocket 发送给用户 B
5. 用户 B 收到 Offer → 创建 Answer → 通过 WebSocket 发送给用户 A
6. 双方交换 ICE candidates
7. WebRTC 连接建立 → 开始屏幕共享
```

## 网络配置

### 模拟器
- 使用 `10.0.2.2` 访问宿主机
- 确保宿主机防火墙允许端口 5000

### 真机
- 确保手机和服务器在同一网络，或服务器有公网 IP
- 修改 `SocketClient.kt` 中的服务器地址
- 确保服务器防火墙开放端口 5000

### 防火墙设置

如果使用本地服务器：
```bash
# Linux/Mac
# 允许端口 5000
sudo ufw allow 5000

# 或使用 iptables
sudo iptables -A INPUT -p tcp --dport 5000 -j ACCEPT
```

## 故障排除

### 1. 无法连接到服务器
- 检查服务器是否运行
- 检查 IP 地址是否正确
- 检查防火墙设置
- 检查网络连接

### 2. 连接建立但看不到画面
- 检查是否授予了屏幕录制权限
- 检查 TURN 服务器是否可访问
- 查看 Logcat 日志

### 3. 查看日志
```bash
adb logcat | grep -E "(TAG|WebRTC|Socket)"
```

## 技术细节

- **信令协议**：WebSocket (JSON)
- **媒体协议**：WebRTC
- **TURN 服务器**：`turn:openrelay.metered.ca:443` (免费公共服务器)
- **视频编码**：H.264
- **屏幕捕获**：Android MediaProjection API

## 注意事项

1. **用户名唯一性**：确保每个用户使用不同的用户名
2. **网络要求**：需要稳定的网络连接
3. **权限**：需要授予屏幕录制权限
4. **服务器**：信令服务器必须保持运行
5. **TURN 服务器**：使用公共 TURN 服务器，生产环境建议使用自己的服务器

## 开发建议

如果要部署到生产环境：

1. **使用 HTTPS/WSS**：修改为 `wss://` 安全连接
2. **认证机制**：添加用户认证
3. **TURN 服务器**：配置自己的 TURN 服务器
4. **错误处理**：增强错误处理和重连机制
5. **日志记录**：添加服务器端日志记录
