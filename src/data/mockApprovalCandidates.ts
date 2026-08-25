import type { PersonSecurityLevel } from '../utils/securityClassification';

/** 0904迭代：审批候选人（人工卡位 / 本地文件上传插件选人） */
export interface ApprovalCandidate {
  id: string;
  name: string;
  department: string;
  email: string;
  /** 人员密级：核心/重要/一般/内部/非密 */
  securityLevel: PersonSecurityLevel;
  online: boolean;
}

export const MOCK_APPROVAL_CANDIDATES: ApprovalCandidate[] = [
  {
    id: 'user-zhangsan',
    name: '张三',
    department: '研发一部',
    email: 'zhangsan@example.com',
    securityLevel: 'zhongyao',
    online: true,
  },
  {
    id: 'user-lisi',
    name: '李四',
    department: '安全部',
    email: 'lisi@example.com',
    securityLevel: 'hexin',
    online: false,
  },
  {
    id: 'user-wangwu',
    name: '王五',
    department: '研发二部',
    email: 'wangwu@example.com',
    securityLevel: 'yiban',
    online: true,
  },
  {
    id: 'user-zhaoliu',
    name: '赵六',
    department: '运维部',
    email: 'zhaoliu@example.com',
    securityLevel: 'neibu',
    online: false,
  },
  {
    id: 'user-qianqi',
    name: '钱七',
    department: '测试部',
    email: 'qianqi@example.com',
    securityLevel: 'feimi',
    online: true,
  },
];
