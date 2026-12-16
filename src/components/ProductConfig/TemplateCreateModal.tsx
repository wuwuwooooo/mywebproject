import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Empty, Form, Input, Modal, Radio, Select, message } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import type { OrchestrationStage, OrchestrationTask } from '../../data/mockPipelineOrchestration';
import {
  listOrchestrationPlugins,
  toTaskIconKey,
  PIPELINE_PLUGIN_CATEGORIES,
} from '../../data/mockPipelinePluginCatalog';
import { PIPELINES } from '../../data/mockPipelines';
import type { PipelineGlobalVariable } from '../../data/mockPipelineGlobalVariables';
import {
  TEMPLATE_PERMISSION_LABELS,
  type PipelineTemplatePermission,
  type TemplateGlobalParameter,
  type TemplateParameterType,
} from '../../data/mockPipelineTemplates';
import {
  listTemplateCategoryDetails,
  listTemplateCategoryRoots,
} from '../../data/mockTaxonomies';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import '../../styles/templateManagement.css';

/** 内容来源：从已有流水线带编排 / 页内从零编排 */
export type TemplateCreateSource = 'pipeline' | 'blank';

export interface TemplateCreateValues {
  name: string;
  description: string;
  permission: PipelineTemplatePermission;
  /** 模板分类编码；空串表示未分类 */
  categoryCode: string;
  /** 落成的预置编排（已从选中的流水线取好，或页内编排结果） */
  orchestration: OrchestrationStage[];
  /** 一并带过来的全局参数（页内新建为空） */
  globalParameters?: TemplateGlobalParameter[];
}

interface TemplateCreateModalProps {
  open: boolean;
  /** 当前页作用域：空间侧只能建空间权限，因此权限下拉固定 */
  isSpaceScope: boolean;
  /** 已有模板名（重名判定用，与导入同一套「名称唯一」口径） */
  existingNames: string[];
  onCancel: () => void;
  onSubmit: (values: TemplateCreateValues) => void;
}

const SOURCE_OPTIONS: { value: TemplateCreateSource; label: string; hint: string }[] = [
  {
    value: 'pipeline',
    label: '从已有流水线另存',
    hint: '把这条流水线的阶段与任务、全局参数一起带到模板里，最省事也最不容易出错',
  },
  {
    value: 'blank',
    label: '在页面内直接编排',
    hint: '从空模板开始，自己加阶段与任务；适合沉淀一种全新的标准做法',
  },
];

/**
 * 流水线全局参数类型 → 模板全局参数类型。
 *
 * 模板侧只有 string / number / boolean / select 四种（`TemplateParameterType`），
 * 而流水线侧有 text / textarea / select / multiSelect / credential 五种，因此是一次**收窄**：
 * - textarea → string（模板侧不区分子长的而已）
 * - multiSelect → select（模板侧枚举只有单值语义）
 * - credential → string（模板只存引用名，不带凭据本体，见文件头口径）
 */
function toTemplateParameterType(
  type: PipelineGlobalVariable['type'],
): TemplateParameterType {
  switch (type) {
    case 'select':
      return 'select';
    case 'multiSelect':
      return 'select';
    default:
      return 'string';
  }
}
/**
 * 按插件标识补全一个任务卡所需的全部字段。
 *
 * 两条来源都走这里：页内编排时标识来自下拉，从流水线另存时标识来自
 * `PipelineStageSummary.jobs[].plugin`。同一个模板里的任务不该看起来像两个来源，
 * 因此不按来源各写一套默认值 —— 查得到就带上插件名、版本、插件来源 id，
 * 查不到（如平台内置任务插件不在开放平台清单里）就用标识本身当名字，
 * 但保留它的真实标识，下游按标识仍能判断「插件存在与否」。
 */
function buildTask(pluginIdentifier: string, index: number, seed: number): OrchestrationTask {
  const plugin = listOrchestrationPlugins().find(
    (item) => item.identifier === pluginIdentifier,
  );
  const categoryKey = plugin?.category ?? 'tool';
  const categoryLabel =
    PIPELINE_PLUGIN_CATEGORIES.find((c) => c.key === categoryKey)?.label ?? '工具';

  return {
    /* 用 seed + 序号拼 id，同一批转换里不会撞号（Date.now() 连发会重复） */
    id: `task-new-${seed}-${index}`,
    name: plugin?.name ?? pluginIdentifier,
    plugin: pluginIdentifier,
    pluginVersion: plugin?.version,
    pluginId: plugin?.pluginId,
    pluginVersionId: plugin?.versionId,
    category: categoryLabel,
    iconKey: toTaskIconKey(categoryKey),
  };
}

