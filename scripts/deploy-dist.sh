#!/usr/bin/env bash
# 在目标主机工作目录执行：新建子目录，下载 tar，解压并用非常用端口启动静态服务。
#
# 必填：
#   DEPLOY_URL  tar 包下载地址
#
# 可选：
#   DEPLOY_PORT  默认 18765（避开 8080）
#   DEPLOY_NAME  工作目录下的子目录名，默认 pipe-site
#
# 示例：
#   DEPLOY_URL=https://files.example.com/artifact_pipeDemo.tar ./deploy-dist.sh

set -euo pipefail

URL="${DEPLOY_URL:?请设置 DEPLOY_URL}"
PORT="${DEPLOY_PORT:-18765}"
NAME="${DEPLOY_NAME:-pipe-site}"
ROOT="$(pwd)/$NAME"
TAR="$ROOT/dist-upload.tar"
WWW="$ROOT/www"
PID_FILE="$ROOT/http.pid"
LOG_FILE="$ROOT/http.log"
SERVER_PY="$ROOT/serve.py"

mkdir -p "$ROOT"
echo "部署目录: $ROOT"

kill_port() {
  local p="$1"
  if command -v fuser >/dev/null 2>&1; then
    fuser -k "${p}/tcp" 2>/dev/null || true
  elif command -v lsof >/dev/null 2>&1; then
    local pids
    pids="$(lsof -t -iTCP:"$p" -sTCP:LISTEN 2>/dev/null || true)"
    [[ -n "${pids:-}" ]] && kill $pids 2>/dev/null || true
  fi
  if command -v ss >/dev/null 2>&1; then
    local pids
    pids="$(ss -lptn "sport = :$p" 2>/dev/null | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | sort -u)"
    [[ -n "${pids:-}" ]] && kill $pids 2>/dev/null || true
  fi
}

port_free() {
  ! (echo >/dev/tcp/127.0.0.1/"$1") >/dev/null 2>&1
}

pick_port() {
  local p
  for p in "$PORT" 18765 19647 20391 21847 23456 27183; do
    kill_port "$p"
    sleep 0.2
    if port_free "$p"; then
      echo "$p"
      return 0
    fi
  done
  echo "无可用端口" >&2
  return 1
}
PORT="$(pick_port)"

echo "1/3 下载 $URL"
curl -fL --retry 3 -o "$TAR" "$URL"

echo "2/3 解压 -> $WWW"
mkdir -p "$WWW"
find "$WWW" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
tar -xzf "$TAR" -C "$WWW" 2>/dev/null || tar -xf "$TAR" -C "$WWW"
rm -f "$TAR"

INDEX_FILE="$(find "$WWW" -type f -name index.html | head -n1 || true)"
[[ -n "$INDEX_FILE" ]] || {
  echo "解压后未找到 index.html，当前内容：" >&2
  find "$WWW" -maxdepth 3 -print >&2
  exit 1
}
DOCROOT="$(cd "$(dirname "$INDEX_FILE")" && pwd)"
echo "站点根目录: $DOCROOT"

if [[ -f "$PID_FILE" ]]; then
  kill "$(cat "$PID_FILE")" 2>/dev/null || true
  rm -f "$PID_FILE"
fi
kill_port "$PORT"

# 写独立启动脚本，避免 python -c 在 2.7 下不稳定
cat >"$SERVER_PY" <<PY
# -*- coding: utf-8 -*-
import os, sys
os.chdir(sys.argv[1])
port = int(sys.argv[2])
try:
    from http.server import SimpleHTTPRequestHandler
    from socketserver import TCPServer
except ImportError:
    from SimpleHTTPServer import SimpleHTTPRequestHandler
    from BaseHTTPServer import HTTPServer as TCPServer

class ReuseTCPServer(TCPServer):
    allow_reuse_address = True

httpd = ReuseTCPServer(("0.0.0.0", port), SimpleHTTPRequestHandler)
print("serving %s on 0.0.0.0:%s" % (os.getcwd(), port))
sys.stdout.flush()
httpd.serve_forever()
PY

echo "3/3 启动服务端口 $PORT（监听 0.0.0.0）"
PY_BIN="python"
command -v python3 >/dev/null 2>&1 && PY_BIN="python3"
nohup "$PY_BIN" "$SERVER_PY" "$DOCROOT" "$PORT" >"$LOG_FILE" 2>&1 &
echo $! >"$PID_FILE"
sleep 1

if ! kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "启动失败，日志：" >&2
  cat "$LOG_FILE" >&2
  exit 1
fi

# 本机探活：必须能返回 HTTP，否则远程也会空响应
CODE="$(curl -s -o /dev/null -w '%{http_code}' --connect-timeout 2 "http://127.0.0.1:${PORT}/" || true)"
if [[ "$CODE" != "200" && "$CODE" != "301" && "$CODE" != "302" ]]; then
  echo "本机探活失败 http_code=${CODE:-none}，端口上可能不是 HTTP 服务" >&2
  echo "--- 监听进程 ---" >&2
  (ss -lntp 2>/dev/null || netstat -lntp 2>/dev/null || true) | grep "$PORT" >&2 || true
  echo "--- 服务日志 ---" >&2
  cat "$LOG_FILE" >&2 || true
  exit 1
fi
echo "本机探活成功: HTTP $CODE"

# 放行防火墙
if command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
  firewall-cmd --quiet --permanent --add-port="${PORT}/tcp" 2>/dev/null || true
  firewall-cmd --quiet --reload 2>/dev/null || true
  firewall-cmd --quiet --add-port="${PORT}/tcp" 2>/dev/null || true
  echo "已尝试放行 firewalld 端口 $PORT"
elif command -v iptables >/dev/null 2>&1; then
  iptables -C INPUT -p tcp --dport "$PORT" -j ACCEPT 2>/dev/null || \
    iptables -I INPUT -p tcp --dport "$PORT" -j ACCEPT 2>/dev/null || true
  echo "已尝试放行 iptables 端口 $PORT"
fi

echo
echo "======== 远程访问地址 ========"
echo "http://192.168.80.97:${PORT}/"
while read -r iface ip; do
  [[ -z "$ip" || "$ip" == 127.* || "$ip" == 10.255.* || "$ip" == 172.17.* ]] && continue
  case "$iface" in docker*|br-*|veth*) continue ;; esac
  echo "http://${ip}:${PORT}/"
done < <(ip -4 -o addr show 2>/dev/null | awk '{gsub(/\/.*/,"",$4); print $2,$4}')
echo
echo "主机自检: curl -I http://127.0.0.1:${PORT}/"
echo "看日志:   tail -f $LOG_FILE"
echo "=============================="
