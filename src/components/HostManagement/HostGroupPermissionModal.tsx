import { Form, Modal, TreeSelect } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import type { HostGroup } from '../../data/mockHosts';
import '../../styles/hostManagement.css';

interface PipelineGroupTreeNodeOption {
  title: string;
  value: string;
  children?: PipelineGroupTreeNodeOption[];
}

interface HostGroupPermissionModalProps {
  open: boolean;
  group: HostGroup | null;
  /** 流水线分组树（带层级），供多选 */
  pipelineGroupTree: PipelineGroupTreeNodeOption[];
  onCancel: () => void;
  onSubmit: (pipelineGroupIds: string[]) => void;
}

/**
 * 权限管理（弹窗）—— 本组主机**可被哪些流水线分组使用**。
 *
 * 用户口径（2026-12-15）：
 *   · 多选，随时可增删；
 *   · 新建子分组时**默认填充上一级的配置**（那是复制，建完之后各自独立维护）；
 *   · 不选 = 不限（全部分组都可用），因此这里不强制必填 —
 *     强制必填会让「不限」这个默认态无处表达，每个组都得手工勾一遍。
 *
 * 清单来自流水线分组树（PIPELINE_GROUP_TREE），与流水线列表左栏是同一份数据：
 * 那边新建 / 改名 / 删除分组，这里即时跟着变，不另存一份。
 */
export function HostGroupPermissionModal({
  open,
  group,
  pipelineGroupTree,
  onCancel,
  onSubmit,
}: HostGroupPermissionModalProps) {
  const [form] = Form.useForm<{ pipelineGroupIds: string[] }>();

  return (
    <Modal centered
      open={open}
      title={`权限管理：${group?.name ?? ''}`}
      width={MODAL_WIDTH.form}
      okText="保存"
      cancelText="取消"
      destroyOnHidden
      onCancel={onCancel}
      onOk={() => void form.submit()}
      afterOpenChange={(nextOpen) => {
        if (!nextOpen) return;
        form.setFieldsValue({ pipelineGroupIds: group?.pipelineGroupIds ?? [] });
      }}
    >
      <Form<{ pipelineGroupIds: string[] }>
        form={form}
        layout="vertical"
        onFinish={(values) => onSubmit(values.pipelineGroupIds ?? [])}
      >
        <Form.Item
          label="可使用的流水线分组"
          name="pipelineGroupIds"
          tooltip="只有出现在这里的流水线分组，才能在编排时选中本组主机；不选表示不限。"
        >
          <TreeSelect
            allowClear
            treeCheckable
            showCheckedStrategy={TreeSelect.SHOW_PARENT}
            placeholder="不选表示不限，全部分组都可用"
            treeData={pipelineGroupTree}
            treeDefaultExpandAll
            maxTagCount="responsive"
            treeNodeFilterProp="title"
            showSearch
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
