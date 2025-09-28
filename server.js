const WebSocket = require("ws");
const dgram = require("dgram");

const WS_PORT = 8080;
const UDP_PORT = 12345;

// Tạo UDP server
const udpServer = dgram.createSocket("udp4");
let clientsUdp = new Map();

udpServer.on("message", (msg, rinfo) => {
  const text = msg.toString().trim();
  const clientKey = rinfo.address + ":" + rinfo.port;

  if (text.startsWith("JOIN:")) {
    const name = text.substring(5);
    clientsUdp.set(clientKey, { name, address: rinfo.address, port: rinfo.port });
    console.log(`[UDP] ${name} tham gia`);
    broadcastUdp(`[Hệ thống] ${name} đã tham gia`);
  } else if (text === "QUIT") {
    const ci = clientsUdp.get(clientKey);
    clientsUdp.delete(clientKey);
    console.log(`[UDP] ${ci?.name} thoát`);
    broadcastUdp(`[Hệ thống] ${ci?.name} đã thoát`);
  } else if (text.startsWith("MSG:")) {
    const ci = clientsUdp.get(clientKey);
    const out = `[${ci?.name || clientKey}] ${text.substring(4)}`;
    console.log(`[UDP] ${out}`);
    broadcastUdp(out);
  }
});

udpServer.bind(UDP_PORT, () => {
  console.log(`UDP server chạy trên cổng ${UDP_PORT}`);
});

function broadcastUdp(message) {
  const buf = Buffer.from(message);
  for (let ci of clientsUdp.values()) {
    udpServer.send(buf, ci.port, ci.address);
  }
}

// Tạo WebSocket server
const wss = new WebSocket.Server({ port: WS_PORT }, () => {
  console.log(`WebSocket server chạy trên cổng ${WS_PORT}`);
});

wss.on("connection", (ws) => {
  console.log("[WS] Client kết nối");

  ws.on("message", (message) => {
    console.log("[WS] nhận:", message.toString());
    // Web client gửi tin nhắn thì đưa vào UDP logic luôn
    udpServer.send(message, UDP_PORT, "localhost");
  });

  ws.on("close", () => {
    console.log("[WS] Client ngắt");
  });
});

// Khi UDP có dữ liệu, phát lại cho tất cả WebSocket clients
udpServer.on("message", (msg) => {
  for (let client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg.toString());
    }
  }
});
