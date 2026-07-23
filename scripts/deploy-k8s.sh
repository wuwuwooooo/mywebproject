#!/usr/bin/env bash
# 用 K8s 部署静态站（从文件服务器拉 tar，nginx + NodePort 对外暴露）
#
# 必填：
#   DEPLOY_URL  tar 下载地址
#
# 示例：
#   DEPLOY_URL='https://osc.gitee.work/.../artifact_pipeDemo.tar' ./scripts/deploy-k8s.sh

set -euo pipefail

URL="${DEPLOY_URL:?请设置 DEPLOY_URL}"
NAMESPACE="${NAMESPACE:-pipe-demo}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/deploy/k8s/pipe-demo.yaml"
TMP="$(mktemp)"

if command -v python3 >/dev/null 2>&1; then
  PY=python3
else
  PY=python
fi
"$PY" -c "
import sys
src, dst, url = sys.argv[1], sys.argv[2], sys.argv[3]
open(dst, 'w').write(open(src).read().replace('\${DEPLOY_URL}', url))
" "$SRC" "$TMP" "$URL"

echo "==> 应用清单"
kubectl apply -f "$TMP"
rm -f "$TMP"

echo "==> 等待 Pod Ready"
kubectl -n "$NAMESPACE" rollout status deployment/pipe-demo --timeout=180s

NODE_PORT="$(kubectl -n "$NAMESPACE" get svc pipe-demo -o jsonpath='{.spec.ports[0].nodePort}')"

echo
echo "======== 远程访问地址（必须带端口）========"
EXT="$(kubectl get nodes -o jsonpath='{range .items[*]}{.status.addresses[?(@.type=="ExternalIP")].address}{"\n"}{end}' 2>/dev/null || true)"
INT="$(kubectl get nodes -o jsonpath='{range .items[*]}{.status.addresses[?(@.type=="InternalIP")].address}{"\n"}{end}' 2>/dev/null || true)"
printed=0
for ip in $EXT; do
  echo "http://${ip}:${NODE_PORT}/"
  printed=1
done
for ip in $INT; do
  echo "http://${ip}:${NODE_PORT}/"
  printed=1
done
[[ "$printed" -eq 0 ]] && echo "http://<节点IP>:${NODE_PORT}/"
echo
echo "本机排查:"
echo "  kubectl -n $NAMESPACE get pod,svc"
echo "  kubectl -n $NAMESPACE logs deploy/pipe-demo -c fetch-dist"
echo "=========================================="
