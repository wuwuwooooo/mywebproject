import { useEffect, useState } from 'react';
import { Button, Drawer, Modal, message } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import type { PipelineTemplate } from '../../data/mockPipelineTemplates';
import {
  createTemplateExportPayload,
  downloadTextFile,
  type TemplateExportPayload,
} from '../../data/pipelineTemplateTransfer';
import '../../styles/templateManagement.css';

interface TemplateExportModalProps {
  open: boolean;
  /** 本次将导出的模板（调用方已保证只含企业自建模板） */
  templates: PipelineTemplate[];
  onCancel: () => void;
  /** 「查看导出内容」：把刚生成的 JSON 交给抽屉展示 */
  onViewContent: (payload: TemplateExportPayload) => void;
}

/**
 * 导出确认弹窗（宽 480，轻确认档位）。
 *
 * 导出是有副作用的动作，先把「导出几个、分别是谁、导出的到底是什么」讲清楚再落文件：
 * 逐个列名，是因为同名模板在列表里只差后缀，用户需要确认自己没勾错；
 * 「单个 JSON 文档 / 不含凭证内容」是这次需求的两条硬口径，必须写在按钮上方。
 *
 * 导出完成后停在完成态而不是直接关窗：给「查看导出内容」留入口，
 * 用户可以先核对 JSON 再决定要不要拿去另一个环境导入。
 */
export function TemplateExportModal({
  open,
  templates,
  onCancel,
  onViewContent,
}: TemplateExportModalProps) {
  const [phase, setPhase] = useState<'confirm' | 'done'>('confirm');
  const [payload, setPayload] = useState<TemplateExportPayload | null>(null);

  useEffect(() => {
    if (open) {
      setPhase('confirm');
      setPayload(null);
    }
  }, [open]);

  const handleExport = () => {
    const next = createTemplateExportPayload(templates);
    downloadTextFile(next.fileName, next.json);
    message.success(`已导出 ${next.count} 个模板`);
    setPayload(next);
    setPhase('done');
  };

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      title={phase === 'confirm' ? '导出模板' : '导出完成'}
      width={480}
      destroyOnHidden
      className="template-export-modal"
      footer={
        phase === 'confirm' ? (
          <div className="template-export__footer">
            <Button onClick={onCancel}>取消</Button>
            <Button type="primary" onClick={handleExport}>
              导出
            </Button>
          </div>
        ) : (
          <div className="template-export__footer">
            <Button
              onClick={() => {
                if (payload) onViewContent(payload);
              }}
            >
              查看导出内容
            </Button>
            <Button type="primary" onClick={onCancel}>
              完成
            </Button>
          </div>
        )
      }
    >
      {phase === 'confirm' ? (
        <div className="template-export">
          <p className="template-export__lead">
            本次将导出 <strong>{templates.length}</strong> 个模板：
          </p>
          <ul className="template-export__list">
            {templates.map((template) => (
              <li key={template.id}>
                <span className="template-export__name" title={template.name}>
                  {template.name}
                </span>
              </li>
            ))}
          </ul>
          <p className="template-export__note">
            导出文件为单个 JSON 文档，不含凭证内容，也不含模板权限（导入后按目标入口判定）
          </p>
        </div>
      ) : (
        <div className="template-export">
          <p className="template-export__lead">
            已导出 <strong>{payload?.count ?? 0}</strong> 个模板
          </p>
          {payload ? (
            <div className="template-export__file">
              <FileTextOutlined className="template-export__file-icon" />
              <span className="template-export__file-name" title={payload.fileName}>
                {payload.fileName}
              </span>
              <span className="template-export__file-status">已下载</span>
            </div>
          ) : null}
          <p className="template-export__note">
            可直接在目标环境的模板管理里导入该文件；文件不含凭证内容，凭证需在目标环境重新选择。
          </p>
        </div>
      )}
    </Modal>
  );
}

interface TemplateExportContentDrawerProps {
  payload: TemplateExportPayload | null;
  onClose: () => void;
}

/**
 * 查看导出内容抽屉：只读展示刚生成的 JSON。
 * 复制走 navigator.clipboard，失败静默（剪贴板权限在 http 环境常被拒，弹错只会打扰用户）。
 */
export function TemplateExportContentDrawer({
  payload,
  onClose,
}: TemplateExportContentDrawerProps) {
  const handleCopy = () => {
    if (!payload) return;
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) return;
    void clipboard
      .writeText(payload.json)
      .then(() => message.success('已复制导出内容'))
      .catch(() => {
        /* 复制失败静默：不弹错误提示 */
      });
  };

  return (
    <Drawer
      open={payload != null}
      onClose={onClose}
      width={680}
      destroyOnHidden
      className="template-export-drawer"
      title={
        <div className="template-export__drawer-title">
          <span>导出内容</span>
          {payload ? (
            <span className="template-export__drawer-file">{payload.fileName}</span>
          ) : null}
        </div>
      }
      extra={
        <Button size="small" onClick={handleCopy}>
          复制
        </Button>
      }
    >
      <p className="template-export__drawer-note">
        以下是本次导出的完整 JSON（单个文档，含 {payload?.count ?? 0} 个模板）；凭证只保留引用名，不含凭证内容。
      </p>
      <pre className="template-export__json">{payload?.json}</pre>
    </Drawer>
  );
}
