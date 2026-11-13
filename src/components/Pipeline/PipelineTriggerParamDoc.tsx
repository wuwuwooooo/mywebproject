import { useState } from 'react';
import { CaretDownOutlined, InfoCircleOutlined } from '@ant-design/icons';
import {
  PIPELINE_TRIGGER_ALIAS_ROWS,
  PIPELINE_TRIGGER_DEMO_ROWS,
  PIPELINE_TRIGGER_EVENT_VALUES,
  PIPELINE_TRIGGER_SOURCE_VALUES,
} from '../../data/mockPipelineGlobalVariables';

/** 任务脚本示例：行数组，逐行渲染以保留缩进 */
const TRIGGER_SCRIPT_LINES = [
  '# 只有自动触发进来的运行才产出制品',
  'case "${AGILE_TRIGGER_MODE}" in',
  '  AUTO)',
  '    # 自动触发内部再看事件：合并请求只做校验，代码提交才发布',
  '    case "${AGILE_TRIGGER_EVENT}" in',
  '      CREATE_UPDATE_PR)',
  '        ./build.sh --verify',
  '        ;;',
  '      CODE_COMMIT)',
  '        ./build.sh && ./upload.sh',
  '        ;;',
  '      *)',
  '        ./build.sh',
  '        ;;',
  '    esac',
  '    ;;',
  '  MANUAL | WEBHOOK)',
  '    ./build.sh',
  '    ;;',
  '  *)',
  '    echo "skip: ${AGILE_TRIGGER_MODE}"',
  '    ;;',
  'esac',
];

/**
 * 「触发方式 / 触发事件」两条系统参数的取值说明。
 *
 * 单独抽成一块，是因为这两条参数与其余系统参数不是一个物种：
 * 别的参数是「这次构建的某个事实」（分支、提交、构建号），看一眼就知道怎么用；
 * 这两条是「枚举」，用户真正要查的是「有哪些取值、我该判断哪一个」。
 * 塞进同一张表里只会让枚举值无处安放，所以主表里各给一行，
 * 取值清单、各触发链路的实际取值、脚本里怎么用、外部平台怎么对应，都放在这里。
 */
