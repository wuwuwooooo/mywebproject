import type { PluginPermissionMember } from './mockPlugins';

/** 可添加的权限成员候选（Mock） */
export const MOCK_PERMISSION_CANDIDATES: PluginPermissionMember[] = [
  { id: 'u_osc_admin', name: 'osc-admin', nickname: '管理员', type: 'user' },
  { id: 'u_zhangsan', name: 'zhangsan', nickname: '张三', type: 'user' },
  { id: 'u_lisi', name: 'lisi', nickname: '李四', type: 'user' },
  { id: 'u_wangwu', name: 'wangwu', nickname: '王五', type: 'user' },
  { id: 'u_zhaoliu', name: 'zhaoliu', nickname: '赵六', type: 'user' },
  { id: 'g_devops', name: 'DevOps 组', type: 'user_group' },
  { id: 'g_qa', name: '测试组', type: 'user_group' },
  { id: 's_pipe', name: '流水线研发空间', type: 'space' },
  { id: 's_security', name: '安全合规空间', type: 'space' },
];

/** 可选插件所有者（用户） */
export const MOCK_PLUGIN_OWNER_OPTIONS = MOCK_PERMISSION_CANDIDATES.filter(
  (c) => c.type === 'user',
).map((c) => ({
  label: c.nickname ? `${c.nickname}（${c.name}）` : c.name,
  value: c.name,
}));
