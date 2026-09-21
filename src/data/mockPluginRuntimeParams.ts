/**
 * 原型：运行时参数的取值
 *
 * 选择器的「引用参数」选项来源在使用时解析这些参数的值作为候选项；
 * 真实实现由平台在执行时从运行上下文（流水线参数 / 系统参数 / 插件表单参数）中取。
 * 参数值要求是 **JSON 数组**，元素形如「选项标题:选项值」。
 */

/** 参数名 → 参数值（JSON 数组，元素为「选项标题:选项值」） */
export const MOCK_RUNTIME_PARAM_VALUES: Record<string, string> = {
  imagelist: JSON.stringify([
    'Nginx 1.25:nginx:1.25.3',
    'Redis 7.2:redis:7.2.4',
    'MySQL 8.0:mysql:8.0.36',
  ]),
  deployTargets: JSON.stringify(['prod-cluster:生产集群', 'staging-cluster:预发集群']),
  /* 制品晋级演示：上游构建任务产出的镜像（元素按第一个冒号分隔出「标题:值」） */
  upstreamArtifacts: JSON.stringify([
    'feature_0430-b12:v522_java_maven202306:feature_0430-b12',
    'feature_0430-b11:v522_java_maven202306:feature_0430-b11',
    'master-b8:java-maven-pipe-repo:master-b8',
    'master-b7:java-maven-pipe-repo:master-b7',
  ]),
  /* 用于演示参数值不合法时的运行态提示 */
  brokenList: 'nginx:1.25.3,redis:7.2.4',
};

/** 取参数值；参数不存在时返回空串 */
export function getRuntimeParamValue(paramName: string): string {
  return MOCK_RUNTIME_PARAM_VALUES[paramName.trim()] ?? '';
}
