import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Input,
  Modal,
  Radio,
  Select,
  Switch,
  Tag,
} from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import {
  MOCK_APPROVAL_REMOTE_OPTIONS,
  MOCK_TASK_APPROVAL_TIPS,
  type ApprovalOptionItem,
} from '../../data/mockApprovalCandidates';
import { PLUGIN_COMPONENT_TYPE_LABELS } from '../../data/pluginComponentLibrary';
import { getValidOptionItems, parseParamOptions } from '../../data/optionConfig';
import { getRuntimeParamValue } from '../../data/mockPluginRuntimeParams';
import { resolveFieldOptionConfig, resolveFieldSource } from '../../utils/approvalSchema';
import { fetchRemoteOptions } from '../../utils/optionConfigUtils';
import type { ApprovalField, PluginFormComponent } from '../../data/mockPluginDevConfig';

type ApprovalValue = string | string[] | boolean | undefined;

interface PluginDevApprovalDialogProps {
  open: boolean;
  onClose: () => void;
  component: PluginFormComponent;
  pluginLabel: string;
  /** 运行上下文（流水线 / 任务 / 提交人 / 提交时间等），不传则用演示默认值 */
  runContext?: { label: string; value: string }[];
}

interface ApprovalRecord {
  user: string;
  conclusion: '同意' | '拒绝';
  time: string;
  values: Record<string, ApprovalValue>;
}

/** 运行上下文：提示区固定展示 */
const RUN_CONTEXT = [
  { label: '流水线', value: '#15 构建流水线' },
  { label: '任务', value: '人工卡位' },
  { label: '提交人', value: 'zuoti' },
  { label: '提交时间', value: '2026-09-15 10:40:03' },
];

function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function optionsOf(field: ApprovalField): ApprovalOptionItem[] {
  const source = resolveFieldSource(field);
  if (source === 'api') {
    return MOCK_APPROVAL_REMOTE_OPTIONS;
  }
  /* 引用参数：与表单配置的选择器一致，解析参数值（JSON 数组）作为候选值 */
  if (source === 'param') {
    return parseParamOptions(
      getRuntimeParamValue(resolveFieldOptionConfig(field).param.paramName),
    ).options.map((o) => ({ label: o.label, value: o.value }));
  }
  return getValidOptionItems(resolveFieldOptionConfig(field).options).map((o) => ({
    label: o.label,
    value: o.value,
  }));
}

