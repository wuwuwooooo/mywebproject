export type PipelinePluginCategoryKey = 'security' | 'test' | 'build' | 'deploy' | 'tool';

export interface PipelinePluginCatalogItem {
  id: string;
  name: string;
  description: string;
  category: PipelinePluginCategoryKey;
  identifier: string;
  iconColor: string;
  iconText: string;
  yamlExample: string;
}

export const PIPELINE_PLUGIN_CATEGORIES: { key: PipelinePluginCategoryKey; label: string }[] = [
  { key: 'security', label: '代码扫描' },
  { key: 'test', label: '单元测试' },
  { key: 'build', label: '编译构建' },
  { key: 'deploy', label: '发布部署' },
  { key: 'tool', label: '工具' },
];

const scanDesc = '基于 Gitee Scan 的代码扫描，快速检测源码规范';

export const PIPELINE_PLUGIN_CATALOG: PipelinePluginCatalogItem[] = [
  { id: 'scan-java', name: 'Java 代码扫描', description: scanDesc, category: 'security', identifier: 'JAVA_SCAN', iconColor: '#e76f00', iconText: 'Java', yamlExample: 'JAVA_SCAN_1:\n  plugin: JAVA_SCAN@v1.0\n  name: Java 代码扫描' },
  { id: 'scan-android', name: 'Android 代码扫描', description: scanDesc, category: 'security', identifier: 'ANDROID_SCAN', iconColor: '#3ddc84', iconText: 'And', yamlExample: 'ANDROID_SCAN_1:\n  plugin: ANDROID_SCAN@v1.0\n  name: Android 代码扫描' },
  { id: 'scan-cobol', name: 'Cobol 代码扫描', description: scanDesc, category: 'security', identifier: 'COBOL_SCAN', iconColor: '#005ca5', iconText: 'Cob', yamlExample: 'COBOL_SCAN_1:\n  plugin: COBOL_SCAN@v1.0\n  name: Cobol 代码扫描' },
  { id: 'scan-css', name: 'CSS 代码扫描', description: scanDesc, category: 'security', identifier: 'CSS_SCAN', iconColor: '#264de4', iconText: 'CSS', yamlExample: 'CSS_SCAN_1:\n  plugin: CSS_SCAN@v1.0\n  name: CSS 代码扫描' },
  { id: 'scan-dart', name: 'Dart 代码扫描', description: scanDesc, category: 'security', identifier: 'DART_SCAN', iconColor: '#0175c2', iconText: 'Drt', yamlExample: 'DART_SCAN_1:\n  plugin: DART_SCAN@v1.0\n  name: Dart 代码扫描' },
  { id: 'scan-go', name: 'Golang 代码扫描', description: scanDesc, category: 'security', identifier: 'GOLANG_SCAN', iconColor: '#00add8', iconText: 'Go', yamlExample: 'GOLANG_SCAN_1:\n  plugin: GOLANG_SCAN@v1.0\n  name: Golang 代码扫描' },
  { id: 'scan-html', name: 'HTML 代码扫描', description: scanDesc, category: 'security', identifier: 'HTML_SCAN', iconColor: '#e44d26', iconText: 'Htm', yamlExample: 'HTML_SCAN_1:\n  plugin: HTML_SCAN@v1.0\n  name: HTML 代码扫描' },
  { id: 'scan-js', name: 'JavaScript 代码扫描', description: scanDesc, category: 'security', identifier: 'JS_SCAN', iconColor: '#f7df1e', iconText: 'JS', yamlExample: 'JS_SCAN_1:\n  plugin: JS_SCAN@v1.0\n  name: JavaScript 代码扫描' },
  { id: 'scan-kotlin', name: 'Kotlin 代码扫描', description: scanDesc, category: 'security', identifier: 'KOTLIN_SCAN', iconColor: '#7f52ff', iconText: 'Kot', yamlExample: 'KOTLIN_SCAN_1:\n  plugin: KOTLIN_SCAN@v1.0\n  name: Kotlin 代码扫描' },
  { id: 'scan-node', name: 'NodeJs 代码扫描', description: scanDesc, category: 'security', identifier: 'NODE_SCAN', iconColor: '#68a063', iconText: 'Nod', yamlExample: 'NODE_SCAN_1:\n  plugin: NODE_SCAN@v1.0\n  name: NodeJs 代码扫描' },
  { id: 'scan-objc', name: 'Object-c 代码扫描', description: scanDesc, category: 'security', identifier: 'OBJC_SCAN', iconColor: '#4381ff', iconText: 'Obj', yamlExample: 'OBJC_SCAN_1:\n  plugin: OBJC_SCAN@v1.0\n  name: Object-c 代码扫描' },
  { id: 'scan-php', name: 'PHP 代码扫描', description: scanDesc, category: 'security', identifier: 'PHP_SCAN', iconColor: '#777bb4', iconText: 'PHP', yamlExample: 'PHP_SCAN_1:\n  plugin: PHP_SCAN@v1.0\n  name: PHP 代码扫描' },
  { id: 'test-unit', name: '单元测试', description: '运行 JUnit / pytest 等单元测试', category: 'test', identifier: 'unit_test', iconColor: '#52c41a', iconText: '单测', yamlExample: 'unit_test_1:\n  plugin: unit_test@v1.0\n  name: 单元测试' },
  { id: 'build-maven', name: 'Maven 构建', description: '基于 Maven 的标准 Java 项目编译打包', category: 'build', identifier: 'JAVA_MAVEN_BUILD', iconColor: '#1890ff', iconText: 'Mvn', yamlExample: 'demo_job:\n  plugin: JAVA_MAVEN_BUILD@v1.0.0\n  name: Maven 构建' },
  { id: 'build-docker', name: 'Docker 镜像构建', description: '从 Dockerfile 构建并推送镜像', category: 'build', identifier: 'docker_image_build', iconColor: '#13c2c2', iconText: 'Doc', yamlExample: 'docker_build_1:\n  plugin: docker_image_build@v1.0\n  name: Docker 镜像构建' },
  { id: 'deploy-k8s', name: 'K8s 滚动部署', description: '通过 kubectl 实现 K8s 应用滚动更新', category: 'deploy', identifier: 'k8s_rollout', iconColor: '#2f54eb', iconText: 'K8s', yamlExample: 'k8s_deploy_1:\n  plugin: k8s_rollout@v1.0\n  name: K8s 部署' },
  { id: 'tool-host', name: '主机命令执行', description: '支持使用主机执行 shell、bat、powershell 脚本', category: 'tool', identifier: 'HOST_SCRIPT', iconColor: '#595959', iconText: 'Host', yamlExample: 'HOST_SCRIPT_1:\n  plugin: HOST_SCRIPT\n  name: 主机命令执行\n  language: shell\n  os: Linux\n  command: |\n    echo hello' },
];
