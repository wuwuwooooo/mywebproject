import { useMemo } from 'react';
import { AutoComplete } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import {
  CREDENTIAL_SCOPES,
  CREDENTIAL_SCOPE_LABEL,
  CREDENTIAL_TYPE_LABEL,
  listCredentials,
  type Credential,
} from '../../data/mockCredentials';

interface CredentialVariableSelectProps {
  /** 凭证标识，如 osc_giteeCodeToken（旧格式标识如 sitRepo 同样有效） */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * 把凭证按级别分组、按标识检索的候选项。
 *
 * 分组是必要的：个人 / 空间 / 企业三级凭证混在一个平铺列表里，
 * 用户看到两个都叫「部署密钥」的条目根本没法判断该选哪个。
 * 标识里的命名空间段（个人=用户名，空间=空间标识，企业=企业标识）
 * 虽然能区分归属，但对人来说不如「个人 / 空间 / 企业」这层分组直观，两者一起给。
 */
function buildOptions(credentials: Credential[]) {
  return CREDENTIAL_SCOPES.map((scope) => {
    const items = credentials
      .filter((item) => item.scope === scope)
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    if (items.length === 0) return null;
    return {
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
    };
  }).filter((group): group is NonNullable<typeof group> => group !== null);
}

/**
 * 凭证类参数的取值控件。
 *
 * 允许「选已有凭证」也允许「手填标识」，因为标识可能在别的空间刚建好还没刷新出来，
 * 强制只能选会把这种情况堵死。但手填要有即时反馈：填了个不存在的标识，
 * 这里直接标红说明，而不是等到执行时鉴权失败才发现。
 */
export function CredentialVariableSelect({
  value,
  onChange,
  disabled = false,
  placeholder = '选择或填写凭证标识',
}: CredentialVariableSelectProps) {
  const credentials = useMemo(() => listCredentials(), []);
  const options = useMemo(() => buildOptions(credentials), [credentials]);

  /** 当前值命中的凭证；手填了不存在的标识时为 undefined */
  const matched = useMemo(
    () => credentials.find((item) => item.key === value.trim()),
    [credentials, value],
  );

  const typedButMissing = value.trim() !== '' && !matched;

  return (
    <div className="credential-var-select">
      <AutoComplete
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        options={options}
        onChange={(next) => onChange(next ?? '')}
        /* 允许清空：把「这次不指定凭证」当成一种明确选择，而不是只能换个值 */
        allowClear={!disabled}
        /**
         * 默认只按 value（标识）过滤，用户按凭证名称搜会搜不到。
         * 名称往往才是他记得住的东西，所以标识、名称、类型三者都参与匹配。
         */
        filterOption={(input, option) => {
          const keyword = input.trim().toLowerCase();
          if (!keyword) return true;
          const credential = (option as { credential?: Credential } | undefined)?.credential;
          if (!credential) return false;
          return (
            credential.key.toLowerCase().includes(keyword) ||
            credential.name.toLowerCase().includes(keyword) ||
            CREDENTIAL_TYPE_LABEL[credential.type].toLowerCase().includes(keyword)
          );
        }}
        className="credential-var-select__control"
      />

      {/*
       * 只留「填错了」这一种提示。
       * 选中后下拉里本来就显示标识与名称，选完再复述一遍「空间凭证 · 某某 · SSH 私钥」
       * 属于同一信息说两遍，白占一行高度；未选择时也不算错，不必用灰字提醒。
       */}
      {typedButMissing && (
        <span className="credential-var-select__warn">
          <ExclamationCircleOutlined />
          凭证管理中没有这个标识，请检查拼写或先创建
        </span>
      )}
    </div>
  );
}
