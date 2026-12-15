import { useMemo } from 'react';
import { AutoComplete } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import {
  CREDENTIAL_SCOPE_LABEL,
  CREDENTIAL_TYPE_LABEL,
  credentialExists,
  credentialOwnerText,
  listSelectableCredentials,
  type Credential,
  type CredentialPickScene,
  type CredentialScope,
} from '../../data/mockCredentials';
import type { PipelineGlobalVariable } from '../../data/mockPipelineGlobalVariables';
import {
  formatVariableRef,
  inspectCredentialInput,
  type CredentialInputInspection,
} from '../../utils/pipelineGlobalVariableUtils';

interface CredentialVariableSelectProps {
  /**
   * 输入值。三种形态：
   * - 凭证标识（osc_giteeCodeToken，或旧标识 sitRepo）→ 固定凭证
   * - 参数引用（${{DEPLOY_KEY}}）→ 引用凭证类型参数
   */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /**
   * 候选范围：两个场景都给「空间 / 企业 + 本人个人凭证」。
   * 个人一级只列当前登录人自己的，别人的个人凭证不进任何一处下拉。
   * 默认按编排侧口径，避免任何一处漏传就把别人的个人凭证泄进配置页。
   */
  scene?: CredentialPickScene;
  /**
   * 当前流水线的凭证类型参数。
   * 传了才在下拉里给出「引用参数」一组；不传则只能选凭证（如运行弹窗的覆盖值 ——
   * 那里改的是参数的值本身，不是往任务里写引用）。
   */
  credentialVariables?: PipelineGlobalVariable[];
  /** 允许写参数引用（默认允许；运行弹窗里关闭） */
  allowParamRef?: boolean;
  /**
   * 把某条参数当成「引用」而不是「值」：仅全局参数页需要 ——
   * 那里要能选「这条参数指向哪条凭证」，不涉及参数引用。
   */
  showOnlyCredentials?: boolean;
}

/**
 * 凭证按级别分组、按标识与名称检索的候选项。
 *
 * 分组是必要的：空间 / 企业两级混在一个平铺列表里，用户看到两个都叫「部署密钥」的
 * 条目根本没法判断该选哪个。标识里的命名空间段虽然能区分归属，但对人来说
 * 不如「空间 / 企业 / 个人」这层分组直观，两者一起给。
 */
function buildOptions(
  credentials: Credential[],
  credentialVariables: PipelineGlobalVariable[],
  allowParamRef: boolean,
) {
  const groups: {
    label: string;
    options: { value: string; credential?: Credential; label: React.ReactNode }[];
  }[] = [];

  /* 参数引用排在最前：它是「跨任务共用一份账号」那条更省事的路，值得先被看到 */
  if (allowParamRef && credentialVariables.length > 0) {
    groups.push({
      label: `引用凭证类型参数（${credentialVariables.length}）`,
      options: credentialVariables.map((variable) => ({
        value: formatVariableRef(variable.name),
        label: (
          <span className="credential-var-select__option credential-var-select__option--param">
            <span className="mono credential-var-select__option-ref">
              {formatVariableRef(variable.name)}
            </span>
            <span className="credential-var-select__option-hint">运行时可换</span>
          </span>
        ),
      })),
    });
  }

  /**
   * 分组顺序按「公共 → 个人」：空间、企业是公共凭证，个人一级只列当前登录人
   * 自己的，排在最后。两个场景的候选范围相同，差别在用途而非范围。
   */
  const scopes: CredentialScope[] = ['space', 'enterprise'];
  if (credentials.some((item) => item.scope === 'personal')) scopes.push('personal');

  for (const scope of scopes) {
    const items = credentials
      .filter((item) => item.scope === scope)
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    if (items.length === 0) continue;
    groups.push({
      label: `${CREDENTIAL_SCOPE_LABEL[scope]}（${items.length}）`,
      options: items.map((item) => ({
        value: item.key,
        credential: item,
        label: (
          <span className="credential-var-select__option">
            <span className="mono credential-var-select__option-key">{item.key}</span>
            <span className="credential-var-select__option-name">{item.name}</span>
            <span className="credential-var-select__option-type">
              {CREDENTIAL_TYPE_LABEL[item.type]}
            </span>
          </span>
        ),
      })),
    });
  }

  return groups;
}

/**
 * 选中之后的说明一行 —— 只讲「这一格现在锁住了什么」。
 *
 * 固定凭证与参数引用在界面上的差别只有一句话能说清的地方，就在这里：
 * 选了凭证要让人知道它是固定使用的、运行时换不了；引用了参数要让人知道它运行时能换。
 * 个人凭证额外点一句「别人用不到」——编排侧现在也能选个人凭证了，
 * 不说明的话，编排人会以为选完大家就都能用这条账号。
 */
