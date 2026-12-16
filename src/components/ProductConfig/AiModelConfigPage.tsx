import { useState } from 'react';
import { Button, Tooltip, message } from 'antd';
import { RobotOutlined, EditOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { saveAiModelConfig, useAiModelConfig } from '../../utils/aiModelStore';
import {
  AiModelConfigEditModal,
  type AiModelConfigSubmitPayload,
} from './AiModelConfigEditModal';
import '../../styles/aiModelConfig.css';

/**
 * AI 模型配置（产品配置 → 系统设置 → AI 模型配置）
 *
 * 定位：为 Pipe AI 接入一套共享的 OpenAI 兼容模型——对话/生成模型负责流水线生成、
 * 插件开发等，嵌入模型负责 AI 智能排错。面向银行/证券等私有化部署客户，由客户
 * 自行配置地址与密钥。
 *
 * 这一页刻意不是常驻表单：配置一经保存，页面就是**只读概览**——展示当前已生效的
 * 接入信息，改配置走「修改配置」弹窗。读与写分开，页面上任何时刻显示的都是
 * **已生效**的那一份，不会看到改了一半的中间态；弹窗也带回了「取消」语义
 * （页内常驻表单没有可退回的状态，改一半只能靠「重置」）。
 *
 * 安全口径：API Key 由平台后端加密存储，前端不回显、不落 localStorage，只以
 * 「已配置」标记体现。
 */
export function AiModelConfigPage() {
  const state = useAiModelConfig();
  const [editOpen, setEditOpen] = useState(false);

  const handleSubmit = ({ config, sharedKey }: AiModelConfigSubmitPayload) => {
    saveAiModelConfig(config, sharedKey);
    setEditOpen(false);
    message.success('AI 模型配置已保存');
  };

  return (
    <div className="ai-model-config">
      <div className="ai-model-config__header">
        <h2 className="ai-model-config__title">
          <RobotOutlined className="ai-model-config__title-icon" />
          AI 模型配置
          <Tooltip title="一套共享接入凭证（地址 + API Key）同时服务对话模型与嵌入模型；密钥由平台加密存储，页面不回显明文，改动后建议先「测试连接」再保存。">
            <InfoCircleOutlined className="ai-model-config__title-tip" />
          </Tooltip>
        </h2>
      </div>

      <p className="ai-model-config__intro">
        用于 Pipe AI 调用：<b>对话/生成模型</b>负责流水线生成、插件开发等；<b>嵌入模型</b>负责 AI 智能排错。
      </p>

      <section className="ai-model-config__overview">
        {/* 基础配置：分组标题行右侧是「修改配置」——动作贴着它作用的整块配置，
            不给整页再套一层「当前配置」的段标题（页面本身就是只读概览）。
            按钮档位按飞书基础按钮规范取「蓝色次要按钮」（Secondary-Primary：蓝边蓝字）：
            「编辑」本身不是本页的主操作（主操作是弹窗里的「保存」），用 blue-outlined
            而非蓝底白字的 Primary，避免越级抢主操作的视觉位。 */}
        <div className="ai-model-config__group">
          <div className="ai-model-config__group-head">
            <h4 className="ai-model-config__group-title">基础配置</h4>
            <Button
              color="primary"
              variant="outlined"
              size="small"
              icon={<EditOutlined />}
              onClick={() => setEditOpen(true)}
            >
              修改配置
            </Button>
          </div>
          <dl className="ai-model-config__facts">
            <div className="ai-model-config__fact">
              <dt>接入地址</dt>
              <dd className="ai-model-config__mono" title={state.credential.baseUrl || undefined}>
                {state.credential.baseUrl || <span className="ai-model-config__muted">未填写</span>}
              </dd>
            </div>
            <div className="ai-model-config__fact">
              <dt>API Key</dt>
              <dd>
                <span
                  className={`ai-model-config__secret-tag${
                    state.credential.keyConfigured ? '' : ' ai-model-config__secret-tag--empty'
                  }`}
                >
                  {state.credential.keyConfigured ? '已配置' : '未配置'}
                </span>
              </dd>
            </div>
            <div className="ai-model-config__fact">
              <dt>请求超时</dt>
              <dd>{state.credential.timeoutSeconds} 秒</dd>
            </div>
          </dl>
        </div>

        {/* 对话模型 */}
        <div className="ai-model-config__group">
          <h4 className="ai-model-config__group-title">对话模型</h4>
          <dl className="ai-model-config__facts">
            <div className="ai-model-config__fact">
              <dt>模型名称</dt>
              <dd className="ai-model-config__mono">
                {state.chat.modelName || <span className="ai-model-config__muted">未填写</span>}
              </dd>
            </div>
            <div className="ai-model-config__fact">
              <dt>温度</dt>
              <dd>{state.chat.temperature}</dd>
            </div>
            <div className="ai-model-config__fact">
              <dt>最大 Token 数</dt>
              <dd>{state.chat.maxTokens}</dd>
            </div>
          </dl>
        </div>

        {/* 嵌入模型 */}
        <div className="ai-model-config__group">
          <h4 className="ai-model-config__group-title">嵌入模型</h4>
          <dl className="ai-model-config__facts">
            <div className="ai-model-config__fact">
              <dt>模型名称</dt>
              <dd className="ai-model-config__mono">
                {state.embedding.modelName || <span className="ai-model-config__muted">未填写</span>}
              </dd>
            </div>
          </dl>
        </div>

        <p className="ai-model-config__overview-hint">
          <InfoCircleOutlined className="ai-model-config__overview-hint-icon" />
          模型名称为空即关闭对应 AI 功能；接入地址与 API Key 为必填，对话与嵌入模型共用同一套凭证。
        </p>
      </section>

      <AiModelConfigEditModal
        open={editOpen}
        config={state}
        onSubmit={handleSubmit}
        onCancel={() => setEditOpen(false)}
      />
    </div>
  );
}
