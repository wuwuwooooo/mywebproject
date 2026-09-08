import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Drawer, Form, Input, Select, Tooltip, message } from 'antd';
import { ArrowLeftOutlined, LockOutlined, PlusOutlined, QuestionCircleOutlined, RobotOutlined } from '@ant-design/icons';
import {
  DEFAULT_YAML_PIPELINE_TEMPLATE,
  type PipelineConfigMode,
  type PipelineItem,
} from '../../data/mockPipelines';
import { DEFAULT_PIPELINE_GLOBAL_VARIABLES } from '../../data/mockPipelineGlobalVariables';
import type { AiPipelineBlueprint } from '../../utils/aiPipelineGenerator';
import {
  parsePipelineName,
  parseSourceInfoFromYaml,
  parseStagesFromYaml,
} from '../../utils/pipelineYamlUtils';
import { validatePipelineYaml } from '../../utils/pipelineYamlValidator';
import {
  createPipelineAssistantSession,
  createPipelineAssistantSessionForCreate,
  createPipelineMessageId,
  type PipelineAiAssistantSession,
} from '../../data/pipelineAiAssistantSession';
import type { PipelineAssistantMessage } from '../../data/pipelineAiAssistantSession';
import type { PipeAiPipelineFixRequest } from '../../data/pipeAiNavigation';
import { applyAiPipelineModificationAsync } from '../../utils/aiPipelineModifier';
import { PipelineYamlEditor } from './PipelineYamlEditor';
import { PipelinePluginPanel } from './PipelinePluginPanel';
import { PipelineGraphPreviewModal } from './PipelineGraphPreviewModal';
import { PipelineGlobalVariables } from './PipelineGlobalVariables';
import { PipelineVisualPlaceholder } from './PipelineVisualPlaceholder';
import { PipelineAiAssistantPage } from './PipelineAiAssistantPage';
import { PipelineSourcePanel } from './PipelineSourcePanel';
import { SecurityTag } from '../Shared/SecurityTag';
import {
  SECURITY_LEVELS,
  isStrictlyHigherThan,
} from '../../utils/securityClassification';
import { PIPELINE_GROUPS } from '../../data/mockPipelineGroups';

type ConfigTab = 'basic' | 'variables' | 'orchestration' | 'settings';
type ConfigView = 'config' | 'assistant';

const CONFIG_TABS: { key: ConfigTab; label: string }[] = [
  { key: 'basic', label: '基本信息' },
  { key: 'variables', label: '全局参数' },
  { key: 'orchestration', label: '流程编排' },
  { key: 'settings', label: '通用设置' },
];

interface PipelineConfigPageProps {
  pipeline?: PipelineItem;
  configMode: PipelineConfigMode;
  isNew: boolean;
  aiCreateMode?: boolean;
  autoOpenAssistant?: boolean;
  /** 来自「帮我修复」的修复上下文：进入即按步骤发起一轮修复 */
  fixRequest?: PipeAiPipelineFixRequest;
  /** 修复轮执行完后清理父级请求，避免重复触发 */
  onFixRequestConsumed?: () => void;
  onBack: () => void;
  onSave: (updates: Partial<PipelineItem>, options?: { silent?: boolean }) => void;
}

