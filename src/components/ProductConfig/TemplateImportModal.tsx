import { useEffect, useState } from 'react';
import { Alert, Button, Modal, Radio, Upload, message } from 'antd';
import type { UploadFile } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import type { PipelineTemplate } from '../../data/mockPipelineTemplates';
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_TEMPLATE_COUNT,
  TEMPLATE_IMPORT_STATUS_LABELS,
  TEMPLATE_IMPORT_STRATEGY_LABELS,
  applyTemplateImport,
  parseTemplateTransferDocument,
  type TemplateImportOutcome,
  type TemplateImportStatus,
  type TemplateImportStrategy,
} from '../../data/pipelineTemplateTransfer';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import '../../styles/templateManagement.css';

interface TemplateImportModalProps {
  open: boolean;
  /** 目标环境当前的模板列表：同名判定与新建结果都以它为准 */
  templates: PipelineTemplate[];
  onCancel: () => void;
  /** 落地结果回调：页面用它整体替换模板 state，列表随之真实刷新 */
  onImported: (outcome: TemplateImportOutcome) => void;
}

/**
 * 导入模板弹窗（`MODAL_WIDTH.form` 标准表单档）。
 *
 * 三段式：选文件 + 选同名策略 → 导入 → 结果视图。
 * - 校验（大小 / 格式 / 条数）在**写入之前**一次性做全，任一不通过就直接返回，
 *   不产生任何模板，避免出现「导了一半」的中间态。
 * - 同名策略默认「跳过不导入」：跨环境搬迁时最常见的诉求是把模板补齐，
 *   而不是就地覆盖别人已经改过的模板；想覆盖必须显式选「更新」并看到警告条。
 * - 导入过程不接受关闭：写操作已经开始，关掉弹窗只会让用户不知道结果。
 * - 结果逐条给出状态与原因，列表在关闭后按结果真实刷新（不是一句 message 敷衍）。
 */
