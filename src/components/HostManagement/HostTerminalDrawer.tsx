import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Select, Tooltip } from 'antd';
import { CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import type { Host } from '../../data/mockHosts';
import { HOST_RUNTIME_LABEL, isHostBusy, isHostOnline } from '../../data/mockHosts';
import { hostDetailOf } from '../../data/mockHostDetail';
import '../../styles/hostManagement.css';

interface HostTerminalDrawerProps {
  /** null = 关闭 */
  host: Host | null;
  onClose: () => void;
}

interface TerminalLine {
  id: number;
  /** 提示行（命令回显 / 说明）用 dim 灰，输出用主色 */
  kind: 'prompt' | 'output' | 'system';
  text: string;
}

/** 终端会话里的假命令：原型只回显预设的几条，不做真 shell */
const DEMO_COMMANDS: Record<string, string> = {
  'ls': 'bin  boot  data  etc  home  lib  opt  root  tmp  usr  var',
  'pwd': '/opt/gitee-pipe/agent',
  'whoami': 'root',
  'uname -a': 'Linux pipe-node 5.15.0-91-generic SMP x86_64 GNU/Linux',
  'uptime': ' 14:12:03 up 31 days,  4:07,  2 users,  load average: 0.42, 0.38, 0.35',
  'df -h': 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/vda1       100G   34G   61G  36% /\n/dev/vdb1       500G  210G  265G  44% /data',
  'free -m': '               total        used        free\nMem:            7975        3120        2416\nSwap:           2047           0        2047',
  'agent status': 'gitee-pipe-agent: running (pid 2041), version 3.2.6\n  last heartbeat: 12s ago\n  concurrency: 3 (running 1)',
};

const HELP_TEXT = [
  '可用命令（原型演示，只回显不执行）：',
  '  ls / pwd / whoami / uname -a / uptime / df -h / free -m / agent status',
  '  help  查看本说明',
  '  clear 清屏',
].join('\n');

/**
 * Web 终端（独立抽屉，非「主机配置」的一部分）。
 *
 * 为什么不塞进主机配置抽屉（这是对「管理能力放哪儿」的答案）：
 *   1. 终端是**沉浸式、全高、长时间停留**的场景，塞进 680 宽的信息抽屉会把只读信息挤没；
 *   2. 终端要求**全神贯注**，旁边还摆着「重启 / 关机」按钮是危险的 —— 目标太大、离得太近；
 *   3. 终端会话有自己的生命周期（保持连接、可重开），与「看一眼配置就关」不是同一种动线。
 * 因此：它是**独立容器**，从主机行（或配置抽屉顶部）拉起，宽度直接在 hostManagement.css 里放大。
 *
 * 原型边界：不接真 shell，命令只回显预设输出。要能真跑，后端需要 websocket + ssh 网关，
 * 与本仓库的数据层无关，所以这里刻意不做假执行逻辑 —— 假执行比不做更容易误导。
 */
export function HostTerminalDrawer({ host, onClose }: HostTerminalDrawerProps) {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [input, setInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [identity, setIdentity] = useState('root');
  const lineIdRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const detail = host ? hostDetailOf(host) : null;

  const push = (kind: TerminalLine['kind'], text: string) => {
    lineIdRef.current += 1;
    const id = lineIdRef.current;
    setLines((prev) => [...prev, { id, kind, text }]);
  };

  /* 打开时模拟一次连接：终端必须给「连上了没」的明确反馈，不能一进来就是个黑框 */
  useEffect(() => {
    if (!host) return;
    setLines([]);
    setConnected(false);
    setInput('');
    const timer = window.setTimeout(() => {
      setConnected(true);
      push('system', `已连接到 ${host.name}（${detail?.hostName ?? host.name}）`);
      push('system', `Gitee Pipe Agent ${detail?.agent.version || '—'} · 会话仅用于排查，所有命令会记入审计日志`);
      push('output', HELP_TEXT);
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host?.id]);

  /* 新行追加后自动滚到底：终端不自动滚到底，用户就得手动追 */
  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lines]);

  /**
   * Esc 关闭：全屏容器只靠右上角小叉太远，而且终端是全屏的，用户没有「点外面关掉」这条路径。
   * 挂到 window 上而不是容器上 —— 焦点在输入框里时容器本身收不到 keydown。
   */
  useEffect(() => {
    if (!host) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [host, onClose]);

  const runCommand = () => {
    const raw = input.trim();
    if (!raw) return;
    push('prompt', `${identity}@${detail?.hostName ?? 'host'}:~$ ${raw}`);
    setInput('');

    if (raw === 'clear') {
      setLines([]);
      return;
    }
    if (raw === 'help') {
      push('output', HELP_TEXT);
      return;
    }
    const hit = DEMO_COMMANDS[raw];
    if (hit) {
      push('output', hit);
      return;
    }
    push('output', `bash: ${raw}: command not found（原型只回显预设命令，输入 help 查看）`);
  };

  const handleReconnect = () => {
    setLines([]);
    setConnected(false);
    window.setTimeout(() => {
      setConnected(true);
      push('system', '会话已重新建立');
    }, 500);
  };

  return (
    <div
      className={`host-terminal${host ? ' host-terminal--open' : ''}`}
      aria-hidden={host == null}
    >
      {host ? (
        <div className="host-terminal__panel">
          <div className="host-terminal__head">
            <div className="host-terminal__head-left">
              <span className="host-terminal__dot" />
              <span className="host-terminal__title">{host.name}</span>
              <span className="host-terminal__sub">
                {connected ? '已连接' : '连接中…'} · {detail?.hostName}
              </span>
            </div>
            <div className="host-terminal__head-right">
              {/* 身份切换：终端里「用谁的身份执行」是最容易出事的一项（root 与普通用户权限不同），
                  做成显式下拉而不是默认 root 悄悄执行 */}
              <Select
                size="small"
                value={identity}
                onChange={setIdentity}
                options={[
                  { value: 'root', label: 'root' },
                  { value: 'pipe', label: 'pipe' },
                ]}
                className="host-terminal__identity"
              />
              <Tooltip title="重新建立会话">
                <Button type="text" size="small" icon={<ReloadOutlined />} onClick={handleReconnect} />
              </Tooltip>
              <Tooltip title="关闭终端">
                <Button type="text" size="small" icon={<CloseOutlined />} onClick={onClose} />
              </Tooltip>
            </div>
          </div>

          {!isHostOnline(host) ? (
            <Alert
              type="warning"
              showIcon
              message={`主机${HOST_RUNTIME_LABEL[host.state]}，无法建立终端会话`}
              description={`终端经由 agent 转发；agent 不在线时连接会失败。${
                isHostBusy(host) ? '上一个指令还在执行，等它结束再试。' : '先回到主机列表尝试「重连」。'
              }`}
              className="host-terminal__alert"
            />
          ) : null}

          <div
            className="host-terminal__screen"
            ref={scrollRef}
            onClick={() => inputRef.current?.focus()}
          >
            {lines.map((line) => (
              <div
                key={line.id}
                className={`host-terminal__line host-terminal__line--${line.kind}`}
              >
                {line.text}
              </div>
            ))}
            {connected && isHostOnline(host) ? (
              <div className="host-terminal__input-row">
                <span className="host-terminal__prompt">
                  {identity}@{detail?.hostName ?? 'host'}:~$
                </span>
                <input
                  ref={inputRef}
                  className="host-terminal__input"
                  value={input}
                  autoFocus
                  spellCheck={false}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') runCommand();
                  }}
                />
              </div>
            ) : null}
          </div>

          <div className="host-terminal__foot">
            <span>
              命令通过 agent 转发执行，全程记入操作审计；生产主机上的变更请走流水线发布
            </span>
            <Button size="small" onClick={onClose}>
              关闭
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
