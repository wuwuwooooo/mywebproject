import { useState } from 'react';
import { CaretDownOutlined, InfoCircleOutlined, ThunderboltOutlined } from '@ant-design/icons';
import {
  CREDENTIAL_DEMO_FAILURE,
  CREDENTIAL_DEMO_KEY,
  CREDENTIAL_DEMO_LOG,
  CREDENTIAL_DEMO_RUNTIME,
  CREDENTIAL_DEMO_SCRIPT,
  CREDENTIAL_DEMO_STEPS,
  CREDENTIAL_DEMO_TASK,
  CREDENTIAL_DEMO_TYPE,
} from '../../data/pipelineCredentialDemo';

/**
 * 「凭证在任务中怎么用」的示例块。
 *
 * 表格回答的是「引用怎么写」，但用户真正的疑问通常是「写完之后跑起来是什么样、
 * 会不会把令牌打出来」。所以这里给一段完整任务脚本，配运行时解析对照与三个
 * 解析时机，把「引用 → 解析 → 脱敏」这条链路一次讲透。
 *
 * 刻意不提供复制：示例里的标识是演示值，照抄会在自己环境里解析失败。
 */
export function CredentialDemoPanel() {
  const [open, setOpen] = useState(false);

  return (
    <div className="pipeline-credential-demo">
      <button
        type="button"
        className="pipeline-param-design__fold-head"
        onClick={() => setOpen((cur) => !cur)}
        aria-expanded={open}
      >
        <CaretDownOutlined
          className={`pipeline-param-design__fold-caret${
            open ? ' pipeline-param-design__fold-caret--open' : ''
          }`}
        />
        <span className="pipeline-param-design__fold-title">示例：凭证在一个任务里的用法</span>
        <span className="pipeline-param-design__fold-subtitle">
          以「{CREDENTIAL_DEMO_TASK}」为例，看引用在执行时如何被解析
        </span>
        <span className="pipeline-param-design__fold-action">{open ? '收起' : '展开'}</span>
      </button>

      {open && (
        <div className="pipeline-credential-demo__body">
          <div className="pipeline-credential-demo__meta">
            <span className="pipeline-credential-demo__meta-item">
              示例凭证 <code>{CREDENTIAL_DEMO_KEY}</code>
            </span>
            <span className="pipeline-credential-demo__meta-dot" aria-hidden />
            <span className="pipeline-credential-demo__meta-item">{CREDENTIAL_DEMO_TYPE}</span>
          </div>

          {/* ① 任务脚本：三处引用的真实落点 */}
          <div className="pipeline-credential-demo__block-title">任务脚本</div>
          <pre className="pipeline-credential-demo__code">
            <code>
              {CREDENTIAL_DEMO_SCRIPT.map((line, index) => (
                <span
                  key={index}
                  className={`pipeline-credential-demo__line${
                    line.kind === 'comment' ? ' pipeline-credential-demo__line--comment' : ''
                  }`}
                >
                  {/* 高亮 ${...} 引用，让人一眼看出哪几处是平台解析的 */}
                  {line.text.split(/(\$\{[^}]+\})/g).map((part, partIndex) =>
                    part.startsWith('${') ? (
                      <em key={partIndex} className="pipeline-credential-demo__ref">
                        {part}
                      </em>
                    ) : (
                      <span key={partIndex}>{part}</span>
                    ),
                  )}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>

          {/* ② 运行时对照：引用 vs 实际值 */}
          <div className="pipeline-credential-demo__block-title">执行时被解析成什么</div>
          <div className="pipeline-credential-demo__table">
            {CREDENTIAL_DEMO_RUNTIME.map((row) => (
              <div key={row.ref} className="pipeline-credential-demo__table-row">
                <code className="pipeline-credential-demo__table-ref">{row.ref}</code>
                <span className="pipeline-credential-demo__table-arrow" aria-hidden>
                  →
                </span>
                <div className="pipeline-credential-demo__table-value">
                  <span className="pipeline-credential-demo__table-resolved">{row.resolved}</span>
                  <span className="pipeline-credential-demo__table-note">{row.note}</span>
                </div>
              </div>
            ))}
          </div>

          {/* ③ 三个时机：保存 / 触发 / 执行 */}
          <div className="pipeline-credential-demo__block-title">凭证在三个时机分别发生了什么</div>
          <ol className="pipeline-credential-demo__steps">
            {CREDENTIAL_DEMO_STEPS.map((step) => (
              <li key={step.title} className="pipeline-credential-demo__step">
                <span className="pipeline-credential-demo__step-title">{step.title}</span>
                <span className="pipeline-credential-demo__step-detail">{step.detail}</span>
              </li>
            ))}
          </ol>

          {/* ④ 日志实际长相：用户最担心令牌被打出来，直接给结果 */}
          <div className="pipeline-credential-demo__block-title">运行日志里的样子</div>
          <pre className="pipeline-credential-demo__code pipeline-credential-demo__code--log">
            <code>
              {CREDENTIAL_DEMO_LOG.map((line, index) => (
                <span
                  key={index}
                  className={`pipeline-credential-demo__line${
                    line.kind === 'comment' ? ' pipeline-credential-demo__line--comment' : ''
                  }`}
                >
                  {line.text}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
          <div className="pipeline-credential-demo__callout">
            <InfoCircleOutlined className="pipeline-credential-demo__callout-icon" />
            <span>
              令牌在日志与界面回显中统一显示为 <code>****</code>，复制日志同样拿不到明文。
              若凭证缺失或已停用，任务会在开始前直接失败并给出提示：
              <span className="pipeline-credential-demo__failure">{CREDENTIAL_DEMO_FAILURE}</span>
            </span>
          </div>

          <p className="pipeline-credential-demo__foot">
            <ThunderboltOutlined className="pipeline-credential-demo__foot-icon" />
            示例中的标识与地址仅作演示，实际使用时请换成自己凭证的唯一标识与仓库地址。
          </p>
        </div>
      )}
    </div>
  );
}