function describeSelection(inspection: CredentialInputInspection, credential?: Credential): string | undefined {
  if (inspection.kind === 'paramRef' && inspection.variable) {
    const target = inspection.variable.defaultValue.trim();
    const point = target ? `默认指向 ${target}` : '未设默认值';
    return `引用参数 ${inspection.variable.name}（${point}），运行时可以换成执行人自己的凭证`;
  }
  if (inspection.kind === 'credential' && credential) {
    const owner = credentialOwnerText(credential);
    if (credential.scope === 'personal') {
      return `个人凭证 · ${owner} · 只有你本人能维护；这条会写进配置，别人运行到这一步用的仍是它`;
    }
    return `${CREDENTIAL_SCOPE_LABEL[credential.scope]} · ${owner} · 固定使用，运行时不可更换`;
  }
  return undefined;
}

/**
 * 凭证类字段的取值控件（一个控件，三处复用）。
 *
 * 同一个输入框两用：选一条凭证就是「固定凭证」，写参数引用就是「引用凭证类型参数」。
 * 之所以不做模式切换，是因为编排人下手时已经知道要哪一种写法，
 * 再加一组单选按钮只是让他多确认一次自己的意图。
 *
 * 手填要即时反馈：填了个不存在的标识、引用了不存在的参数、引用了非凭证参数，
 * 这里直接说明，而不是等到执行时鉴权失败才发现。
 */
export function CredentialVariableSelect({
  value,
  onChange,
  disabled = false,
  placeholder,
  scene = 'authoring',
  credentialVariables = [],
  allowParamRef = true,
  showOnlyCredentials = false,
}: CredentialVariableSelectProps) {
  const credentials = useMemo(() => listSelectableCredentials(scene), [scene]);
  /**
   * 存在性判定走凭证管理的全量数据，不走本场景候选。
   * 运行侧手填一条当前登录人看不到的个人凭证标识时，它确实存在，只是不属于他 ——
   * 按需求口径不拦，所以不能判成「不存在」。
   */
  const variables = showOnlyCredentials || !allowParamRef ? [] : credentialVariables;
  /**
   * 调用方是否真有这份参数清单。
   *
   * 没传 `credentialVariables` 的调用点（独立演示画布、YAML 反推出的任务）无从知道
   * 流水线定义了哪些参数，此时不能把 `${{X}}` 报成「参数不存在」—— 那是猜的。
   */
  const variablesKnown = showOnlyCredentials || !allowParamRef ? true : credentialVariables.length > 0;
  const inspection = useMemo(
    () => inspectCredentialInput(value, variables, credentialExists, variablesKnown),
    [value, variables, variablesKnown],
  );

  const options = useMemo(
    () => buildOptions(credentials, variables, allowParamRef && !showOnlyCredentials),
    [credentials, variables, allowParamRef, showOnlyCredentials],
  );

  const matched = useMemo(
    () =>
      inspection.kind === 'credential'
        ? credentials.find((item) => item.key === inspection.ref)
        : undefined,
    [credentials, inspection],
  );

  return (
    <div className="credential-var-select">
      <AutoComplete
        value={value}
        disabled={disabled}
        placeholder={
          placeholder ??
          (allowParamRef && !showOnlyCredentials
            ? '选一条凭证，或写参数引用'
            : '选择或填写凭证标识')
        }
        options={options}
        onChange={(next) => onChange(next ?? '')}
        /* 允许清空：把「这次不指定凭证」当成一种明确选择，而不是只能换个值 */
        allowClear={!disabled && value !== ''}
        /**
         * 默认只按 value（标识）过滤，用户按凭证名称搜会搜不到。
         * 名称往往才是他记得住的东西，所以标识、名称、类型、参数名都参与匹配。
         */
        filterOption={(input, option) => {
          const keyword = input.trim().toLowerCase();
          if (!keyword) return true;
          const typed = String((option as { value?: string } | undefined)?.value ?? '');
          const credential = (option as { credential?: Credential } | undefined)?.credential;
          if (typed.toLowerCase().includes(keyword)) return true;
          if (!credential) return false;
          return (
            credential.name.toLowerCase().includes(keyword) ||
            CREDENTIAL_TYPE_LABEL[credential.type].toLowerCase().includes(keyword)
          );
        }}
        className="credential-var-select__control"
      />

      {inspection.error ? (
        <span className="credential-var-select__warn">
          <ExclamationCircleOutlined />
          {inspection.error}
        </span>
      ) : (
        (() => {
          /* 选中后的说明一行：只有「选了 / 引用了」才有内容，空值不解释 */
          const hint = describeSelection(inspection, matched);
          return hint ? <span className="credential-var-select__meta">{hint}</span> : null;
        })()
      )}
    </div>
  );
}
