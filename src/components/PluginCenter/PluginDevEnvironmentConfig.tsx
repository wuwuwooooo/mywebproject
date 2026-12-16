import { useMemo, type ReactNode } from 'react';
import {
  Button,
  Collapse,
  Form,
  Input,
  Select,
  Table,
  Tooltip,
} from 'antd';
import {
  AppstoreOutlined,
  CloseOutlined,
  DeleteOutlined,
  DesktopOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type {
  PluginDevConfig,
  PluginK8sRuntimeConfig,
  PluginResourceSpec,
} from '../../data/mockPluginDevConfig';
import { PLUGIN_RUNTIME_CARDS } from '../../data/mockPluginDevConfig';
import type { PluginRuntime } from '../../data/mockPlugins';
import { SCHEDULING_CLUSTER_STATUS_LABELS } from '../../data/pipelineSchedulingClusters';
import { useSchedulingCluster } from '../../utils/schedulingClusterStore';

const ARCH_OPTIONS: { value: 'amd64' | 'arm64'; label: string }[] = [
  { value: 'amd64', label: 'amd64（默认调度架构）' },
  { value: 'arm64', label: 'arm64（默认调度架构）' },
];

const RUNTIME_ICONS: Record<PluginRuntime, ReactNode> = {
  k8s: <AppstoreOutlined />,
  host: <DesktopOutlined />,
  serverless: <ThunderboltOutlined />,
};

interface PluginDevEnvironmentConfigProps {
  config: PluginDevConfig;
  onChange: (patch: Partial<PluginDevConfig>) => void;
  readonly?: boolean;
}

function CollapseLabel({ text }: { text: string }) {
  return (
    <span className="plugin-dev-env__collapse-label">
      <span className="plugin-dev-env__collapse-bar" aria-hidden />
      {text}
    </span>
  );
}

function LabelWithTip({ label, tip }: { label: string; tip: string }) {
  return (
    <span>
      {label}{' '}
      <Tooltip title={tip}>
        <QuestionCircleOutlined className="plugin-dev-env__help-icon" />
      </Tooltip>
    </span>
  );
}

function RequiredLabel({ children }: { children: ReactNode }) {
  return (
    <span className="plugin-dev-env__required-label">
      <span className="plugin-dev-env__required-mark">*</span>
      {children}
    </span>
  );
}

export function PluginDevEnvironmentConfig({
  config,
  onChange,
  readonly,
}: PluginDevEnvironmentConfigProps) {
  const archSelection = config.k8sConfig.architectures;

  /**
   * 集群来自「资源管理 → 调度集群」。
   * 一个企业只接一个调度集群，所以这里只**只读展示**那个集群名，不给下拉——
   * 只有一个选项的下拉，看着能选其实没得选，还会让人以为插件可以指定别的集群。
   * 插件不存集群名：集群改名或更换后，展示自然跟着 store 走，不会留下过期快照。
   */
  const cluster = useSchedulingCluster();

  const updateK8s = (patch: Partial<PluginK8sRuntimeConfig>) => {
    if (readonly) return;
    onChange({ k8sConfig: { ...config.k8sConfig, ...patch } });
  };

  const removeArch = (arch: 'amd64' | 'arm64') => {
    const next = archSelection.filter((a) => a !== arch);
    if (next.length === 0) return;
    updateK8s({ architectures: next });
  };

  const addArch = (arch: 'amd64' | 'arm64') => {
    if (archSelection.includes(arch)) return;
    updateK8s({ architectures: [...archSelection, arch] });
  };

  const availableArchOptions = useMemo(
    () => ARCH_OPTIONS.filter((o) => !archSelection.includes(o.value)),
    [archSelection],
  );

  const resourceColumns: ColumnsType<PluginResourceSpec> = [
    { title: '规格名称', dataIndex: 'name', key: 'name' },
    { title: 'CPU (C)', dataIndex: 'cpu', key: 'cpu', width: 100 },
    { title: '内存 (Mi)', dataIndex: 'memory', key: 'memory', width: 110 },
    ...(readonly
      ? []
      : [
          {
            title: '操作',
            key: 'action',
            width: 80,
            render: (_: unknown, record: PluginResourceSpec) =>
              record.id !== 'spec_default' ? (
                <Button
                  type="link"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() =>
                    updateK8s({
                      resourceSpecs: config.k8sConfig.resourceSpecs.filter((s) => s.id !== record.id),
                    })
                  }
                />
              ) : null,
          } satisfies ColumnsType<PluginResourceSpec>[number],
        ]),
  ];

  const collapseItems = [
    {
      key: 'basic',
      label: <CollapseLabel text="基础配置" />,
      children: (
        <div className="plugin-dev-env__section-body">
          <div className="plugin-dev-env__field">
            <div className="plugin-dev-env__field-label">
              <RequiredLabel>运行环境</RequiredLabel>
            </div>
            <div className="plugin-dev-env__runtime-cards">
              {PLUGIN_RUNTIME_CARDS.map((card) => (
                <button
                  key={card.value}
                  type="button"
                  disabled={readonly}
                  className={`plugin-dev-env__runtime-card${
                    config.runtime === card.value ? ' plugin-dev-env__runtime-card--active' : ''
                  }${readonly ? ' plugin-dev-env__runtime-card--readonly' : ''}`}
                  onClick={() => {
                    if (readonly) return;
                    onChange({ runtime: card.value as PluginRuntime });
                  }}
                >
                  <span className="plugin-dev-env__runtime-card-icon">{RUNTIME_ICONS[card.value]}</span>
                  <div className="plugin-dev-env__runtime-card-title">{card.title}</div>
                  <div className="plugin-dev-env__runtime-card-desc">{card.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'detail',
      label: <CollapseLabel text="详细配置" />,
      children: (
        <Form layout="vertical" className="plugin-dev-env__form" disabled={readonly}>
          {config.runtime === 'k8s' && (
            <>
              {/* 只读展示，不写进 config：集群是平台级配置，插件版本不存集群名快照 */}
              <Form.Item
                label={
                  <LabelWithTip
                    label="调度集群"
                    tip="一个企业只接一个调度集群，执行该插件的任务都在这里显示的集群上运行；要换集群请到「资源管理 → 调度集群」修改，插件侧不单独指定"
                  />
                }
              >
                <div className="plugin-dev-env__readonly-value">
                  <span className="plugin-dev-env__readonly-name">{cluster.name}</span>
                  <span
                    className={`plugin-dev-env__readonly-status plugin-dev-env__readonly-status--${cluster.status}`}
                  >
                    {SCHEDULING_CLUSTER_STATUS_LABELS[cluster.status]}
                  </span>
                </div>
              </Form.Item>
              <Form.Item
                label={
                  <RequiredLabel>
                    <LabelWithTip label="调度架构" tip="选择 Pod 调度的 CPU 架构，至少保留一种" />
                  </RequiredLabel>
                }
                required
              >
                <div className="plugin-dev-env__arch-select">
                  {ARCH_OPTIONS.filter((o) => archSelection.includes(o.value)).map((opt) => (
                    <span key={opt.value} className="plugin-dev-env__arch-tag">
                      <span className="plugin-dev-env__arch-radio" aria-hidden />
                      <span className="plugin-dev-env__arch-tag-text">{opt.label}</span>
                      {!readonly && archSelection.length > 1 && (
                        <button
                          type="button"
                          className="plugin-dev-env__arch-tag-close"
                          aria-label={`移除 ${opt.label}`}
                          onClick={() => removeArch(opt.value)}
                        >
                          <CloseOutlined />
                        </button>
                      )}
                    </span>
                  ))}
                  {!readonly && availableArchOptions.length > 0 && (
                    <Select
                      className="plugin-dev-env__arch-add"
                      placeholder=""
                      variant="borderless"
                      suffixIcon={null}
                      popupMatchSelectWidth={false}
                      options={availableArchOptions}
                      value={null}
                      onChange={(v: 'amd64' | 'arm64') => addArch(v)}
                    />
                  )}
                </div>
              </Form.Item>
              <Form.Item label={<RequiredLabel>基础镜像</RequiredLabel>} required>
                <Input
                  value={config.k8sConfig.baseImage}
                  onChange={(e) => updateK8s({ baseImage: e.target.value })}
                />
              </Form.Item>
              <Form.Item label={<LabelWithTip label="运行目录" tip="容器内工作目录" />}>
                <Input
                  value={config.k8sConfig.workDir}
                  onChange={(e) => updateK8s({ workDir: e.target.value })}
                />
              </Form.Item>
              <Form.Item label={<LabelWithTip label="运行用户" tip="容器内执行用户" />}>
                <Input
                  value={config.k8sConfig.runUser}
                  onChange={(e) => updateK8s({ runUser: e.target.value })}
                />
              </Form.Item>
              <div className="plugin-dev-env__resource-block">
                <div className="plugin-dev-env__resource-head">
                  <span className="plugin-dev-env__resource-label">
                    <LabelWithTip label="资源规格" tip="定义插件运行时可用的 CPU 与内存规格" />
                  </span>
                  {!readonly && (
                    <Button
                      type="link"
                      size="small"
                      icon={<PlusOutlined />}
                      className="plugin-dev-env__resource-add"
                      onClick={() =>
                        updateK8s({
                          resourceSpecs: [
                            ...config.k8sConfig.resourceSpecs,
                            {
                              id: `spec_${Date.now()}`,
                              name: '',
                              cpu: 0.5,
                              memory: 1024,
                            },
                          ],
                        })
                      }
                    >
                      添加
                    </Button>
                  )}
                </div>
                <Table
                  className="plugin-dev-env__resource-table"
                  rowKey="id"
                  size="medium"
                  columns={resourceColumns}
                  dataSource={config.k8sConfig.resourceSpecs}
                  pagination={false}
                />
              </div>
            </>
          )}
          {config.runtime === 'host' && (
            <>
              <Form.Item label={<RequiredLabel>执行平台</RequiredLabel>} required>
                <Select
                  mode="multiple"
                  value={config.hostConfig.platforms}
                  options={[
                    { value: 'linux', label: 'Linux' },
                    { value: 'windows', label: 'Windows' },
                  ]}
                  onChange={(v) => onChange({ hostConfig: { ...config.hostConfig, platforms: v } })}
                />
              </Form.Item>
              <Form.Item label={<RequiredLabel>执行方式</RequiredLabel>} required>
                <Select
                  value={config.hostConfig.execMode}
                  options={[
                    { value: 'native', label: '原生命令行执行' },
                    { value: 'container', label: '容器执行' },
                  ]}
                  onChange={(v) =>
                    onChange({ hostConfig: { ...config.hostConfig, execMode: v } })
                  }
                />
              </Form.Item>
            </>
          )}
          {config.runtime === 'serverless' && (
            <p className="plugin-dev-env__runtime-hint">
              函数计算引擎无需配置集群与镜像，直接在 Pipe 计算引擎中运行。
            </p>
          )}
        </Form>
      ),
    },
  ];

  return (
    <div className="plugin-dev-env">
      <Collapse
        defaultActiveKey={['basic', 'detail']}
        items={collapseItems}
        className="plugin-dev-env__collapse"
        bordered={false}
        expandIconPosition="end"
      />
    </div>
  );
}
