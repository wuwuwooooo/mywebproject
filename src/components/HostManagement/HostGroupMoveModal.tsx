import { Form, Modal, TreeSelect } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import { UNASSIGNED_GROUP_ID, getMoveGroupBlockReason, type HostGroup } from '../../data/mockHosts';
import '../../styles/hostManagement.css';

interface HostGroupMoveModalProps {
  open: boolean;
  group: HostGroup | null;
  groups: HostGroup[];
  onCancel: () => void;
  onSubmit: (targetParentId: string | null) => void;
}

interface TreeOption {
  title: string;
  value: string;
  disabled?: boolean;
  children?: TreeOption[];
}

/**
 * 移动分组（弹窗）。
 *
 * 只选「目标上级分组」，不选「目标位置的前后顺序」——排序不在本期范围。
 *
 * 三条拦截（判定放在数据层 `getMoveGroupBlockReason`，界面只负责把候选置灰并给出原因）：
 *   1. 自己不能出现在候选里；
 *   2. 自己的子孙全部置灰并提示「不能移动到自己的子分组下」；
 *   3. 「未分配主机组」是系统兜底，既不能移动也不能当上级。
 *
 * 顶层位置给一个显式的「（顶层）」选项：把子组升为顶层是常见诉求，
 * 只给分组列表会让用户没有「不选任何上级」的表达方式。
 */
export function HostGroupMoveModal({
  open,
  group,
  groups,
  onCancel,
  onSubmit,
}: HostGroupMoveModalProps) {
  const [form] = Form.useForm<{ targetParentId: string }>();

  const toTreeOption = (node: HostGroup): TreeOption => {
    const blockReason = group ? getMoveGroupBlockReason(groups, group.id, node.id) : null;
    const children = groups.filter((child) => child.parentId === node.id);
    return {
      title: blockReason ? `${node.name}（${blockReason}）` : node.name,
      value: node.id,
      disabled: Boolean(blockReason),
      children: children.length > 0 ? children.map(toTreeOption) : undefined,
    };
  };

  const roots = groups.filter(
    (node) => !node.parentId && node.id !== UNASSIGNED_GROUP_ID && node.id !== group?.id,
  );

  const treeData: TreeOption[] = [
    { title: '（顶层，不作为任何分组的子分组）', value: '__root__' },
    ...roots.map(toTreeOption),
  ];

  /* 当前上级：编辑时回显，让用户一眼看到「现在挂在哪」，而不是空着让人以为丢了 */
  const currentParentLabel = group?.parentId
    ? groups.find((node) => node.id === group.parentId)?.name
    : '（顶层）';

  return (
    <Modal centered
      open={open}
      title={`移动分组：${group?.name ?? ''}`}
      width={MODAL_WIDTH.form}
      okText="移动"
      cancelText="取消"
      destroyOnHidden
      onCancel={onCancel}
      onOk={() => void form.submit()}
      afterOpenChange={(nextOpen) => {
        if (!nextOpen) return;
        form.setFieldsValue({ targetParentId: group?.parentId ?? '__root__' });
      }}
    >
      <Form<{ targetParentId: string }>
        form={form}
        layout="vertical"
        onFinish={(values) =>
          onSubmit(values.targetParentId === '__root__' ? null : values.targetParentId)
        }
      >
        <Form.Item
          label="当前上级"
          tooltip="移动后，本分组连同它下面的全部子分组一起挂到新的上级下。"
        >
          <span className="host-group-move__current">{currentParentLabel}</span>
        </Form.Item>

        <Form.Item
          label="目标上级分组"
          name="targetParentId"
          rules={[{ required: true, message: '请选择目标上级分组' }]}
        >
          <TreeSelect
            placeholder="请选择目标上级分组"
            treeData={treeData}
            treeDefaultExpandAll
            showSearch
            treeNodeFilterProp="title"
            disabled={group == null}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
