#!/usr/bin/env bash
# 起本地服务：serve.sh <集目录> <端口>   （每集一个端口，别和正在渲染的集撞）
set -e; D=$(cd "$1" && pwd); P=${2:-8813}
if curl -s -o /dev/null "http://127.0.0.1:$P/index.html"; then
  # 端口已被占：确认是不是本集
  if [ "$(curl -s http://127.0.0.1:$P/ep_config.js | md5sum)" != "$(md5sum < "$D/web/ep_config.js")" ]; then echo "!! 端口 $P 被别的目录占用，换一个端口"; exit 1; fi
  echo "已在服务: http://127.0.0.1:$P/index.html"; exit 0; fi
cd "$D/web" && nohup python3 -m http.server "$P" --bind 127.0.0.1 > "$D/.server.log" 2>&1 &
for i in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$P/index.html" && { echo "http://127.0.0.1:$P/index.html"; exit 0; }; sleep .2; done
echo "!! 服务没起来，看 $D/.server.log"; exit 1