/**
 * 新建模板弹窗（720 复杂表单档：带内容来源分叉 + 页内编排区，一屏放不下）。
 *
 * 关键口径：
 * 1. **内容来源是必选项，不是两个入口**：主按钮统一进这个弹窗，用户在这里决定
 *    「拿现成流水线的编排，还是自己排」。两种来源最终落到同一个模板结构，
 *    下游（模板选择弹窗、从模板创建流水线）不需要区分它们。
 * 2. **从流水线另存只取编排与全局参数**，不取该流水线的定时/webhook/通知等公共配置：
 *    那些是那条流水线的运行策略，模板的自有公共配置从「不作预设」起步
 *    （见 `DEFAULT_TEMPLATE_COMMON_CONFIG`），由人到模板管理里显式打开。
 * 3. **页内编排是最小可用集**（阶段名 + 插件任务），不做参数、审批、运行策略——
 *    完整编排能力在流水线编排页，模板管理页里再造一套完整编辑器会与其双轨。
 * 4. 模板名与已有模板（含导入进来的）**不允许重名**：同名会让「用模板创建流水线」
 *    的列表里出现两条长得一样的条目。
 */
export function TemplateCreateModal({
  open,
  isSpaceScope,
  existingNames,
  onCancel,
  onSubmit,
}: TemplateCreateModalProps) {
  const [form] = Form.useForm<{ name: string; description: string; permission: PipelineTemplatePermission; categoryCode: string }>();
  const [source, setSource] = useState<TemplateCreateSource>('pipeline');
  const [pipelineId, setPipelineId] = useState<string | undefined>(undefined);
  /** 页内编排的阶段（仅在 source=blank 时使用） */
  const [stages, setStages] = useState<OrchestrationStage[]>([]);

  /** 关闭即重置：下次打开不该带着上次选中的流水线或编排 */
  useEffect(() => {
    if (!open) {
      setSource('pipeline');
      setPipelineId(undefined);
      setStages([]);
      form.resetFields();
    }
  }, [open, form]);

  const pipelineOptions = useMemo(
    () =>
      PIPELINES.map((pipeline) => ({
        value: pipeline.id,
        label: pipeline.name,
      })),
    [],
  );

  const selectedPipeline = useMemo(
    () => PIPELINES.find((pipeline) => pipeline.id === pipelineId),
    [pipelineId],
  );

  /**
   * 分类下拉：与编辑弹窗同一套两级分组（一级作分组头，二级可选）。
   * 这里只列启用中的二级；新建不涉及「已停用的当前归属」，无需补回。
   *
   * 依赖 `open`：弹窗内容受 `destroyOnHidden` 管理，但本组件实例常驻，
   * 若只依赖空数组，用户中途去分类管理停用了某个分类再回来新建，这里会拿到旧清单。
   */
  const categoryOptions = useMemo(() => {
    if (!open) return [];
    const enabled = listTemplateCategoryDetails();
    return listTemplateCategoryRoots()
      .map((root) => ({
        label: root.name,
        options: enabled
          .filter((item) => item.parentId === root.id)
          .map((item) => ({ value: item.code, label: item.name })),
      }))
      .filter((group) => group.options.length > 0);
  }, [open]);

  const pluginOptions = useMemo(() => {
    if (!open) return [];
    return listOrchestrationPlugins().map((plugin) => ({
      value: plugin.identifier,
      label: `${plugin.name}（${plugin.identifier}）`,
    }));
  }, [open]);

  const addStage = () => {
    setStages((prev) => [
      ...prev,
      {
        id: `stage-new-${Date.now()}-${prev.length + 1}`,
        name: `阶段 ${prev.length + 1}`,
        mode: 'serial',
        tasks: [],
      },
    ]);
  };

  const removeStage = (stageId: string) => {
    setStages((prev) => prev.filter((stage) => stage.id !== stageId));
  };

  const renameStage = (stageId: string, name: string) => {
    setStages((prev) =>
      prev.map((stage) => (stage.id === stageId ? { ...stage, name } : stage)),
    );
  };

  const addTaskToStage = (stageId: string, pluginIdentifier: string) => {
    setStages((prev) =>
      prev.map((stage) =>
        stage.id === stageId
          ? {
              ...stage,
              tasks: [...stage.tasks, buildTask(pluginIdentifier, stage.tasks.length + 1, Date.now())],
            }
          : stage,
      ),
    );
  };

  const removeTask = (stageId: string, taskId: string) => {
    setStages((prev) =>
      prev.map((stage) =>
        stage.id === stageId
          ? { ...stage, tasks: stage.tasks.filter((task) => task.id !== taskId) }
          : stage,
      ),
    );
  };

  const handleOk = () => void form.submit();

  const handleFinish = (values: {
    name: string;
    description: string;
    permission: PipelineTemplatePermission;
    categoryCode: string;
  }) => {
    const name = values.name.trim();
    if (existingNames.some((item) => item === name)) {
      message.error(`模板「${name}」已存在，请换一个名称`);
      return;
    }

    /* 一次提交内的 id 种子：同批任务共用，只靠提交内序号区分，避免连发撞号 */
    const seed = Date.now();

    /* 来源校验：选流水线却没选，是这一屏最容易漏的一步 */
    if (source === 'pipeline') {
      if (!selectedPipeline) {
        message.error('请选择要另存为模板的流水线');
        return;
      }
      if (selectedPipeline.stages.length === 0) {
        message.error('该流水线没有可带过来的编排，请改用「在页面内直接编排」');
        return;
      }
      onSubmit({
        name,
        description: values.description ?? '',
        permission: isSpaceScope ? 'space' : values.permission,
        categoryCode: values.categoryCode ?? '',
        /*
         * 从流水线取编排：`PipelineItem.stages` 是运行视图的摘要（jobs），
         * 与模板的 `OrchestrationStage`（tasks）不是同一结构，这里做一次转换，
         * 保证模板落到画布时能直接复用（见 PipelineTemplateSelectModal → 创建流水线）。
         *
         * 任务名保留流水线里的原名（那是用户自己起的），其余字段按插件标识补全 ——
         * 与页内编排同一个 `buildTask`，否则同一份模板里的任务会长得两种样子。
         */
        orchestration: selectedPipeline.stages.map((stage, stageIndex) => ({
          id: `stage-${stage.id}-${stageIndex}`,
          name: stage.name,
          mode: 'serial' as const,
          tasks: stage.jobs.map((job, jobIndex) => ({
            ...buildTask(job.plugin ?? '', jobIndex + 1, seed),
            name: job.name,
          })),
        })),
        globalParameters: selectedPipeline.globalVariables?.map((variable) => ({
          name: variable.name,
          type: toTemplateParameterType(variable.type),
          defaultValue: variable.defaultValue,
          required: variable.required,
          description: variable.description,
        })),
      });
      return;
    }

    /*
     * 页内编排允许建空壳（先建好再去流水线侧补），但**不在这里提示** ——
     * 这条 message.info 会立刻被页面层的「已新建模板」覆盖掉，用户根本看不到。
     * 空模板的说明由页面层并入成功文案（见 TemplateManagement.handleCreateSubmit）。
     */
    onSubmit({
      name,
      description: values.description ?? '',
      permission: isSpaceScope ? 'space' : values.permission,
      categoryCode: values.categoryCode ?? '',
      orchestration: stages,
    });
  };

  return (
    <Modal centered
      open={open}
      title="新建模板"
      width={MODAL_WIDTH.complexForm}
      okText="创建"
      cancelText="取消"
      destroyOnHidden
      onCancel={onCancel}
      onOk={handleOk}
    >
      <Form
        form={form}
        layout="vertical"
        className="template-create__form"
        initialValues={{ permission: isSpaceScope ? 'space' : 'enterprise', categoryCode: '' }}
        onFinish={handleFinish}
      >
        <Form.Item
          label="模板名称"
          name="name"
          rules={[
            { required: true, message: '请输入模板名称' },
            { max: 60, message: '模板名称不超过 60 个字' },
          ]}
        >
          <Input placeholder="如：Java Maven 标准构建" maxLength={60} />
        </Form.Item>

        <Form.Item
          label="模板描述"
          name="description"
          tooltip="一句话说明这个模板解决什么场景，选择模板时用来帮同事做判断。"
          rules={[{ max: 120, message: '模板描述不超过 120 个字' }]}
        >
          <Input.TextArea rows={2} placeholder="如：编译构建 + 单元测试 + 代码扫描 + 制品归档" />
        </Form.Item>

        <Form.Item
          label="模板分类"
          name="categoryCode"
          tooltip="两级分类：一级（语言模板 / 场景模板）由系统固定，二级取自「系统设置 → 分类管理 → 模板分类」。"
        >
          <Select allowClear placeholder="未分类" options={categoryOptions} />
        </Form.Item>

        <Form.Item
          label="模板权限"
          name="permission"
          tooltip={
            isSpaceScope
              ? '空间设置下只能新建空间权限模板，仅当前空间可用。'
              : '企业权限全企业所有空间可用；空间权限仅当前空间可用。'
          }
        >
          <Select
            disabled={isSpaceScope}
            options={[
              {
                value: 'enterprise',
                label: `${TEMPLATE_PERMISSION_LABELS.enterprise}（企业内全部空间可用）`,
              },
              {
                value: 'space',
                label: `${TEMPLATE_PERMISSION_LABELS.space}（仅本空间可用）`,
              },
            ]}
          />
        </Form.Item>

        {/* ---------- 内容来源：本弹窗的核心分叉 ---------- */}
        <div className="template-create__section">
          <h4 className="template-create__section-title">
            模板内容来源
            <span className="template-create__section-hint">
              决定这个模板的预置编排从哪来；两种方式落成的模板结构一致
            </span>
          </h4>

          <Radio.Group
            className="template-create__source"
            value={source}
            onChange={(event) => setSource(event.target.value as TemplateCreateSource)}
          >
            {SOURCE_OPTIONS.map((option) => (
              <Radio key={option.value} value={option.value}>
                <span className="template-create__source-label">{option.label}</span>
                <span className="template-create__source-hint">{option.hint}</span>
              </Radio>
            ))}
          </Radio.Group>

          {source === 'pipeline' ? (
            <div className="template-create__source-body">
              <Select
                className="template-create__pipeline-select"
                placeholder="选择要另存为模板的流水线"
                showSearch
                optionFilterProp="label"
                value={pipelineId}
                onChange={setPipelineId}
                options={pipelineOptions}
              />
              {selectedPipeline ? (
                <div className="template-create__preview">
                  <p className="template-create__preview-lead">
                    将带入 <strong>{selectedPipeline.stages.length}</strong> 个阶段、
                    <strong>
                      {selectedPipeline.stages.reduce((sum, stage) => sum + stage.jobs.length, 0)}
                    </strong>{' '}
                    个任务
                    {selectedPipeline.globalVariables?.length
                      ? `，以及 ${selectedPipeline.globalVariables.length} 个全局参数`
                      : ''}
                    。
                  </p>
                  <div className="template-create__preview-stages">
                    {selectedPipeline.stages.map((stage, index) => (
                      <div key={`${stage.id}-${index}`} className="template-create__preview-stage">
                        <span className="template-create__preview-index">{index + 1}</span>
                        <span className="template-create__preview-name">{stage.name}</span>
                        <span className="template-create__preview-count">
                          {stage.jobs.length} 个任务
                        </span>
                      </div>
                    ))}
                  </div>
                  <Alert
                    type="info"
                    showIcon
                    className="template-create__note"
                    title="只带入编排与全局参数；这条流水线的定时、webhook、运行控制等公共配置不会被带进模板。"
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="template-create__source-body">
              {stages.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="还没有阶段，点下方「添加阶段」开始编排"
                  className="template-create__empty"
                />
              ) : (
                <div className="template-create__stages">
                  {stages.map((stage, stageIndex) => (
                    <div key={stage.id} className="template-create__stage">
                      <div className="template-create__stage-head">
                        <span className="template-create__preview-index">{stageIndex + 1}</span>
                        <Input
                          size="small"
                          className="template-create__stage-name"
                          value={stage.name}
                          placeholder="阶段名称"
                          onChange={(event) => renameStage(stage.id, event.target.value)}
                        />
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          aria-label="删除阶段"
                          onClick={() => removeStage(stage.id)}
                        />
                      </div>
                      <div className="template-create__tasks">
                        {stage.tasks.map((task) => (
                          <span key={task.id} className="template-create__task">
                            {task.name}
                            <button
                              type="button"
                              className="template-create__task-close"
                              aria-label={`移除 ${task.name}`}
                              onClick={() => removeTask(stage.id, task.id)}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                        <Select
                          size="small"
                          className="template-create__task-add"
                          placeholder="添加任务"
                          showSearch
                          optionFilterProp="label"
                          /* 不受控：每次选中即加一条任务，然后回到空态等着加下一个 */
                          value={undefined}
                          options={pluginOptions}
                          onChange={(value: string) => addTaskToStage(stage.id, value)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <Button
                type="dashed"
                size="small"
                icon={<PlusOutlined />}
                className="template-create__add-stage"
                onClick={addStage}
              >
                添加阶段
              </Button>
            </div>
          )}
        </div>
      </Form>
    </Modal>
  );
}
