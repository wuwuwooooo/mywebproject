import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Input, Modal } from 'antd';
import { ExclamationCircleFilled } from '@ant-design/icons';
import { MODAL_WIDTH } from './pipeContainers';
import './pipeContainers.css';

export interface DeleteConfirmModalProps {
  open: boolean;
  /** 弹窗标题：动宾结构 + 对象，如「删除流水线」「删除凭证」 */
  title: string;
  /**
   * 目标对象名。用户必须**逐字输入它**才能解锁确认按钮。
   * 这一条是重删除的"第二把锁"：避免连点、误点、以及肌肉记忆式的回车。
   */
  targetName: string;
  /** 黄色警示框正文：一句后果定性 + 级联影响清单（谁会被牵连、牵连成什么样） */
  children: ReactNode;
  /** 主按钮文案：写动作名（动词 + 名词），不要写「确定」 */
  confirmText?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * 重删除双重保险 —— 家族 A7 口径：**警示框 + 输入名称完全匹配才解锁**。
 *
 * 适用范围（判定树第 2 条）：**不可逆，且对象有下游引用**——
 * 流水线 / 模板 / 凭证 / 插件 / 插件版本 / 主机 / 调度集群。
 *
 * 不进这里的（回到 PipeConfirm / 普通弹窗）：
 *   · 可逆或可恢复的操作（上线/下线、取消发布、撤回审核、停用分类、切换授权模式）→ PipeConfirm；
 *   · 对象轻且无下游（标签、字典项、参数、AI 会话）→ PipeConfirm；
 *   · **批量**删除 → 用普通弹窗（danger）。批量场景让用户输入 N 个名字不现实，
 *     双重保险应落在"二次确认 + 数量与清单"上，而不是逐字输入。
 *
 * 与家族 reference 的一处有意偏离：A7 的参考实现用 `footer={null}` 自绘按钮区，
 * 这里改用 Modal 标准 footer —— 理由是 pipe 其余弹窗都走标准 footer，
 * 自绘会在"加载中 / 加载完成"高度一致这条（飞书 Modal 规范）上再开一个特例。
 * 双重保险的核心（输入名匹配解锁）一字未减。
 */
export function DeleteConfirmModal({
  open,
  title,
  targetName,
  children,
  confirmText = '删除',
  loading = false,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [typed, setTyped] = useState('');

  /* 每次打开都清空：关掉再打开还是上次那串字，等于没锁 */
  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  const matched = typed.trim() === targetName.trim();

  return (
    <Modal
      open={open}
      centered
      width={MODAL_WIDTH.confirm}
      destroyOnHidden
      title={
        <span className="del-confirm__title">
          <ExclamationCircleFilled className="del-confirm__title-icon" />
          {title}
        </span>
      }
      okText={confirmText}
      cancelText="取消"
      okButtonProps={{ danger: true, disabled: !matched }}
      confirmLoading={loading}
      onOk={onConfirm}
      onCancel={onCancel}
    >
      <div className="del-confirm__warn">{children}</div>

      <div className="del-confirm__hint">
        请输入 <b>{targetName}</b> 以确认此操作
      </div>
      <Input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={targetName}
        onPressEnter={() => {
          if (matched) onConfirm();
        }}
      />
    </Modal>
  );
}