export function PipelineTriggerParamDoc() {
  const [open, setOpen] = useState(false);
  const [aliasOpen, setAliasOpen] = useState(false);

  return (
    <div className="pipeline-trigger-doc">
      <div className="pipeline-param-design__subhead">
        <span className="pipeline-param-design__subhead-title">
          <code>AGILE_TRIGGER_MODE</code>：触发方式
        </span>
        <span className="pipeline-param-design__subhead-note">
          判断「这次是谁把我叫起来的」用这一条，四类入口各对应一个取值
        </span>
      </div>
      <div className="pipeline-param-design__table">
        <div className="pipeline-param-design__table-row pipeline-param-design__table-row--head pipeline-param-design__table-row--trigger-value">
          <span>取值</span>
          <span>触发方式</span>
          <span>说明</span>
        </div>
        {PIPELINE_TRIGGER_SOURCE_VALUES.map((item) => (
          <div
            key={item.value}
            className="pipeline-param-design__table-row pipeline-param-design__table-row--trigger-value"
          >
            <span className="mono pipeline-param-design__cell-name">{item.value}</span>
            <span className="pipeline-trigger-doc__label">{item.label}</span>
            <span className="pipeline-param-design__cell-desc">{item.description}</span>
          </div>
        ))}
      </div>
      <p className="pipeline-param-design__hint">
        触发方式由平台在启动构建时写入，运行期间不可改。判断「某个入口才做的事」请一律用这条参数，
        不要用触发人、提交信息去反推入口。
      </p>

      <div className="pipeline-param-design__subhead">
        <span className="pipeline-param-design__subhead-title">
          <code>AGILE_TRIGGER_EVENT</code>：触发事件
        </span>
        <span className="pipeline-param-design__subhead-note">
          自动触发内部的细分，需要区分提交、PR、标签、上游跑完时用这一条
        </span>
      </div>
      <div className="pipeline-param-design__table">
        <div className="pipeline-param-design__table-row pipeline-param-design__table-row--head pipeline-param-design__table-row--trigger-event">
          <span>取值</span>
          <span>事件</span>
          <span>出自哪类源</span>
          <span>说明</span>
        </div>
        {PIPELINE_TRIGGER_EVENT_VALUES.map((item) => (
          <div
            key={item.value}
            className="pipeline-param-design__table-row pipeline-param-design__table-row--trigger-event"
          >
            <span className="mono pipeline-param-design__cell-name">{item.value}</span>
            <span className="pipeline-trigger-doc__label">{item.label}</span>
            <span className="pipeline-trigger-doc__label">{item.sourceLabel}</span>
            <span className="pipeline-param-design__cell-desc">{item.description}</span>
          </div>
        ))}
      </div>
      <p className="pipeline-param-design__hint">
        事件取值与流水线源里可勾选的触发事件一一对应，勾了哪个事件才会出现对应取值。
        上游流水线跑完属于「上游流水线完成」，在流水线源上配置，不是独立触发方式 ——
        它的 <code>AGILE_TRIGGER_MODE</code> 同样是 <code>AUTO</code>。
        非自动触发的方式不经过源，这一条为空，判断时只取 <code>AGILE_TRIGGER_MODE</code> 即可。
      </p>

      <button
        type="button"
        className="pipeline-param-design__fold-head pipeline-trigger-doc__fold-head"
        onClick={() => setOpen((cur) => !cur)}
        aria-expanded={open}
      >
        <CaretDownOutlined
          className={`pipeline-param-design__fold-caret${
            open ? ' pipeline-param-design__fold-caret--open' : ''
          }`}
        />
        <span className="pipeline-param-design__fold-title">示例：不同触发链路下的实际取值</span>
        <span className="pipeline-param-design__fold-subtitle">
          同样一条流水线，从不同入口进来这几条参数长什么样
        </span>
        <span className="pipeline-param-design__fold-action">{open ? '收起' : '展开'}</span>
      </button>

      {open && (
        <div className="pipeline-trigger-doc__body">
          <div className="pipeline-param-design__table">
            <div className="pipeline-param-design__table-row pipeline-param-design__table-row--head pipeline-param-design__table-row--trigger-demo">
              <span>触发链路</span>
              <span>AGILE_TRIGGER_MODE</span>
              <span>AGILE_TRIGGER_EVENT</span>
              <span>AGILE_TRIGGER_USER</span>
            </div>
            {PIPELINE_TRIGGER_DEMO_ROWS.map((row) => (
              <div
                key={`${row.mode}-${row.event}-${row.scenario}`}
                className="pipeline-param-design__table-row pipeline-param-design__table-row--trigger-demo"
              >
                <span className="pipeline-param-design__cell-desc">{row.scenario}</span>
                <span className="mono pipeline-param-design__cell-name">{row.mode}</span>
                <span className="mono pipeline-param-design__cell-name">{row.event}</span>
                <span className="pipeline-param-design__cell-example">{row.triggerUser}</span>
              </div>
            ))}
          </div>

          <div className="pipeline-trigger-doc__block-title">在任务里判断触发方式</div>
          <pre className="pipeline-trigger-doc__code">
            <code>
              {TRIGGER_SCRIPT_LINES.map((line, index) => (
                <span
                  key={index}
                  className={`pipeline-trigger-doc__line${
                    line.startsWith('#') ? ' pipeline-trigger-doc__line--comment' : ''
                  }`}
                >
                  {line}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>

          <div className="pipeline-trigger-doc__callout">
            <InfoCircleOutlined className="pipeline-trigger-doc__callout-icon" />
            <span>
              <code>AGILE_TRIGGER_MODE</code> 只有 4 个取值，适合直接做 case 分支；
              同一份提交从「自动触发」与「手动运行」进来，提交号相同但触发方式不同 ——
              要按入口分支逻辑，就判断触发方式，别判断提交号。
              取值统一是大写常量（<code>CODE_COMMIT</code> 这类），脚本里按原样比较，不需要转大小写。
            </span>
          </div>
        </div>
      )}

      <button
        type="button"
        className="pipeline-param-design__fold-head pipeline-trigger-doc__fold-head"
        onClick={() => setAliasOpen((cur) => !cur)}
        aria-expanded={aliasOpen}
      >
        <CaretDownOutlined
          className={`pipeline-param-design__fold-caret${
            aliasOpen ? ' pipeline-param-design__fold-caret--open' : ''
          }`}
        />
        <span className="pipeline-param-design__fold-title">其他平台的触发方式怎么对应过来</span>
        <span className="pipeline-param-design__fold-subtitle">
          从别的 CI 平台迁移过来时，原来脚本里判断的取值该换成什么
        </span>
        <span className="pipeline-param-design__fold-action">{aliasOpen ? '收起' : '展开'}</span>
      </button>

      {aliasOpen && (
        <div className="pipeline-trigger-doc__body">
          <div className="pipeline-param-design__table">
            <div className="pipeline-param-design__table-row pipeline-param-design__table-row--head pipeline-param-design__table-row--trigger-alias">
              <span>原取值</span>
              <span>本平台</span>
              <span>说明</span>
            </div>
            {PIPELINE_TRIGGER_ALIAS_ROWS.map((row) => (
              <div
                key={row.alias}
                className="pipeline-param-design__table-row pipeline-param-design__table-row--trigger-alias"
              >
                <span className="mono pipeline-param-design__cell-name">{row.alias}</span>
                <span className="mono pipeline-param-design__cell-name pipeline-trigger-doc__alias-mode">
                  {row.mode}
                </span>
                <span className="pipeline-param-design__cell-desc">{row.note}</span>
              </div>
            ))}
          </div>
          <p className="pipeline-param-design__hint">
            标 <code>—</code> 的方式本平台没有对应入口，迁移时需要改成等价做法或去掉这段判断，
            否则那段分支永远不会命中。
          </p>
        </div>
      )}
    </div>
  );
}
