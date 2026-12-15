import { useState } from 'react';
import { Button, Radio, Segmented, Tabs, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import '../../styles/pipeline.css';

/**
 * 内容切换器候选（需求走查用 · 2026-11-25）
 *
 * 只在给需求方挑「流水线 / 运行历史 / 仓库参数」这个切换器用哪种组件，
 * 不属于产品页面本身。三种候选放在同一屏，右侧主操作按钮保持一致，方便比「显不显眼」。
 */
const MODES = [
  { label: '流水线', value: 'pipelines' },
  { label: '运行历史', value: 'runs' },
  { label: '仓库参数', value: 'variables' },
];

export function RepoPipelineModeSwitchVariants() {
  const [a, setA] = useState<string | number>('pipelines');
  const [b, setB] = useState('pipelines');
  const [c, setC] = useState('pipelines');
  const [d, setD] = useState('pipelines');

  const row = (label: string, hint: string, node: React.ReactNode) => (
    <section className="repo-variants__row">
      <div className="repo-variants__meta">
        <span className="repo-variants__label">{label}</span>
        <span className="repo-variants__hint">{hint}</span>
      </div>
      <div className="repo-variants__demo">
        <h2 className="pipeline__group-title">仓库级流水线</h2>
        {node}
        <div className="repo-variants__actions">
          <Button type="primary" icon={<PlusOutlined />}>
            新建流水线
          </Button>
        </div>
      </div>
    </section>
  );

  return (
    <div className="repo-variants">
      <h1 className="repo-variants__title">仓库级流水线 · 内容切换器候选</h1>
      <p className="repo-variants__desc">
        三者表达同一件事，差别在「一眼能不能看出这是可切换的、当前在哪一项」。
        当前原型用的是最轻的 A（淡蓝胶囊），反馈是「不明显」，下面给出另外两种更显眼的候选。
      </p>

      {row(
        'A · 淡蓝胶囊（当前原型）',
        'view-toggle：无轨道、无描边，选中项只有淡蓝底 + 蓝字，最轻但存在感最弱。',
        <div className="view-toggle repo-pipeline__mode">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              className={a === m.value ? 'active' : undefined}
              onClick={() => setA(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>,
      )}

      {row(
        'B · Segmented 分段控制器',
        '灰底轨道 + 白色选中块 + 轻投影，与编排页「图形化 / YAML」、运行页「最近一次 / 运行历史」同一组件，族内一致。',
        <Segmented value={b} onChange={(v) => setB(String(v))} options={MODES} />,
      )}

      {row(
        'C · Radio 实心按钮组',
        '选中项整块实心主色底白字，存在感最强；代价是三个按钮连成一条，视觉重量比前两者都大。',
        <Radio.Group
          optionType="button"
          buttonStyle="solid"
          value={c}
          onChange={(e) => setC(e.target.value)}
          options={MODES}
        />,
      )}

      <section className="repo-variants__row">
        <div className="repo-variants__meta">
          <span className="repo-variants__label">D · Tabs 下划线页签</span>
          <span className="repo-variants__hint">
            页面级导航的观感，字号更大；但会带一条通栏下边框，与下方工具条叠在一起（此前被点名过一次）。
            <Tag bordered={false} style={{ marginLeft: 6 }}>
              不推荐
            </Tag>
          </span>
        </div>
        <div className="repo-variants__demo repo-variants__demo--tabs">
          <Tabs
            activeKey={d}
            onChange={setD}
            items={MODES.map((m) => ({ key: m.value, label: m.label }))}
          />
        </div>
      </section>
    </div>
  );
}
