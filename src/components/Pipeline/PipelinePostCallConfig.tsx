import { Button, Checkbox, Drawer, Input, Select, Switch, Tooltip } from 'antd';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  MinusCircleOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RightOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import type {
  PipelinePostCall,
  PostCallCondition,
  PostCallMethod,
} from '../../data/mockPipelines';

/**
 * 后置调用（流水的「出口」）。
 *
 * 定位：流水线跑完之后把结果交给外部系统 —— 测试平台回写用例、发布单归档、
 * 工单系统建单等。与「通知配置」的区别是：通知是发给**人**的消息，
 * 后置调用是把结果交给**系统**，所以配的是接口与参数，不是通知对象与文案。
 *
 * 因此在画布上它挂在流水线末端，与「新增阶段」并列 —— 位置本身就说明
 * 「这是整条流水跑完之后才发生的事」。
 */

export const POST_CALL_CONDITION_OPTIONS: {
  value: PostCallCondition;
  label: string;
  icon: React.ReactNode;
}[] = [
  { value: 'success', label: '成功', icon: <CheckCircleOutlined /> },
  { value: 'failed', label: '失败', icon: <CloseCircleOutlined /> },
  { value: 'cancelled', label: '取消', icon: <MinusCircleOutlined /> },
];

const METHOD_OPTIONS: { value: PostCallMethod; label: string }[] = [
  { value: 'POST', label: 'POST' },
  { value: 'GET', label: 'GET' },
  { value: 'PUT', label: 'PUT' },
];

/** 可用在参数值里的运行变量 */
export const POST_CALL_VARIABLES =
  '${pipelineName} 流水线名称、${runNumber} 运行编号、${status} 运行结果、${operator} 操作人、${duration} 耗时';

/** 新建一条后置调用 */
export function createPostCall(index = 1): PipelinePostCall {
  return {
    id: `post-call-${Date.now()}-${index}`,
    enabled: true,
    name: `后置调用 ${index}`,
    url: '',
    method: 'POST',
    params: [{ key: 'pipelineName', value: '${pipelineName}' }],
    conditions: ['failed'],
  };
}

/**
 * 画布末端的「后置调用」节点卡。
 *
 * 它是流水线的出口节点，与阶段同级：同样的 240 宽、同样的两行结构与卡片阴影，
 * 挂在最后阶段之后、主轴上 —— 位置本身说明「整条流水跑完之后才发生」。
 * 首行是身份（名称 + 条数），次行是内容（命中的结果 + 请求方法），
 * 不点开也能知道这条出口在什么情况下打给谁。
 */
export function PostCallSummaryCard({
  postCalls,
  onOpen,
}: {
  postCalls: PipelinePostCall[];
  onOpen: () => void;
}) {
  const enabled = postCalls.filter((c) => c.enabled);
  const conditionLabels = [
    ...new Set(
      enabled.flatMap((c) =>
        c.conditions.map(
          (v) => POST_CALL_CONDITION_OPTIONS.find((o) => o.value === v)?.label ?? v,
        ),
      ),
    ),
  ];
  const methods = [...new Set(enabled.map((c) => c.method))];

  let countLabel: string;
  let summary: string;
  let tone: 'on' | 'off' | 'empty';
  if (enabled.length) {
    countLabel = `${enabled.length} 条`;
    summary = `${conditionLabels.join('/')}时 · ${methods.join('/')}`;
    tone = 'on';
  } else if (postCalls.length) {
    countLabel = '已停用';
    summary = '全部停用，不会发起调用';
    tone = 'off';
  } else {
    countLabel = '未配置';
    summary = '点击配置流水跑完后的回调';
    tone = 'empty';
  }

  return (
    <button
      type="button"
      className={`pipeline-orch__post-call is-${tone}`}
      onClick={onOpen}
      title="配置后置调用"
    >
      <span className="pipeline-orch__post-call-head">
        <ThunderboltOutlined className="pipeline-orch__post-call-icon" />
        <span className="pipeline-orch__post-call-title">后置调用</span>
        <span className="pipeline-orch__post-call-count">{countLabel}</span>
      </span>
      <span className="pipeline-orch__post-call-foot">
        <span className="pipeline-orch__post-call-sub">{summary}</span>
        <RightOutlined className="pipeline-orch__post-call-go" />
      </span>
    </button>
  );
}

/** 条件勾选：成功 / 失败 / 取消 */
function ConditionPicker({
  value = [],
  onChange,
}: {
  value?: PostCallCondition[];
  onChange?: (next: PostCallCondition[]) => void;
}) {
  return (
    <Checkbox.Group
      value={value}
      onChange={(next) => onChange?.(next as PostCallCondition[])}
      className="pipeline-post-call__conditions"
    >
      {POST_CALL_CONDITION_OPTIONS.map((opt) => (
        <Checkbox key={opt.value} value={opt.value}>
          <span className="pipeline-post-call__condition">
            {opt.icon}
            {opt.label}
          </span>
        </Checkbox>
      ))}
    </Checkbox.Group>
  );
}