function isEmpty(value: ApprovalValue): boolean {
  if (value === undefined || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/** 打开弹窗时按字段默认值预填（仅手动录入的选项支持配置默认值） */
function initialValues(fields: ApprovalField[]): Record<string, ApprovalValue> {
  const next: Record<string, ApprovalValue> = {};
  fields.forEach((field) => {
    if (field.multiple) {
      if (field.defaultValues && field.defaultValues.length > 0) {
        next[field.name] = [...field.defaultValues];
      }
    } else if (field.defaultValue) {
      next[field.name] = field.defaultValue;
    }
  });
  return next;
}

export function ApprovalDialogPreview({
  open,
  onClose,
  component,
  pluginLabel,
  runContext = RUN_CONTEXT,
}: PluginDevApprovalDialogProps) {
  const config = component.approval;
  const fields = useMemo(() => config?.fields ?? [], [config]);
  const examineType = config?.examineType ?? 'all';
  /* 审批提示由使用者在配置人工卡位任务时填写，插件侧不再配置（原型用工位任务的演示数据） */
  const tips = MOCK_TASK_APPROVAL_TIPS;

  const approvers = useMemo(() => {
    const users = config?.examineUsers ?? [];
    if (users.length > 0) {
      return users.map((u) => u.nickname || u.name);
    }
    return ['预览审批人'];
  }, [config]);

  const [phase, setPhase] = useState<'fill' | 'record'>('fill');
  const [values, setValues] = useState<Record<string, ApprovalValue>>({});
  const [records, setRecords] = useState<ApprovalRecord[]>([]);
  /** 开启远程检索的字段：按关键字查回来的候选值 */
  const [searchOptions, setSearchOptions] = useState<Record<string, ApprovalOptionItem[]>>({});
  const [searching, setSearching] = useState<Record<string, boolean>>({});
  const searchTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!open) return;
    setPhase('fill');
    setValues(initialValues(fields));
    setRecords([]);
    setSearchOptions({});
    setSearching({});
  }, [open]);

  /** 远程检索：与表单配置的选择器一致，输入关键字后由接口返回筛选结果 */
  const handleFieldSearch = (field: ApprovalField, keyword: string) => {
    const remote = resolveFieldOptionConfig(field).remote;
    if (!remote.searchEnabled) return;
    window.clearTimeout(searchTimers.current[field.name]);
    setSearching((prev) => ({ ...prev, [field.name]: true }));
    searchTimers.current[field.name] = window.setTimeout(async () => {
      const result = await fetchRemoteOptions(remote, keyword);
      setSearchOptions((prev) => ({
        ...prev,
        [field.name]: result.ok
          ? result.options.map((o) => ({ label: o.label, value: o.value }))
          : [],
      }));
      setSearching((prev) => ({ ...prev, [field.name]: false }));
    }, 300);
  };

  const setValue = (name: string, value: ApprovalValue) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const missingRequired = fields.filter((f) => f.required && isEmpty(values[f.name]));
  const canApprove = missingRequired.length === 0;

  const currentApprover = approvers[records.length] ?? '预览审批人';

  const handleSubmit = (conclusion: '同意' | '拒绝') => {
    const record: ApprovalRecord = {
      user: currentApprover,
      conclusion,
      time: nowStr(),
      values: { ...values },
    };
    setRecords((prev) => [...prev, record]);
    setValues({});
    setPhase('record');
  };

  const approvedCount = records.filter((r) => r.conclusion === '同意').length;
  const rejected = records.some((r) => r.conclusion === '拒绝');
  const finished = rejected || (examineType === 'any' ? approvedCount >= 1 : approvedCount >= approvers.length);

  /* 插件读取到的参数：审批结果参数 + 各弹窗字段参数。
     审批结论为固定参数 APPROVAL_FINAL_RESULT（Pass/Fail），审批人与完成时间由平台提供但不在配置面板展示。 */
  const approvalPrefix = component.name || 'manualApproval';
  const latestRecord = records[records.length - 1];
  const resultJson: Record<string, unknown> = {
    APPROVAL_FINAL_RESULT: rejected ? 'Fail' : finished ? 'Pass' : '',
    [`${approvalPrefix}_approvers`]: records.map((r) => r.user),
    [`${approvalPrefix}_approvedAt`]: finished || rejected ? latestRecord?.time ?? '' : '',
  };
  fields.forEach((field) => {
    const value = latestRecord?.values[field.name];
    if (value !== undefined && value !== '') {
      resultJson[field.name] = value;
    }
  });

  const renderField = (field: ApprovalField) => {
    const value = values[field.name];
    switch (field.type) {
      case 'textarea':
        return (
          <Input.TextArea
            value={(value as string) ?? ''}
            placeholder={field.placeholder || '请输入'}
            maxLength={200}
            showCount
            autoSize={{ minRows: 3, maxRows: 5 }}
            onChange={(e) => setValue(field.name, e.target.value)}
          />
        );
      case 'select':
      case 'remoteSelect': {
        /* 与表单配置的选择器保持一致：接口开启「关键字检索」时按关键字远程检索 */
        const fieldConfig = resolveFieldOptionConfig(field);
        const searchEnabled =
          resolveFieldSource(field) === 'api' && fieldConfig.remote.searchEnabled;
        const list = searchEnabled ? (searchOptions[field.name] ?? optionsOf(field)) : optionsOf(field);
        const isSearching = Boolean(searching[field.name]);
        /* 选择模式与表单配置的选择器一致：多选时以数组形式提交 */
        const multiple = Boolean(field.multiple);
        return (
          <Select
            style={{ width: '100%' }}
            mode={multiple ? 'multiple' : undefined}
            value={
              multiple ? ((value as string[]) ?? []) : ((value as string) ?? undefined)
            }
            placeholder={
              field.placeholder || (searchEnabled ? '请输入关键字搜索' : '请选择')
            }
            optionFilterProp={searchEnabled ? undefined : 'label'}
            showSearch={searchEnabled}
            filterOption={searchEnabled ? false : undefined}
            onSearch={searchEnabled ? (keyword) => handleFieldSearch(field, keyword) : undefined}
            loading={searchEnabled ? isSearching : undefined}
            notFoundContent={searchEnabled && isSearching ? '检索中…' : undefined}
            onChange={(v) => setValue(field.name, v)}
            options={list.map((o) => ({
              value: o.value,
              label: o.hint ? `${o.label}　${o.hint}` : o.label,
            }))}
          />
        );
      }
      case 'radio':
        return (
          <Radio.Group
            value={(value as string) ?? undefined}
            onChange={(e) => setValue(field.name, e.target.value)}
          >
            {optionsOf(field).map((o) => (
              <Radio value={o.value} key={o.value}>
                {o.label}
              </Radio>
            ))}
          </Radio.Group>
        );
      case 'checkbox':
        return (
          <Checkbox.Group
            style={{ width: '100%' }}
            value={(value as string[]) ?? []}
            onChange={(v) => setValue(field.name, v as string[])}
          >
            <div className="approval-dialog__checks">
              {optionsOf(field).map((o) => (
                <Checkbox value={o.value} key={o.value} className="approval-dialog__check">
                  <span className="approval-dialog__check-label">{o.label}</span>
                  {o.hint && <span className="approval-dialog__check-hint">{o.hint}</span>}
                </Checkbox>
              ))}
            </div>
          </Checkbox.Group>
        );
      case 'switch':
        return (
          <div className="approval-dialog__switch-row">
            <Switch
              checked={Boolean(value)}
              onChange={(v) => setValue(field.name, v)}
              checkedChildren="是"
              unCheckedChildren="否"
            />
            <span className="approval-dialog__switch-hint">
              {value ? '开启' : '关闭'}
            </span>
          </div>
        );
      case 'autoList': {
        const list = (value as string[]) ?? [];
        return (
          <div className="approval-dialog__autolist">
            {list.map((item, index) => (
              <div className="approval-dialog__autolist-row" key={`al-${index}`}>
                <Input
                  value={item}
                  placeholder={field.placeholder || '请输入'}
                  onChange={(e) => {
                    const next = [...list];
                    next[index] = e.target.value;
                    setValue(field.name, next);
                  }}
                />
                <DeleteOutlined
                  className="approval-dialog__row-del"
                  onClick={() => setValue(field.name, list.filter((_, i) => i !== index))}
                />
              </div>
            ))}
            <Button
              type="link"
              size="small"
              icon={<PlusOutlined />}
              onClick={() => setValue(field.name, [...list, ''])}
            >
              添加一行
            </Button>
          </div>
        );
      }
      default:
        return (
          <Input
            value={(value as string) ?? ''}
            placeholder={field.placeholder || '请输入'}
            onChange={(e) => setValue(field.name, e.target.value)}
          />
        );
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={620}
      title={phase === 'fill' ? '审批' : '审批记录（本次执行）'}
      className="approval-dialog"
      destroyOnClose
    >
      {phase === 'fill' ? (
        <>
          <div className="approval-dialog__zone">
            <div className="approval-dialog__zone-title">
              审批提示
              <span className="approval-dialog__zone-note">只读 · 由人工卡位任务上配置的审批提示渲染</span>
            </div>
            <div className="approval-dialog__readonly">
              {runContext.map((item) => (
                <div className="approval-dialog__readonly-row" key={item.label}>
                  <span className="approval-dialog__readonly-key">{item.label}</span>
                  <span className="approval-dialog__readonly-value">{item.value}</span>
                </div>
              ))}
              {tips
                .filter((t) => t.label || t.value)
                .map((tip, index) => (
                  <div className="approval-dialog__readonly-row" key={`tip-${index}`}>
                    <span className="approval-dialog__readonly-key">{tip.label || '提示'}</span>
                    <span className="approval-dialog__readonly-value">{tip.value}</span>
                  </div>
                ))}
            </div>
          </div>

          <div className="approval-dialog__zone">
            <div className="approval-dialog__zone-title">
              待填内容
              <span className="approval-dialog__zone-note">
                由插件「{pluginLabel}」的开发者自定义 · 当前审批人：{currentApprover}
              </span>
            </div>
            {fields.map((field) => (
              <div className="approval-dialog__field" key={field.id}>
                <label className="approval-dialog__label">
                  {field.required && <span className="approval-dialog__required">*</span>}
                  {field.label}
                  {field.description && (
                    <span className="approval-dialog__desc">{field.description}</span>
                  )}
                  <Tag bordered={false} className="approval-dialog__type-tag">
                    {PLUGIN_COMPONENT_TYPE_LABELS[field.type]}
                  </Tag>
                </label>
                {renderField(field)}
              </div>
            ))}
            {fields.length === 0 && (
              <Alert
                type="info"
                showIcon
                message="该插件未配置自定义待填内容，审批弹窗仅展示审批提示与审批意见。"
              />
            )}
          </div>

          {!canApprove && (
            <Alert
              className="approval-dialog__tip"
              type="warning"
              showIcon
              message={`以下必填项未填写：${missingRequired.map((f) => f.label).join('、')}`}
            />
          )}

          <div className="approval-dialog__footer">
            <Button onClick={() => handleSubmit('拒绝')}>拒绝</Button>
            <Button type="primary" disabled={!canApprove} onClick={() => handleSubmit('同意')}>
              同意
            </Button>
          </div>
        </>
      ) : (
        <>
          <Alert
            className="approval-dialog__tip"
            type={rejected ? 'error' : finished ? 'success' : 'info'}
            showIcon
            message={
              rejected
                ? '审批结论：拒绝，流水线终止'
                : finished
                  ? '审批结论：已通过，流水线继续执行'
                  : `${examineType === 'all' ? '会签' : '或签'}进行中，当前 ${approvedCount}/${approvers.length} 人已提交`
            }
          />

          <div className="approval-dialog__zone">
            <div className="approval-dialog__zone-title">审批留痕</div>
            <div className="approval-dialog__zone-note approval-dialog__zone-note--block">
              每位审批人各填一份，独立留痕、互不覆盖。
            </div>
            {approvers.map((name) => {
              const record = records.find((r) => r.user === name);
              return (
                <div className="approval-dialog__person" key={name}>
                  <div className="approval-dialog__person-head">
                    <span className="approval-dialog__person-name">{name}</span>
                    {record ? (
                      <Tag color={record.conclusion === '同意' ? 'success' : 'error'} bordered={false}>
                        {record.conclusion}
                      </Tag>
                    ) : (
                      <Tag bordered={false}>待审批</Tag>
                    )}
                    <span className="approval-dialog__person-time">{record?.time ?? '—'}</span>
                  </div>
                  {record ? (
                    <div className="approval-dialog__person-body">
                      {fields.map((field) => (
                        <div className="approval-dialog__kv" key={field.id}>
                          <span className="approval-dialog__kv-key">{field.label}</span>
                          <span className="approval-dialog__kv-value">
                            {Array.isArray(record.values[field.name])
                              ? (record.values[field.name] as string[]).join('、') || '—'
                              : typeof record.values[field.name] === 'boolean'
                                ? record.values[field.name]
                                  ? '是'
                                  : '否'
                                : (record.values[field.name] as string) || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="approval-dialog__person-empty">等待该审批人填写</div>
                  )}
                </div>
              );
            })}
          </div>

          <Divider className="approval-dialog__divider" />

          <div className="approval-dialog__zone">
            <div className="approval-dialog__zone-title">
              插件读取到的审批结果
              <span className="approval-dialog__zone-note">
                参数名 = 人工审批组件标识_参数标识；会签场景下字段取最后一位提交审批人的填写内容，
                各审批人的完整填写见上方「审批留痕」
              </span>
            </div>
            <pre className="approval-dialog__json">{JSON.stringify(resultJson, null, 2)}</pre>
          </div>

          <div className="approval-dialog__footer">
            {!finished && !rejected && (
              <Button onClick={() => setPhase('fill')}>模拟下一位审批人填写</Button>
            )}
            <Button type="primary" onClick={onClose}>
              完成
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
