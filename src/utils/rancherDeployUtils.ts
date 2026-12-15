import { CURRENT_USER } from '../data/mockCurrentUser';
import {
  listRancherClustersForOperator,
  type RancherCluster,
} from '../data/rancherDeploy';
import type { OrchestrationStage } from '../data/mockPipelineOrchestration';
import { getPluginConfigComponents } from '../data/mockPipelinePluginCatalog';

/**
 * 原型演示入口：URL 带 `rancherEmpty=1` 时，当前账号在 Rancher 上一个集群都看不到。
 *
 * 空态是「权限没配好」这类环境问题，没法靠改表单复现，所以留一个 URL 开关；
 * 界面上不出演示按钮 —— 出按钮就等于把环境问题变成一个可以被误点的功能。
 */
export function isRancherEmptySimulated(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('rancherEmpty') === '1';
}

/** 当前编排人在 Rancher 上可选的集群（编排态口径：按人实时拉取） */
export function getRancherClustersForCurrentOperator(): RancherCluster[] {
  return listRancherClustersForOperator(CURRENT_USER.username, {
    simulateEmpty: isRancherEmptySimulated(),
  });
}

/**
 * 找出画布里「依赖 Rancher 集群候选」的任务。
 *
 * 判定依据是插件表单里有没有集群选择器组件，不是任务名或插件标识 ——
 * 以后再加部署类插件（如蓝绿发布）也不用回来改这份逻辑。
 */
export function listRancherClusterTasks(stages: OrchestrationStage[]) {
  const tasks: { taskId: string; taskName: string; fieldLabel: string }[] = [];
  stages.forEach((stage) => {
    stage.tasks.forEach((task) => {
      if (!task.pluginId) return;
      const components = getPluginConfigComponents({
        pluginId: task.pluginId,
        versionId: task.pluginVersionId,
        version: task.pluginVersion?.replace(/^v/, ''),
        description: '',
      });
      const clusterField = components.find((c) => c.type === 'rancherCluster');
      if (clusterField) {
        tasks.push({ taskId: task.id, taskName: task.name, fieldLabel: clusterField.label });
      }
    });
  });
  return tasks;
}

/**
 * 保存前校验：画布里有部署任务、但当前编排人一个集群都看不到时，不允许保存。
 *
 * 只拦「候选为空」这一种情况。集群有候选但没选，属于普通的必填未填，
 * 由任务面板自己的必填校验负责，不在这里重复拦。
 */
export function findRancherClusterBlockReason(stages: OrchestrationStage[]): string | undefined {
  const tasks = listRancherClusterTasks(stages);
  if (tasks.length === 0) return undefined;
  if (getRancherClustersForCurrentOperator().length > 0) return undefined;
  return `任务「${tasks[0].taskName}」需要选择 Rancher 集群，但当前账号在 Rancher 上没有可部署的集群，无法保存`;
}
