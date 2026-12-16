import { useEffect, useState } from 'react';
import { UNASSIGNED_GROUP_ID, type HostGroup } from '../../data/mockHosts';
import { hostGroupsFromDictionary, subscribeDictionaries } from '../../data/mockTaxonomies';

/**
 * 主机分组的只读视图：直接订阅「主机分类」字典。
 *
 * 主机管理页左栏与「系统设置 → 分类管理 → 主机分类」是同一份数据，
 * 分类页改名 / 停用 / 删除后这里即时刷新，不需要各自维护副本。
 * 系统兜底分组「未分配主机组」不在字典里，固定排在最前。
 */
export function useHostGroups(): HostGroup[] {
  const [groups, setGroups] = useState<HostGroup[]>(() => buildGroups());

  useEffect(() => {
    const refresh = () => setGroups(buildGroups());
    /* 订阅字典变更；挂载时先对齐一次，避免首帧读到旧值 */
    refresh();
    return subscribeDictionaries(refresh);
  }, []);

  return groups;
}

function buildGroups(): HostGroup[] {
  const unassigned: HostGroup = {
    id: UNASSIGNED_GROUP_ID,
    name: '未分配主机组',
    scope: 'enterprise',
    description: '尚未指定归属的主机默认落在这里；新纳管主机未选分组时也进这里。',
  };
  /* 停用的分类不在下拉里出现，但组内主机仍归属它，所以这里不过滤启用状态 */
  return [unassigned, ...hostGroupsFromDictionary()];
}