export function PipelineConfigPage({
  pipeline,
  configMode: initialMode,
  aiCreateMode,
  autoOpenAssistant,
  fixRequest,
  onFixRequestConsumed,
  onBack,
  onSave,
}: PipelineConfigPageProps) {
  const [orchestrationMode] = useState<PipelineConfigMode>(initialMode);
  const [activeTab, setActiveTab] = useState<ConfigTab>(
    aiCreateMode ? 'orchestration' : 'orchestration',
  );
  const [view, setView] = useState<ConfigView>(autoOpenAssistant ? 'assistant' : 'config');
  const [yamlText, setYamlText] = useState(pipeline?.yamlContent ?? DEFAULT_YAML_PIPELINE_TEMPLATE);
  const [pluginPanelOpen, setPluginPanelOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sourceDrawerOpen, setSourceDrawerOpen] = useState(false);
  const [createFlowDone, setCreateFlowDone] = useState(false);
  const [assistantSession, setAssistantSession] = useState<PipelineAiAssistantSession>(() =>
    aiCreateMode ? createPipelineAssistantSessionForCreate() : createPipelineAssistantSession(
      pipeline?.yamlContent ?? DEFAULT_YAML_PIPELINE_TEMPLATE,
    ),
  );
  const [basicForm] = Form.useForm();
  const [globalVariables, setGlobalVariables] = useState(
    () => pipeline?.globalVariables ?? DEFAULT_PIPELINE_GLOBAL_VARIABLES,
  );

  const isYamlMode = orchestrationMode === 'yaml';

  useEffect(() => {
    if (pipeline) {
      // 0904迭代：密级默认值继承分组密级
      const groupClass = PIPELINE_GROUPS.find((g) => g.id === pipeline.groupId)?.securityClassification ?? 'jimi';
      basicForm.setFieldsValue({
        name: pipeline.name,
        groupName: pipeline.groupName,
        tags: pipeline.tags,
        securityClassification: pipeline.securityClassification ?? groupClass,
      });
      if (pipeline.yamlContent) setYamlText(pipeline.yamlContent);
      if (pipeline.globalVariables) setGlobalVariables(pipeline.globalVariables);
    }
  }, [pipeline, basicForm]);

  // 来自「帮我修复」：进入编辑态 AI 助手后，按修改步骤自动发起一轮修复（仅改编辑器缓冲区，未保存）
  const fixRanRef = useRef(false);
  useEffect(() => {
    if (!fixRequest || fixRanRef.current) return;
    fixRanRef.current = true;

    (async () => {
      const yamlBefore = yamlText;
      const configChanges = fixRequest.fixPlan.changes.filter((c) => c.category !== 'credential');
      const credentialChanges = fixRequest.fixPlan.changes.filter((c) => c.category === 'credential');
      const prompt =
        configChanges.length > 0
          ? configChanges.map((c) => `${c.field}：${c.before} → ${c.after}`).join('；')
          : '按失败分析调整流水线配置';

      const pipelineName = fixRequest.pipeline.name;
      const runNumber = fixRequest.runResult.runNumber;
      const scenarioLabel = fixRequest.analysis.scenarioLabel;

      const steps: string[] = [];
      const result = await applyAiPipelineModificationAsync(
        prompt,
        yamlBefore,
        (_idx, stepMsg) => {
          if (!steps.includes(stepMsg)) steps.push(stepMsg);
        },
      );

      const newMessages: PipelineAssistantMessage[] = [
        ...assistantSession.messages,
        {
          id: createPipelineMessageId(),
          role: 'assistant',
          kind: 'success',
          content: `基于「${pipelineName}」#${runNumber}（${scenarioLabel}）运行日志，失败原因已定位：\n${fixRequest.analysis.rootCause}\n\n我可以对构建任务做如下修改（仅写入编辑器缓冲区，尚未保存）：`,
        },
        {
          id: createPipelineMessageId(),
          role: 'assistant',
          kind: 'success',
          content: result.summary,
          changes: result.changes,
          previewYaml: result.yamlContent,
          baseYaml: yamlBefore,
          steps: steps.length > 0 ? steps : undefined,
        },
      ];

      if (credentialChanges.length > 0) {
        newMessages.push({
          id: createPipelineMessageId(),
          role: 'assistant',
          kind: 'success',
          content: `以下凭证类变更需你人工去凭证页处理，无法自动修改：\n${credentialChanges
            .map((c) => `- ${c.field}：${c.before} → ${c.after}`)
            .join('\n')}`,
        });
      }

      setAssistantSession((prev) => ({ ...prev, messages: newMessages }));
      setYamlText(result.yamlContent);
      onFixRequestConsumed?.();
    })();
  }, [fixRequest, yamlText, assistantSession.messages, setAssistantSession, setYamlText, onFixRequestConsumed]);

  const displayName = useMemo(() => {
    if (isYamlMode) {
      return parsePipelineName(yamlText) ?? pipeline?.name ?? '流水线名称';
    }
    return pipeline?.name ?? '流水线名称';
  }, [isYamlMode, yamlText, pipeline]);

  const validationErrors = useMemo(() => validatePipelineYaml(yamlText), [yamlText]);
  const hasAssistantHistory = assistantSession.messages.length > 1;

  const handleSave = useCallback((options?: { silent?: boolean }) => {
    if (isYamlMode && validationErrors.length > 0) {
      message.error('保存失败！请调整流水线配置');
      return;
    }
    const basicValues = basicForm.getFieldsValue();
    onSave({
      configMode: orchestrationMode,
      name: isYamlMode ? (parsePipelineName(yamlText) ?? basicValues.name) : basicValues.name,
      groupName: basicValues.groupName,
      tags: basicValues.tags,
      securityClassification: basicValues.securityClassification,
      yamlContent: isYamlMode ? yamlText : undefined,
      stages: isYamlMode ? parseStagesFromYaml(yamlText) : pipeline?.stages,
      sourceInfo: isYamlMode ? parseSourceInfoFromYaml(yamlText) : pipeline?.sourceInfo,
      globalVariables: isYamlMode ? undefined : globalVariables,
    }, options);
  }, [isYamlMode, orchestrationMode, yamlText, validationErrors, basicForm, onSave, pipeline?.stages, pipeline?.sourceInfo, globalVariables]);

  const handleSaveAndRun = () => {
    handleSave();
    message.info('保存并运行（演示）');
  };

  const handleCreateComplete = (blueprint: AiPipelineBlueprint) => {
    setCreateFlowDone(true);
    basicForm.setFieldsValue({ name: blueprint.pipelineName });
    onSave({
      name: blueprint.pipelineName,
      yamlContent: blueprint.yamlContent,
      stages: parseStagesFromYaml(blueprint.yamlContent),
      sourceInfo: parseSourceInfoFromYaml(blueprint.yamlContent),
    }, { silent: true });
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'basic':
        return (
          <div className="pipeline-config__tab-panel">
            <Form form={basicForm} layout="vertical" className="pipeline-config__form">
              <Form.Item
                label="流水线名称"
                name="name"
                tooltip={isYamlMode ? 'YAML 模式下请在 YAML 脚本中修改 pipelineName' : undefined}
              >
                <Input placeholder="请输入流水线名称" disabled={isYamlMode} />
              </Form.Item>
              <Form.Item label="所属分组" name="groupName">
                <Select
                  options={[
                    { label: 'pipe产品走查_备用空间', value: 'pipe产品走查_备用空间' },
                    { label: '研发一组', value: '研发一组' },
                    { label: '研发二组', value: '研发二组' },
                    { label: '运维组', value: '运维组' },
                    { label: '默认分组', value: '默认分组' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="标签" name="tags">
                <Select mode="tags" placeholder="请输入标签" />
              </Form.Item>
              {/* 0904迭代：密级下拉字段 */}
              <Form.Item label="密级" name="securityClassification">
                <Select
                  placeholder="请选择密级"
                  options={SECURITY_LEVELS.map((level) => {
                    const groupClass = pipeline?.groupId
                      ? PIPELINE_GROUPS.find((g) => g.id === pipeline.groupId)?.securityClassification ?? 'jimi'
                      : 'jimi';
                    const disabled = isStrictlyHigherThan(level, groupClass);
                    return {
                      label: disabled ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <SecurityTag level={level} />
                          <LockOutlined style={{ color: '#bfbfbf' }} />
                          <span style={{ color: '#bfbfbf', fontSize: 12 }}>高于分组</span>
                        </span>
                      ) : (
                        <SecurityTag level={level} />
                      ),
                      value: level,
                      disabled,
                    };
                  })}
                />
              </Form.Item>
            </Form>
          </div>
        );
      case 'variables':
        return (
          <div className="pipeline-config__tab-panel">
            {isYamlMode ? (
              <div className="pipeline-config__empty-hint">
                YAML 模式下，请在「流程编排」中通过 variables 定义全局参数
              </div>
            ) : (
              <PipelineGlobalVariables value={globalVariables} onChange={setGlobalVariables} />
            )}
          </div>
        );
      case 'orchestration':
        return (
          <div className="pipeline-config__orchestration-split">
            {isYamlMode ? (
              <div className="pipeline-config__editor-pane">
                <PipelineYamlEditor
                  value={yamlText}
                  errors={validationErrors}
                  onChange={setYamlText}
                  onPreview={() => setPreviewOpen(true)}
                />
              </div>
            ) : (
              <div className="pipeline-config__orchestration-visual">
                <PipelineVisualPlaceholder onOpenSourceDrawer={() => setSourceDrawerOpen(true)} />
              </div>
            )}
            {isYamlMode && (
              <PipelinePluginPanel
                open={pluginPanelOpen}
                onClose={() => setPluginPanelOpen(false)}
              />
            )}
          </div>
        );
      case 'settings':
        return (
          <div className="pipeline-config__tab-panel">
            <Form layout="vertical" className="pipeline-config__form">
              <h4 className="pipeline-config__section-title">基本设置</h4>
              <Form.Item label="跟随模板设置">
                <Select defaultValue="none" options={[{ label: '不跟随', value: 'none' }]} />
              </Form.Item>
              <h4 className="pipeline-config__section-title">定时触发</h4>
              <Form.Item label="Cron 表达式">
                <Input placeholder="0 2 * * *" />
              </Form.Item>
              <h4 className="pipeline-config__section-title">Webhook 触发</h4>
              <Form.Item label="Webhook 地址">
                <Input placeholder="https://pipe.example.com/webhook/xxx" readOnly />
              </Form.Item>
              {isYamlMode && (
                <p className="pipeline-config__yaml-hint">
                  YAML 模式下，构建设置和通知设置请在 YAML 脚本中配置
                </p>
              )}
            </Form>
          </div>
        );
      default:
        return null;
    }
  };

  if (view === 'assistant' && isYamlMode) {
    return (
      <PipelineAiAssistantPage
        yamlText={yamlText}
        session={assistantSession}
        onSessionChange={setAssistantSession}
        onBack={() => setView('config')}
        onYamlChange={setYamlText}
        onClearSession={() =>
          setAssistantSession(
            aiCreateMode && !createFlowDone
              ? createPipelineAssistantSessionForCreate()
              : createPipelineAssistantSession(yamlText),
          )
        }
        createMode={aiCreateMode && !createFlowDone}
        groupId={pipeline?.groupId}
        groupName={pipeline?.groupName}
        onCreateComplete={handleCreateComplete}
      />
    );
  }

  return (
    <div className="pipeline-config">
      <div className="pipeline-config__topbar">
        <div className="pipeline-config__topbar-left">
          <Button
            type="text"
            className="pipeline-config__back-btn"
            icon={<ArrowLeftOutlined />}
            onClick={onBack}
          />
          <span className="pipeline-config__pipeline-name">{displayName}</span>
        </div>

        <nav className="pipeline-config__nav-tabs">
          {CONFIG_TABS.map((tab) => {
            const disabled = tab.key === 'variables' && isYamlMode;
            const label =
              disabled ? (
                <Tooltip title='YAML 模式下，请在"流程编排"中定义全局参数'>
                  <span className="pipeline-config__tab-disabled">{tab.label}</span>
                </Tooltip>
              ) : (
                tab.label
              );
            return (
              <button
                key={tab.key}
                type="button"
                disabled={disabled}
                className={`pipeline-config__nav-tab${activeTab === tab.key ? ' pipeline-config__nav-tab--active' : ''}${disabled ? ' pipeline-config__nav-tab--disabled' : ''}`}
                onClick={() => !disabled && setActiveTab(tab.key)}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="pipeline-config__topbar-actions">
          {isYamlMode && (
            <Button
              type="primary"
              icon={<RobotOutlined />}
              onClick={() => setView('assistant')}
            >
              AI 助手{hasAssistantHistory ? ` (${assistantSession.messages.length - 1})` : ''}
            </Button>
          )}
          <Button onClick={() => handleSave()}>保存</Button>
          <Button type="primary" onClick={handleSaveAndRun}>
            保存并运行
          </Button>
        </div>
      </div>

      <div className="pipeline-config__content">
        {renderTabContent()}
      </div>

      {isYamlMode && activeTab === 'orchestration' && !pluginPanelOpen && (
        <button
          type="button"
          className="pipeline-config__task-tab"
          onClick={() => setPluginPanelOpen(true)}
        >
          <PlusOutlined />
          <span>任务</span>
        </button>
      )}

      <Tooltip title="帮助文档">
        <button type="button" className="pipeline-config__help-fab">
          <QuestionCircleOutlined />
        </button>
      </Tooltip>

      <PipelineGraphPreviewModal
        open={previewOpen}
        yamlText={yamlText}
        onClose={() => setPreviewOpen(false)}
      />

      <Drawer
        open={sourceDrawerOpen}
        onClose={() => setSourceDrawerOpen(false)}
        title={null}
        closable={false}
        placement="right"
        width={520}
        destroyOnClose={false}
        styles={{ body: { padding: 0 } }}
        className="pipeline-config__source-drawer"
      >
        <PipelineSourcePanel onClose={() => setSourceDrawerOpen(false)} />
      </Drawer>
    </div>
  );
}
