import { Form, Input, Modal, Select } from 'antd';
import { MODAL_WIDTH } from '../Shared/pipeContainers';
import type { HostGroup } from '../../data/mockHosts';
import '../../styles/hostManagement.css';

export interface HostGroupFormValues {
  name: string;
  description: string;
  /**
   * 可使用的流水线分组（分组 id）；空数组 = 不限。
   * **只有新建形态才带**：编辑形态回传 `undefined`，表示「这一步没改授权」，
   * 调用方据此跳过授权写入（改个名不该把配好的授权抹掉）。
   */
  pipelineGroupIds?: string[];
}

interface HostGroupEditModalProps {
  open: boolean;
  /** null = 新建 */
  group: HostGroup | null;
  /** 新建子分组时的父分组；null = 新建顶层分组 */
  parentGroup?: HostGroup | null;
  /** 已存在的分组名：重名会让「按分组看主机」失去意义，在这里就拦住 */
  existingNames: string[];
  /** 可选的流水线分组（来自流水线分组树，按层级缩进成树形选项） */
  pipelineGroupOptions: { label: string; value: string }[];
  onCancel: () => void;
  onSubmit: (values: HostGroupFormValues) => void;
}

/**
 * 新建 / 编辑主机分组（弹窗，标准表单档位）。
 *
 * 三种形态共用一个组件，标题区分当前在做什么：
 *   · 编辑分组 —— 名称 + 描述（**不含**流水线分组授权，那是「权限管理」的活；
 *     两处都能改同一份数据会让用户分不清该去哪）；
 *   · 新建分组 —— 名称 + 描述；
 *   · 新建子分组 —— 名称 + 描述 + **主机权限**（= 本组可使用的流水线分组），
 *     必须在这里给，否则子组建出来就是「什么流水线都不能用」的死节点。
 *
 * 子分组的主机权限**默认复制父组的配置**（用户口径：默认填充上一级的配置），
 * 建完之后各自独立维护 —— 这是复制不是继承，父组后来改了不会回溯子组。
 */
export function HostGroupEditModal({
  open,
  group,
  parentGroup,
  existingNames,
  pipelineGroupOptions,
  onCancel,
  onSubmit,
}: HostGroupEditModalProps) {
  const [form] = Form.useForm<HostGroupFormValues>();
  const isCreating = group == null;
  const isCreatingChild = isCreating && parentGroup != null;
  const title = isCreatingChild
    ? `新建子分组：${parentGroup?.name ?? ''}`
    : isCreating
      ? '新建分组'
      : `编辑分组：${group?.name ?? ''}`;

  return (
    <Modal centered
      open={open}
      title={title}
      width={MODAL_WIDTH.form}
      okText="保存"
      cancelText="取消"
      destroyOnHidden
      onCancel={onCancel}
      onOk={() => void form.submit()}
      afterOpenChange={(nextOpen) => {
        if (!nextOpen) return;
        form.setFieldsValue({
          name: group?.name ?? '',
          description: group?.description ?? '',
          /* 新建子分组默认填充父组的流水线分组配置（复制，不是继承） */
          pipelineGroupIds: group?.pipelineGroupIds ?? parentGroup?.pipelineGroupIds ?? [],
        });
      }}
    >
      <Form<HostGroupFormValues>
        form={form}
        layout="vertical"
        className="host-group-edit__form"
        onFinish={(values) =>
          onSubmit({
            name: values.name.trim(),
            description: values.description?.trim() ?? '',
            /* 编辑形态没有这个字段：不能回传空数组，否则改个名就把已配好的授权抹成「不限」。
               只有新建（含新建子分组）才带授权，且一定是用户在那一步确认过的值 */
            ...(isCreating ? { pipelineGroupIds: values.pipelineGroupIds ?? [] } : {}),
          })
        }
      >
        <Form.Item
          label="分组名称"
          name="name"
          rules={[
            { required: true, message: '请输入分组名称' },
            { max: 30, message: '分组名称不超过 30 个字' },
            {
              validator: (_, value: string | undefined) => {
                const name = (value ?? '').trim();
                if (name && existingNames.includes(name)) {
                  return Promise.reject(new Error('分组名称已存在，请换一个'));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input placeholder="请输入分组名称" maxLength={30} />
        </Form.Item>

        <Form.Item
          label="分组描述"
          name="description"
          tooltip="一句话说明这一组主机是干什么的，看分组列表时能少问一句"
        >
          <Input.TextArea placeholder="请输入分组描述" autoSize={{ minRows: 3, maxRows: 6 }} />
        </Form.Item>

        {/* 主机权限只在新建时给：建完之后要调，统一走「更多 → 权限管理」，
            否则同一份数据散在两个入口，用户会怀疑哪一份才算数 */}
        {isCreating ? (
          <Form.Item
            label="主机权限"
            name="pipelineGroupIds"
            tooltip="选择本组主机允许承接哪些流水线分组的任务。不选表示不限，全部分组都可用。"
          >
            <Select
              mode="multiple"
              allowClear
              placeholder="不选表示不限，全部分组都可用"
              options={pipelineGroupOptions}
              optionFilterProp="label"
              maxTagCount="responsive"
            />
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
}