export function TemplateImportModal({
  open,
  templates,
  onCancel,
  onImported,
}: TemplateImportModalProps) {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [strategy, setStrategy] = useState<TemplateImportStrategy>('skip');
  const [importing, setImporting] = useState(false);
  const [outcome, setOutcome] = useState<TemplateImportOutcome | null>(null);

  const selected = fileList[0];

  const reset = () => {
    setFileList([]);
    setStrategy('skip');
    setImporting(false);
    setOutcome(null);
  };

  useEffect(() => {
    if (!open) reset();
  }, [open]);

  const handleImport = async () => {
    const file = selected?.originFileObj;
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();

      /* 校验一：能不能解析成「由 Pipe 导出的模板文件」 */
      const parsed = parseTemplateTransferDocument(text);
      if (!parsed.ok) {
        message.error('文件格式不正确，请选择由 Pipe 导出的模板文件');
        return;
      }

      /* 校验三：模板条数 */
      if (parsed.document.templates.length > MAX_IMPORT_TEMPLATE_COUNT) {
        message.error('单次最多导入 50 个模板，请拆分文件');
        return;
      }

      /* 三条校验都通过才落地；插件缺失不阻塞导入，只在结果里给出提示 */
      const next = applyTemplateImport({
        items: parsed.document.templates,
        existing: templates,
        strategy,
      });
      onImported(next);
      setOutcome(next);
    } catch {
      // 读文件本身失败（文件被移走 / 权限），与「格式不对」是两回事，分开提示
      message.error('文件读取失败，请重新选择文件');
    } finally {
      setImporting(false);
    }
  };

  const renderStatusTag = (status: TemplateImportStatus) => (
    <span className={`template-import__status template-import__status--${status}`}>
      {TEMPLATE_IMPORT_STATUS_LABELS[status]}
    </span>
  );

  return (
    <Modal centered
      open={open}
      onCancel={() => {
        if (importing) return;
        reset();
        onCancel();
      }}
      title={outcome ? '导入结果' : '导入模板'}
      width={MODAL_WIDTH.form}
      destroyOnHidden
      className="template-import-modal"
      closable={!importing}
      /* 导入进行中禁止误关：maskClosable 在 antd v6 已废弃，改走 mask.closable */
      mask={{ closable: !importing }}
      keyboard={!importing}
      footer={
        outcome ? (
          <div className="template-import__footer">
            <Button
              type="primary"
              onClick={() => {
                reset();
                onCancel();
              }}
            >
              完成
            </Button>
          </div>
        ) : (
          <div className="template-import__footer">
            <Button
              disabled={importing}
              onClick={() => {
                reset();
                onCancel();
              }}
            >
              取消
            </Button>
            <Button
              type="primary"
              disabled={!selected}
              loading={importing}
              onClick={() => void handleImport()}
            >
              导入
            </Button>
          </div>
        )
      }
    >
      {outcome ? (
        <div className="template-import__result">
          <div className="template-import__result-list">
            {outcome.results.map((item) => (
              <div key={item.key} className="template-import__result-item">
                <div className="template-import__result-head">
                  <span className="template-import__result-name" title={item.name}>
                    {item.name}
                  </span>
                  {renderStatusTag(item.status)}
                </div>
                {item.reason ? (
                  <p className="template-import__result-reason">{item.reason}</p>
                ) : null}
              </div>
            ))}
          </div>
          <div className="template-import__summary">
            共 {outcome.summary.total} 个：新建 {outcome.summary.created} 个，更新{' '}
            {outcome.summary.updated} 个，跳过 {outcome.summary.skipped} 个，失败{' '}
            {outcome.summary.failed} 个
          </div>
        </div>
      ) : (
        <div className="template-import">
          <div className="template-import__field">
            <label className="template-import__label">
              <span className="template-import__required">*</span> 导入文件
            </label>
            <Upload.Dragger
              accept=".json"
              maxCount={1}
              fileList={fileList}
              beforeUpload={(file) => {
                /* 超过上限不让上传：在选文件这一步就拦住，不等到点「导入」 */
                if (file.size > MAX_IMPORT_FILE_BYTES) {
                  message.error('文件超过 10 MB，请拆分后再导入');
                  return Upload.LIST_IGNORE;
                }
                return false;
              }}
              disabled={importing}
              onChange={({ fileList: next }) => setFileList(next.slice(-1))}
              onRemove={() => {
                setFileList([]);
                return true;
              }}
              className="template-import__dragger"
            >
              <p className="template-import__dragger-icon">
                <InboxOutlined />
              </p>
              <p className="template-import__dragger-title">将模板文件拖到此处，或点击选择</p>
              <p className="template-import__dragger-hint">
                支持 JSON 格式（.json），单个文件，大小不超过 10 MB
              </p>
            </Upload.Dragger>
          </div>

          <div className="template-import__field">
            <label className="template-import__label">同名模板处理策略</label>
            <Radio.Group
              className="template-import__radios"
              value={strategy}
              disabled={importing}
              onChange={(event) => setStrategy(event.target.value as TemplateImportStrategy)}
            >
              <Radio value="skip">
                <span className="template-import__radio">
                  <span className="template-import__radio-title">
                    {TEMPLATE_IMPORT_STRATEGY_LABELS.skip}
                  </span>
                </span>
              </Radio>
              <Radio value="update">
                <span className="template-import__radio">
                  <span className="template-import__radio-title">
                    {TEMPLATE_IMPORT_STRATEGY_LABELS.update}
                  </span>
                </span>
              </Radio>
            </Radio.Group>

            {strategy === 'update' ? (
              <Alert
                type="warning"
                showIcon
                className="template-import__alert"
                title="将覆盖当前环境下同名的企业模板中所有配置内容"
              />
            ) : null}
          </div>


        </div>
      )}
    </Modal>
  );
}