/** 参数键值对编辑器 */
function ParamEditor({
  value = [],
  onChange,
}: {
  value?: { key: string; value: string }[];
  onChange?: (next: { key: string; value: string }[]) => void;
}) {
  const list = value ?? [];
  return (
    <div className="pipeline-post-call__params">
      {list.map((item, index) => (
        <div key={index} className="pipeline-post-call__param-row">
          <Input
            value={item.key}
            placeholder="参数名"
            className="pipeline-post-call__param-key"
            onChange={(e) => {
              const next = [...list];
              next[index] = { ...next[index], key: e.target.value };
              onChange?.(next);
            }}
          />
          <Input
            value={item.value}
            placeholder="参数值，可用 ${runNumber} 等变量"
            onChange={(e) => {
              const next = [...list];
              next[index] = { ...next[index], value: e.target.value };
              onChange?.(next);
            }}
          />
          <Button
            type="text"
            size="small"
            className="pipeline-advanced__list-delete"
            icon={<DeleteOutlined />}
            title="删除该参数"
            onClick={() => onChange?.(list.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      <Button
        type="link"
        size="small"
        className="pipeline-advanced__list-add"
        icon={<PlusOutlined />}
        onClick={() => onChange?.([...list, { key: '', value: '' }])}
      >
        添加参数
      </Button>
    </div>
  );
}

/** 单条后置调用（受控，由外层维护数组） */
function PostCallItem({
  call,
  index,
  onChange,
  onRemove,
}: {
  call: PipelinePostCall;
  index: number;
  onChange: (patch: Partial<PipelinePostCall>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="pipeline-post-call">
      <div className="pipeline-post-call__title-row">
        <Input
          value={call.name}
          placeholder={`后置调用 ${index + 1}`}
          variant="borderless"
          className="pipeline-post-call__name"
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <Switch
          size="small"
          checked={call.enabled}
          checkedChildren="启用"
          unCheckedChildren="停用"
          onChange={(enabled) => onChange({ enabled })}
        />
        <Button
          type="text"
          size="small"
          className="pipeline-advanced__list-delete"
          icon={<DeleteOutlined />}
          title="删除该后置调用"
          onClick={onRemove}
        />
      </div>

      <div className="pipeline-post-call__field">
        <span className="pipeline-post-call__label">
          调用时机
          <Tooltip title="流水线整条结束、拿到最终结果后，命中所勾结果才发起调用；可多选">
            <QuestionCircleOutlined className="pipeline-advanced__label-tip" />
          </Tooltip>
        </span>
        <ConditionPicker
          value={call.conditions}
          onChange={(conditions) => onChange({ conditions })}
        />
      </div>

      <div className="pipeline-post-call__field">
        <span className="pipeline-post-call__label">调用地址</span>
        <div className="pipeline-post-call__url-row">
          <Select<PostCallMethod>
            value={call.method}
            options={METHOD_OPTIONS}
            className="pipeline-post-call__method"
            onChange={(method) => onChange({ method })}
          />
          <Input
            value={call.url}
            placeholder="https://example.com/api/pipeline/callback"
            onChange={(e) => onChange({ url: e.target.value })}
          />
        </div>
      </div>

      <div className="pipeline-post-call__field">
        <span className="pipeline-post-call__label">
          请求参数
          <Tooltip title={POST_CALL_VARIABLES}>
            <QuestionCircleOutlined className="pipeline-advanced__label-tip" />
          </Tooltip>
        </span>
        <ParamEditor value={call.params} onChange={(params) => onChange({ params })} />
      </div>
    </div>
  );
}

/** 后置调用配置抽屉：从画布末端入口打开 */
export function PipelinePostCallDrawer({
  open,
  postCalls,
  onChange,
  onClose,
}: {
  open: boolean;
  postCalls: PipelinePostCall[];
  onChange: (next: PipelinePostCall[]) => void;
  onClose: () => void;
}) {
  const update = (index: number, patch: Partial<PipelinePostCall>) => {
    onChange(postCalls.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="后置调用"
      placement="right"
      width={480}
      destroyOnHidden
    >
      <p className="pipeline-post-call__intro">
        流水线整条跑完后，按最终结果向外部接口发起调用。用于把运行结果交给测试平台、发布系统等外部系统。
      </p>

      {postCalls.length === 0 && (
        <div className="pipeline-advanced__list-empty">
          暂无后置调用。点击下方「添加后置调用」，配置接口地址与参数。
        </div>
      )}

      {postCalls.map((call, index) => (
        <PostCallItem
          key={call.id}
          call={call}
          index={index}
          onChange={(patch) => update(index, patch)}
          onRemove={() => onChange(postCalls.filter((_, i) => i !== index))}
        />
      ))}

      <Button
        type="dashed"
        block
        icon={<PlusOutlined />}
        className="pipeline-post-call__add"
        onClick={() => onChange([...postCalls, createPostCall(postCalls.length + 1)])}
      >
        添加后置调用
      </Button>
    </Drawer>
  );
}
