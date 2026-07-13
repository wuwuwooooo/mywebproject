export interface PipelineGroup {
  id: string;
  name: string;
  count: number;
}

export const PIPELINE_GROUPS: PipelineGroup[] = [
  { id: 'grp-pipe', name: 'Pipe项目', count: 3 },
  { id: 'grp-walkthrough', name: 'pipe产品走查_备用空间', count: 8 },
  { id: 'grp-osc', name: 'osc全局_共享', count: 3 },
  { id: 'grp-yaml', name: 'YAML', count: 2 },
  { id: 'grp-dev', name: '研发一组', count: 2 },
  { id: 'grp-ops', name: '运维组', count: 1 },
];

export type PipelineListTab = 'all' | 'created' | 'favorite' | string;

export const PIPELINE_LIST_TABS: { key: PipelineListTab; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'created', label: '我创建的' },
  { key: 'favorite', label: '我收藏的' },
  { key: 'osc全局_共享', label: 'osc全局_共享' },
  { key: 'YAML', label: 'YAML' },
];
