import { useEffect, useMemo, useState } from 'react';
import { Input, Modal, Select, Switch, Tooltip } from 'antd';
import {
  CaretRightOutlined,
  LockOutlined,
  QuestionCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { PipelineItem } from '../../data/mockPipelines';
import type { PipelineGlobalVariable } from '../../data/mockPipelineGlobalVariables';
import { PIPELINE_SOURCE_KIND_META, type PipelineSource } from '../../data/mockPipelineSources';
import {
  buildRunSourcesFromPanel,
  COMMIT_PAGE_SIZE,
  createInitialSelection,
  getPipelineRunSources,
  getPrimaryOptions,
  getRunPickMethods,
  RUN_PICK_METHOD_LABELS,
  type RunPickMethod,
  type RunSourceConfig,
  type RunSourceOption,
  type RunSourceSelection,
} from '../../data/mockPipelineRunSources';
import {
  isCredentialVariableType,
  isSelectVariableType,
  parseMultiSelectDefaultValue,
  resolveVariableOptions,
  stringifyMultiSelectDefaultValue,
} from '../../utils/pipelineGlobalVariableUtils';
import { CredentialVariableSelect } from './CredentialVariableSelect';
import { credentialExists } from '../../data/mockCredentials';
import { SOURCE_ICONS } from './pipelineSourceIcons';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

/** 运行确认后回传的结果：源物料选择 + 参数覆盖值 */
export interface RunConfirmPayload {
  /** 每个源选中的物料与是否集成 */
  sources: RunSourceSelection[];
  overrides: Record<string, string>;
}

interface PipelineRunModalProps {
  open: boolean;
  pipeline?: PipelineItem;
  /**
   * 覆盖流水线记录里的源清单。
   *
   * 配置页上刚改完源还没保存，点「保存并运行」时 pipeline 上挂的还是旧 YAML，
   * 从 pipeline 反推源会把新加的源吞掉。这里允许直接传当前编辑态的源，
   * 表单里的源优先于记录里的源。
   */
  sourceOverride?: PipelineSource[];
  onCancel: () => void;
  /** 确认执行：回传源物料选择与运行参数覆盖值 */
  onConfirm: (payload: RunConfirmPayload) => void;
}

/**
 * 运行弹窗里可覆盖的参数。
 *
 * 凭证类型参数一律进这份清单，不看「运行参数」开关 ——
 * 凭证参数的默认值只是「这条流水线默认用哪个账号」，执行人换成自己的账号
 * 是它存在的意义；若还要编排人先勾一次开关才能换，这个能力等于默认关着。
 */
function getRuntimeVariables(pipeline?: PipelineItem): PipelineGlobalVariable[] {
  if (!pipeline?.globalVariables) return [];
  return pipeline.globalVariables.filter(
    (item) => item.runtimeParam || isCredentialVariableType(item.type),
  );
}

/** 源卡片上的类型标签文案：交付源再细分产品 / 服务 */
function sourceKindLabel(source: RunSourceConfig): string {
  if (source.kind === 'delivery') return source.subKindLabel ?? '集成交付';
  return PIPELINE_SOURCE_KIND_META[source.kind].label;
}

/**
 * 一个候选物料在下拉里的呈现。
 *
 * 两段式：主行 `名字 · 补充信息 · 更新时间`，顺序固定；带提交说明的（代码提交）
 * 在下面再占一行 —— 一串短哈希在没有说明时根本没法互相比较，
 * 但说明塞进同一行会把右对齐的时间挤开，所以让它单独一行。
 */
function renderRunOption(item: RunSourceOption) {
  return (
    <span
      className={
        item.message
          ? 'pipeline-run-sources__option pipeline-run-sources__option--commit'
          : 'pipeline-run-sources__option'
      }
    >
      <span className="pipeline-run-sources__option-main">
        <span className="pipeline-run-sources__option-label mono" title={item.label}>
          {item.label}
        </span>
        {item.meta && <span className="pipeline-run-sources__option-meta">{item.meta}</span>}
        {item.updatedAt && (
          <span className="pipeline-run-sources__option-time">{item.updatedAt}</span>
        )}
      </span>
      {item.message && (
        <span className="pipeline-run-sources__option-message" title={item.message}>
          {item.message}
        </span>
      )}
    </span>
  );
}

/**
 * 候选项的 Ant 选项配置。
 *
 * `label` 只给名字、富信息走 `optionRender`：
 * 选中之后收起的那一格宽度只有 200px 上下，塞进「提交人 + 时间」会把名字挤成省略号，
 * 而用户在这一格里只需要确认自己选了什么。完整信息留在展开的下拉里。
 */
function runOptionConfig(item: RunSourceOption) {
  return {
    value: item.value,
    label: item.label,
    /** 供 optionRender / 搜索使用，非 Ant 的正式字段，靠 BaseOptionType 的索引签名带过去 */
    runOption: item,
    /* 提交说明也进检索词：记住的是「那条改超时的提交」，不是哈希 */
    title: [item.label, item.meta, item.message, item.updatedAt].filter(Boolean).join(' · '),
  };
}

export function PipelineRunModal({
  open,
  pipeline,
  sourceOverride,
  onCancel,
  onConfirm,
}: PipelineRunModalProps) {
  const runtimeVariables = useMemo(() => getRuntimeVariables(pipeline), [pipeline]);
  const sources = useMemo(
    () => (sourceOverride ? buildRunSourcesFromPanel(sourceOverride, pipeline) : getPipelineRunSources(pipeline)),
    [pipeline, sourceOverride],
  );
  /** 本次运行的覆盖值，初始化取参数默认值 */
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  /** 每个源的物料选择 */
  const [selections, setSelections] = useState<Record<string, RunSourceSelection>>({});
  /** 两个分区默认可折叠展开，内容多时可以分别收起 */
  const [sourcesExpanded, setSourcesExpanded] = useState(true);
  const [paramsExpanded, setParamsExpanded] = useState(true);
  /**
   * 每个物料下拉已加载的条数（键 = 源 id + 方式 + 前置项）。
   *
   * 提交历史动辄上千条，一次全渲染既慢也没人翻到底；先给最近 20 条，滚到底再续一批。
   * 换分支要按新分支重新从 20 条起算，所以键里必须带前置项。
   */
  const [loadedCounts, setLoadedCounts] = useState<Record<string, number>>({});
  /**
   * 各物料下拉当前的检索词。
   *
   * 检索必须扫全量，不能只扫已加载的那 20 条 —— 用户记的是「那条改超时的提交」，
   * 而它很可能排在 20 名之外，只扫首屏会让人以为这条提交不存在。
   */
  const [searchTerms, setSearchTerms] = useState<Record<string, string>>({});

  // 依赖参数签名字符串而非对象引用：父级每次渲染都会新建 pipeline 对象，
  // 若直接依赖数组会让 effect 反复重置用户已填写的覆盖值。
  const runtimeSignature = runtimeVariables
    .map((item) => `${item.id}:${item.encrypted ? 1 : 0}:${item.defaultValue}`)
    .join('|');
  /** 源清单也按签名判等：切换流水线时才重算，同一条流水线重开保留不了选择 */
  const sourceSignature = sources.map((item) => `${item.id}:${item.kind}`).join('|');

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, string> = {};
    runtimeVariables.forEach((item) => {
      // 加密参数不回显明文，留空表示沿用已存储的密文
      initial[item.id] = item.encrypted ? '' : item.defaultValue;
    });
    setOverrides(initial);

    const initSelections: Record<string, RunSourceSelection> = {};
    sources.forEach((source) => {
      initSelections[source.id] = createInitialSelection(source);
    });
    setSelections(initSelections);
    /* 每次重新打开都回到全展开：上一次是为看清某一段而收起的，不该带到下一次 */
    setSourcesExpanded(true);
    setParamsExpanded(true);
    setLoadedCounts({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, runtimeSignature, sourceSignature]);

  const setValue = (id: string, value: string) => {
    setOverrides((prev) => ({ ...prev, [id]: value }));
  };

  const patchSelection = (sourceId: string, next: Partial<RunSourceSelection>) => {
    setSelections((prev) => ({
      ...prev,
      [sourceId]: { ...prev[sourceId], ...next },
    }));
  };

  /** 切换选取方式：前置项与物料都要重算，旧值在新方式下不成立 */
  const changeMethod = (source: RunSourceConfig, method: RunPickMethod) => {
    const data = source.methodData[method];
    const secondary = data?.secondaryOptions?.[0]?.value;
    patchSelection(source.id, {
      method,
      secondary,
      /* 落到下拉里的第一项（最新的一条提交 / 排在最前的那个构建号） */
      primary: getPrimaryOptions(data, secondary)[0]?.value,
    });
  };

  /** 切换前置项（分支 / 变更 / 镜像仓库）：物料落到该项的第一个候选 */
  const changeSecondary = (source: RunSourceConfig, secondary: string) => {
    const data = source.methodData[selections[source.id]?.method];
    patchSelection(source.id, {
      secondary,
      primary: getPrimaryOptions(data, secondary)[0]?.value,
    });
  };

  /* ── 集成情况汇总：未集成的源会让哪些任务跳过 ── */
  const integratedCount = sources.filter((s) => selections[s.id]?.integrated).length;
  const skippedSources = sources.filter((s) => selections[s.id] && !selections[s.id].integrated);
  /** 去重后的任务名：多个源可能驱动同一个任务，重复列出来只会让汇总变长 */
  const skippedJobs = [...new Set(skippedSources.flatMap((s) => s.affectedJobs))];

  /** 已集成但没选出物料的源：不允许触发，否则等于拿默认值偷偷跑一版 */
  const missingMaterial = sources.filter(
    (s) => selections[s.id]?.integrated && !selections[s.id]?.primary,
  );

  /** 其中「压根没有候选」的那些：这类选不出来，只能关掉集成，提示语要说清区别 */
  const missingMaterialNoCandidate = missingMaterial.filter(
    (s) => getPrimaryOptions(s.methodData[selections[s.id]?.method], selections[s.id]?.secondary)
      .length === 0,
  );

  /** 一个源都没集成时没有执行意义 */
  const noIntegratedSource = sources.length > 0 && integratedCount === 0;

  /** 必填参数不能留空（加密参数留空可沿用已存密文，不算缺失） */
  const missingRequired = runtimeVariables.filter(
    (item) => item.required && !item.encrypted && !(overrides[item.id] ?? '').trim(),
  );

  /**
   * 凭证参数取到的凭证已经不在了（被删掉、或标识被改过）。
   *
   * 这一条必须拦在运行前，而不是等任务跑到一半鉴权失败 ——
   * 一次白跑的代价远大于让执行人在弹窗里换一条。判的是「有没有这条凭证」，
   * 不判「这条凭证归谁」：身份问题属于执行期，见方案边界。
   */
  const missingCredential = runtimeVariables.filter((item) => {
    if (!isCredentialVariableType(item.type)) return false;
    const value = (overrides[item.id] ?? '').trim();
    if (!value) return false;
    return !credentialExists(value);
  });

  const renderField = (variable: PipelineGlobalVariable) => {
    const value = overrides[variable.id] ?? '';
    /* 占位文案一律压到一个短语：默认值已经填在框里，不需要再解释一遍 */
    const encryptedHint = variable.encrypted ? '留空沿用已保存的密文' : undefined;

    /*
     * 凭证参数：执行时换一条凭证，同样是选而不是填明文。
     *
     * 候选给空间 / 企业再加本人个人凭证 —— 与编排侧一致，别人的个人凭证
     * 两个场景都看不到。换成本人个人凭证这件事只发生在这一次运行里，
     * 不回写参数默认值，下次运行仍回填原默认值。
     */
    if (isCredentialVariableType(variable.type)) {
      return (
        <CredentialVariableSelect
          value={value}
          placeholder="选择凭证"
          scene="runtime"
          allowParamRef={false}
          onChange={(next) => setValue(variable.id, next)}
        />
      );
    }

    if (isSelectVariableType(variable.type)) {
      const options = resolveVariableOptions(variable).map((opt) => ({
        value: opt.value,
        label: opt.label || opt.value,
      }));

      if (variable.type === 'multiSelect') {
        return (
          <Select
            mode="multiple"
            allowClear
            placeholder="使用默认值"
            options={options}
            value={parseMultiSelectDefaultValue(value)}
            onChange={(vals) => setValue(variable.id, stringifyMultiSelectDefaultValue(vals))}
            maxTagCount="responsive"
          />
        );
      }

      return (
        <Select
          allowClear
          placeholder="使用默认值"
          options={options}
          value={value || undefined}
          onChange={(val) => setValue(variable.id, val ?? '')}
        />
      );
    }

    return (
      <Input
        value={value}
        placeholder={encryptedHint ?? '使用默认值'}
        onChange={(e) => setValue(variable.id, e.target.value)}
      />
    );
  };

  /**
   * 一个源的物料选择区。
   *
   * 三层控件按「方式 → 前置项 → 具体物料」左到右排列，同一套渲染覆盖全部源类型：
   * 代码源是「分支/提交 · 分支 · 提交」，Gerrit 换成「变更 · 补丁集」，
   * 制品源是「镜像 · 镜像仓库 · Tag」，流水线源只有一层「上游构建」。
   */
  const renderSourceMaterial = (source: RunSourceConfig) => {
    const selection = selections[source.id];
    if (!selection) return null;
    const methods = getRunPickMethods(source);
    const data = source.methodData[selection.method];
    const secondaryOptions = data?.secondaryOptions ?? [];
    const allPrimaryOptions = getPrimaryOptions(data, selection.secondary);
    const disabled = !selection.integrated;
    /*
     * 滚动加载：先把候选切成「已加载 / 还有更多」两段。
     * 已选中项必须始终落在可见列表里 —— 选了第 200 条再切走又切回来，
     * 若选中项被裁掉，那一格会退回显示成空值。
     */
    const loadKey = `${source.id}|${selection.method}|${selection.secondary ?? ''}`;
    const selectedIndex = allPrimaryOptions.findIndex((item) => item.value === selection.primary);
    const loadedCount = Math.max(
      loadedCounts[loadKey] ?? COMMIT_PAGE_SIZE,
      selectedIndex + 1,
      COMMIT_PAGE_SIZE,
    );
    /*
     * 检索词非空时换一套候选：从**全量**里筛，不受「已加载 20 条」的限制。
     * 否则用户搜「超时」只会命中首屏那几条，会误判成这条提交不存在。
     */
    const searchTerm = (searchTerms[loadKey] ?? '').trim().toLowerCase();
    const filteredOptions = searchTerm
      ? allPrimaryOptions.filter((item) =>
          [item.label, item.meta, item.message, item.updatedAt]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(searchTerm),
        )
      : undefined;
    const primaryOptions = filteredOptions ?? allPrimaryOptions.slice(0, loadedCount);
    const hasMoreOptions = filteredOptions ? false : allPrimaryOptions.length > primaryOptions.length;

    /*
     * 滚到距底一屏时续下一批。
     *
     * 阈值取「离底还有一屏」而不是「到底」：等真到底再加载，用户会先看到一段空白，
     * 等一下才冒出内容，像卡住了。上限按候选总数封顶，避免继续往下滚时反复触发。
     */
    const handlePrimaryScroll: React.UIEventHandler<HTMLDivElement> = (event) => {
      if (!hasMoreOptions) return;
      const list = event.currentTarget;
      if (list.scrollTop + list.clientHeight < list.scrollHeight - 120) return;
      setLoadedCounts((prev) => ({
        ...prev,
        [loadKey]: Math.min(allPrimaryOptions.length, loadedCount + COMMIT_PAGE_SIZE),
      }));
    };

    return (
      <div className="pipeline-run-sources__material">
        <div className="pipeline-run-sources__controls">
          {/*
            方式只有一种时不给下拉，但必须写出这是哪一种物料 ——
            流水线源只有「上游构建」、交付源只有产品 / 服务版本，
            不给这一行标签，用户看到的就是一个没有说明的下拉框。

            只有一种方式时，这一格同时承担下面物料下拉的标签，因此下拉的
            placeholder 不再重复写同一个词（见下方 primaryLabel 的取值）。
          */}
          {methods.length > 1 ? (
            <Select
              value={selection.method}
              disabled={disabled}
              options={methods.map((method) => ({
                value: method,
                label: RUN_PICK_METHOD_LABELS[method],
              }))}
              onChange={(method) => changeMethod(source, method as RunPickMethod)}
              className="pipeline-run-sources__control pipeline-run-sources__control--method"
              popupMatchSelectWidth={false}
            />
          ) : (
            methods.length === 1 && (
              <span className="pipeline-run-sources__method-label">
                {RUN_PICK_METHOD_LABELS[methods[0]]}
              </span>
            )
          )}

          {secondaryOptions.length > 0 && (
            <Select
              value={selection.secondary}
              disabled={disabled}
              showSearch
              placeholder={data?.secondaryLabel}
              options={secondaryOptions.map((item) => ({
                value: item.value,
                label: item.label,
                title: [item.label, item.meta].filter(Boolean).join(' · '),
              }))}
              onChange={(value) => changeSecondary(source, value)}
              className="pipeline-run-sources__control pipeline-run-sources__control--secondary"
              popupMatchSelectWidth={false}
            />
          )}

          <Select
            value={selection.primary}
            disabled={disabled || primaryOptions.length === 0}
            /* 已集成却没选出物料：直接把这一格标红，不必再写一段话解释 */
            status={!disabled && !selection.primary ? 'error' : undefined}
            showSearch
            /*
             * 只有一种方式时，左边那一格已经写了「上游构建 / 产品版本」，
             * 这里不再重复同一个词，占位改用「请选择」。
             */
            placeholder={
              primaryOptions.length === 0
                ? '暂无可选物料'
                : methods.length === 1
                  ? '请选择'
                  : data?.primaryLabel
            }
            options={primaryOptions.map((item) => runOptionConfig(item))}
            optionRender={(option) => {
              const item = option.data?.runOption as RunSourceOption | undefined;
              return item ? renderRunOption(item) : option.label;
            }}
            onChange={(value) => patchSelection(source.id, { primary: value })}
            /* 检索扫全量候选，不限于已加载的那一屏（见 filteredOptions 的注释） */
            onSearch={(term) => setSearchTerms((prev) => ({ ...prev, [loadKey]: term }))}
            /* 下拉关掉时把检索词清掉，否则下次打开会莫名只剩上次搜出来的那几条 */
            onOpenChange={(nextOpen) => {
              if (!nextOpen) setSearchTerms((prev) => ({ ...prev, [loadKey]: '' }));
            }}
            filterOption={false}
            /*
             * 关掉虚拟滚动：一条候选是两行（哈希行 + 说明行），而虚拟列表按固定行高估算，
             * 行高一错，滚动位置和「是否到底」的判定都会漂。候选每批最多 20 条，DOM 撑得住。
             */
            virtual={false}
            /* 候选是两行一条，默认 256px 只露得下五六条，放到 360 才像一份能翻的列表 */
            listHeight={360}
            /* 弹层按内容宽：物料选项带补充信息与时间，跟着控件那 200px 走会把时间压没 */
            popupMatchSelectWidth={false}
            /*
             * 滚到距底一屏时续下一批。
             *
             * 阈值取「离底还有一屏」而不是「到底」：等真到底再加载，用户会先看到一段空白，
             * 再等一下才冒出内容，像卡住了。
             */
            onPopupScroll={handlePrimaryScroll}
            /* 下拉底部固定一行落点：不写这句，用户会以为分支只有这 20 条 */
            popupRender={(menu) =>
              hasMoreOptions ? (
                <div>
                  {menu}
                  <div className="pipeline-run-sources__more">
                    继续下滑加载更早的提交
                  </div>
                </div>
              ) : (
                menu
              )
            }
            className="pipeline-run-sources__control pipeline-run-sources__control--primary"
          />
        </div>

        {/*
          异常提示放在控件行之外的下一行：控件行已固定不折行，
          它若还在里面，要么把主物料挤窄、要么把整行撑出横向滚动。
        */}
        {!disabled && primaryOptions.length === 0 && data?.emptyHint && (
          <span className="pipeline-run-sources__warn">
            <WarningOutlined /> {data.emptyHint}
          </span>
        )}
      </div>
    );
  };

  /**
   * 「本次用默认值」的那批：与 `runtimeVariables` 互补，保证两处加起来正好是全量参数。
   * 凭证参数不算在里面 —— 它一定出现在上面，不管有没有勾运行参数。
   */
  const fixedVariables = (pipeline?.globalVariables ?? []).filter(
    (item) => !item.runtimeParam && !isCredentialVariableType(item.type),
  );

  return (
    <Modal
      open={open}
      /* 标题只留「手动运行 + 名字」：触发方式是这一屏的前提，不算需要强调的信息 */
      title={`手动运行 ${pipeline?.name ?? ''}`}
      centered
      width={MODAL_WIDTH.complexForm}
      okText="开始运行"
      cancelText="取消"
      onCancel={onCancel}
      onOk={() => {
        onConfirm({
          sources: sources
            .map((source) => selections[source.id])
            .filter((item): item is RunSourceSelection => Boolean(item)),
          /*
           * 只回传与默认值不同的那些参数。
           * 初始值铺满了默认值，若整表回传，「覆盖 N 项参数」会把没动过的参数也算进去。
           * 下拉留空表示「沿用默认值」，因此清空不算覆盖；加密参数留空表示沿用已存密文。
           */
          overrides: runtimeVariables.reduce<Record<string, string>>((acc, item) => {
            const value = overrides[item.id] ?? '';
            if (item.encrypted) {
              if (value.trim()) acc[item.id] = value;
            } else if (value.trim() && value !== item.defaultValue) {
              acc[item.id] = value;
            }
            return acc;
          }, {}),
        });
      }}
      okButtonProps={{
        disabled:
          missingRequired.length > 0 ||
          missingMaterial.length > 0 ||
          noIntegratedSource ||
          missingCredential.length > 0,
      }}
      destroyOnHidden
      className="pipeline-run-modal pipeline-run-sources-modal"
    >
      <div className="pipeline-run-modal__body">
        {/* ── 一、源物料 ── */}
        <section className="pipeline-run-modal__section">
          <button
            type="button"
            className="pipeline-run-modal__section-head"
            aria-expanded={sourcesExpanded}
            onClick={() => setSourcesExpanded((prev) => !prev)}
          >
            <CaretRightOutlined
              className={
                sourcesExpanded
                  ? 'pipeline-run-modal__caret pipeline-run-modal__caret--open'
                  : 'pipeline-run-modal__caret'
              }
            />
            <span className="pipeline-run-modal__section-title">源物料</span>
            <span className="pipeline-run-modal__section-count">{sources.length}</span>
            {skippedSources.length > 0 && (
              <span className="pipeline-run-modal__section-flag">
                {skippedSources.length} 个不集成
              </span>
            )}
            {!sourcesExpanded && missingMaterial.length > 0 && (
              <span className="pipeline-run-modal__section-flag">
                {missingMaterial.length} 个未选物料
              </span>
            )}
          </button>

          {sourcesExpanded &&
            (sources.length === 0 ? (
              <p className="pipeline-run-modal__empty">
                这条流水线没有配置源，将不消费物料直接执行。
              </p>
            ) : (
              <>
                <div className="pipeline-run-sources">
                  {/*
                    「集成」是全页唯一一个光看控件猜不到后果的开关：能猜出是「参不参与」，
                    但猜不出关掉之后任务是**跳过**还是拿默认值凑合跑 —— 后者恰恰是最坏的结果。
                    因此在这一列上方常驻一行淡字，把语义和后果一次说完，不靠开关自己解释。
                  */}
                  <p className="pipeline-run-sources__note">
                    开启集成的源参与本次执行，消费上面选定的物料；关掉的源不参与，依赖它的任务直接跳过，不会改用默认值。
                  </p>
                  <div className="pipeline-run-sources__head">
                    <span>源</span>
                    <span>物料</span>
                    <span>集成</span>
                  </div>
                  <div className="pipeline-run-sources__grid">
                    {sources.map((source) => {
                      const selection = selections[source.id];
                      const off = selection ? !selection.integrated : false;
                      return (
                        <div
                          key={source.id}
                          className={
                            off
                              ? 'pipeline-run-sources__grid-row pipeline-run-sources__grid-row--off'
                              : 'pipeline-run-sources__grid-row'
                          }
                        >
                          <div className="pipeline-run-sources__info">
                            <span className="pipeline-run-sources__icon">
                              {SOURCE_ICONS[source.kind]}
                            </span>
                            <span className="pipeline-run-sources__name" title={source.name}>
                              {source.name}
                            </span>
                            <span className="pipeline-run-sources__kind">
                              {sourceKindLabel(source)}
                            </span>
                          </div>

                          {renderSourceMaterial(source)}

                          {/* 关掉集成时整行变淡、控件不可用，开关本身仍可点回来 */}
                          <div className="pipeline-run-sources__integrate">
                            <Tooltip
                              title={
                                off
                                  ? source.affectedJobs.length > 0
                                    ? `该源不参与本次执行，依赖它的 ${source.affectedJobs.join('、')} 将跳过`
                                    : '该源不参与本次执行，依赖它的任务将跳过'
                                  : '该源参与本次执行，任务将使用上面选定的物料'
                              }
                            >
                              <Switch
                                size="small"
                                checked={Boolean(selection?.integrated)}
                                onChange={(integrated) => patchSelection(source.id, { integrated })}
                                aria-label={`${source.name} 是否参与本次集成`}
                              />
                            </Tooltip>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/*
                  只在这两件事真会发生时才出现一行说明：
                  ① 有源被关掉 → 说清哪些任务因此跳过（这是「集成」的后果，不是解释）；
                  ② 已集成但没选物料 → 选不出来的控件已经标红，这里只补一句怎么解除。
                */}
                {skippedJobs.length > 0 && (
                  <p className="pipeline-run-sources__summary">
                    跳过 {skippedJobs.length} 个任务：{skippedJobs.join('、')}
                  </p>
                )}
                {missingMaterial.length > 0 && (
                  <p className="pipeline-run-modal__required-hint">
                    {missingMaterialNoCandidate.length > 0
                      ? `${missingMaterialNoCandidate.length} 个源没有可选物料，需关掉集成或先补物料。`
                      : `${missingMaterial.length} 个源还没选出物料。`}
                  </p>
                )}
                {noIntegratedSource && (
                  <p className="pipeline-run-modal__required-hint">至少集成一个源才能执行。</p>
                )}
              </>
            ))}
        </section>

        {/* ── 二、运行参数 ── */}
        <section className="pipeline-run-modal__section pipeline-run-modal__section--params">
          <button
            type="button"
            className="pipeline-run-modal__section-head"
            aria-expanded={paramsExpanded}
            onClick={() => setParamsExpanded((prev) => !prev)}
          >
            <CaretRightOutlined
              className={
                paramsExpanded
                  ? 'pipeline-run-modal__caret pipeline-run-modal__caret--open'
                  : 'pipeline-run-modal__caret'
              }
            />
            <span className="pipeline-run-modal__section-title">运行参数</span>
            <span className="pipeline-run-modal__section-count">{runtimeVariables.length}</span>
            {/* 不参与本次覆盖的参数收进问号：知道有这回事就够了，不必常驻一行名单 */}
            {fixedVariables.length > 0 && (
              <Tooltip
                title={`以下参数未开启「运行参数」，本次按默认值执行：${fixedVariables
                  .map((item) => item.name || '未命名')
                  .join('、')}`}
              >
                <span className="pipeline-run-modal__section-note">
                  <QuestionCircleOutlined /> 另 {fixedVariables.length} 项用默认值
                </span>
              </Tooltip>
            )}
            {!paramsExpanded && missingRequired.length > 0 && (
              <span className="pipeline-run-modal__section-flag">
                {missingRequired.length} 项待填
              </span>
            )}
          </button>

          {paramsExpanded &&
            (runtimeVariables.length === 0 ? (
              <p className="pipeline-run-modal__empty">
                没有开启「运行参数」的参数，本次按默认值执行。
              </p>
            ) : (
              /* 始终单列一行一字段（与全站表单一致）；高度由弹窗正文统一滚动承载 */
              <div className="pipeline-run-modal__fields">
                {runtimeVariables.map((variable) => (
                  <div key={variable.id} className="pipeline-run-modal__field">
                    <div className="pipeline-run-modal__field-head">
                      <span className="mono pipeline-run-modal__field-name">
                        {variable.name || '未命名参数'}
                      </span>
                      {variable.required && (
                        <span className="pipeline-run-modal__field-required">必填</span>
                      )}
                      {variable.encrypted && (
                        <span className="pipeline-run-modal__field-encrypted">
                          <LockOutlined /> 加密
                        </span>
                      )}
                      {variable.description && (
                        <Tooltip title={variable.description}>
                          <QuestionCircleOutlined className="pipeline-run-modal__field-tip" />
                        </Tooltip>
                      )}
                    </div>
                    {renderField(variable)}
                  </div>
                ))}
              </div>
            ))}

          {paramsExpanded && missingRequired.length > 0 && (
            <p className="pipeline-run-modal__required-hint">
              待填必填项：{missingRequired.map((item) => item.name || '未命名').join('、')}
            </p>
          )}
          {paramsExpanded && missingCredential.length > 0 && (
            <p className="pipeline-run-modal__required-hint">
              凭证已失效，请改选后再运行：{missingCredential.map((item) => item.name || '未命名').join('、')}
              —— 默认值指向的凭证在凭证管理里已不存在，本次运行会因鉴权失败而中止
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}
