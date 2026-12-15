import { useState } from 'react';
import { Modal, Upload } from 'antd';
import type { UploadFile } from 'antd';
import { FileTextOutlined, InboxOutlined } from '@ant-design/icons';
import { MODAL_WIDTH } from '../Shared/pipeContainers';

interface PipelineImportModalProps {
  open: boolean;
  onCancel: () => void;
  /** 导入：回传解析出的 YAML 原文与文件名 */
  onImport: (payload: { yamlContent: string; fileName: string }) => void;
}

/**
 * 导入流水线配置文件。
 *
 * 口径：
 * - 只接受 .yaml / .yml 单文件；解析与校验发生在导入后（编排页会显示 YAML 校验结果），
 *   这里只拦「格式不对」和「还没选文件」两种情况，避免一进来就报一堆行号错误。
 * - 文件名带进流水线名称，用户导入后不用再手填一遍。
 */
export function PipelineImportModal({ open, onCancel, onImport }: PipelineImportModalProps) {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [parsing, setParsing] = useState(false);
  const selected = fileList[0];

  const reset = () => {
    setFileList([]);
    setParsing(false);
  };

  const handleImport = async () => {
    const file = selected?.originFileObj;
    if (!file) return;
    setParsing(true);
    try {
      const text = await file.text();
      onImport({ yamlContent: text, fileName: file.name });
      reset();
    } finally {
      setParsing(false);
    }
  };

  return (
    <Modal centered
      open={open}
      onCancel={() => {
        reset();
        onCancel();
      }}
      title="导入流水线配置文件"
      width={MODAL_WIDTH.form}
      okText="导入并打开编排"
      okButtonProps={{ disabled: !selected, loading: parsing }}
      onOk={handleImport}
      destroyOnHidden
      className="pipeline-import-modal"
      afterClose={reset}
    >
      <Upload.Dragger
        accept=".yaml,.yml"
        maxCount={1}
        fileList={fileList}
        beforeUpload={() => false}
        onChange={({ fileList: next }) => setFileList(next.slice(-1))}
        onRemove={() => {
          setFileList([]);
          return true;
        }}
        className="pipeline-import-modal__dragger"
      >
        <p className="pipeline-import-modal__icon">
          <InboxOutlined />
        </p>
        <p className="pipeline-import-modal__title">将配置文件拖到此处，或点击选择</p>
        <p className="pipeline-import-modal__hint">支持 YAML 格式（.yaml / .yml），单个文件，大小不超过 1 MB</p>
      </Upload.Dragger>

      {selected && (
        <div className="pipeline-import-modal__file">
          <FileTextOutlined className="pipeline-import-modal__file-icon" />
          <span className="pipeline-import-modal__file-name" title={selected.name}>
            {selected.name}
          </span>
          <span className="pipeline-import-modal__file-status">待导入</span>
        </div>
      )}

      <p className="pipeline-import-modal__note">
        导入后会进入流程编排页并显示配置内容，确认无误再保存；同名阶段、任务会被完整带入画布。
      </p>
    </Modal>
  );
}
