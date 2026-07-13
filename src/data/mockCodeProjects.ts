/** 代码库工程类型（由仓库结构识别） */
export type CodeProjectType = 'maven' | 'gradle' | 'npm' | 'docker' | 'go' | 'python' | 'generic';

export interface CodeProject {
  id: string;
  /** 代码库显示名 */
  name: string;
  /** 仓库路径，如 osc/dtd/java-maven-pipe-repo */
  repoPath: string;
  endpoint: string;
  defaultBranch: string;
  /** 可选分支列表（含 defaultBranch） */
  branches: string[];
  projectType: CodeProjectType;
  /** 识别依据摘要 */
  detectHint: string;
  jdkVersion?: string;
  nodeVersion?: string;
  mavenVersion?: string;
  /** 默认镜像名 */
  imageName?: string;
  /** 是否含 Dockerfile */
  hasDockerfile?: boolean;
  /** 是否含 K8s 部署清单 */
  hasK8sManifest?: boolean;
}

export const CODE_PROJECT_TYPE_LABELS: Record<CodeProjectType, string> = {
  maven: 'Maven 工程',
  gradle: 'Gradle 工程',
  npm: 'NPM 前端工程',
  docker: '容器化工程',
  go: 'Go 工程',
  python: 'Python 工程',
  generic: '通用工程',
};

export const CODE_PROJECTS: CodeProject[] = [
  {
    id: 'proj-java-maven',
    name: 'java-maven-pipe-repo',
    repoPath: 'osc/dtd/java-maven-pipe-repo',
    endpoint: 'http://631-one.dev.gitee.work/osc/dtd/java-maven-pipe-repo.git',
    defaultBranch: 'master',
    branches: ['master', 'develop', 'release/1.0'],
    projectType: 'maven',
    detectHint: '根目录存在 pom.xml，识别为 Maven 多模块工程',
    jdkVersion: '17',
    mavenVersion: '3.6.3',
    imageName: 'demo/java-maven-pipe:latest',
    hasDockerfile: true,
    hasK8sManifest: true,
  },
  {
    id: 'proj-spring-boot',
    name: 'spring-boot-demo',
    repoPath: 'osc/backend/spring-boot-demo',
    endpoint: 'http://631-one.dev.gitee.work/osc/backend/spring-boot-demo.git',
    defaultBranch: 'develop',
    branches: ['develop', 'master', 'feature/oauth'],
    projectType: 'maven',
    detectHint: 'pom.xml + spring-boot-maven-plugin，Spring Boot Maven 工程',
    jdkVersion: '17',
    imageName: 'demo/spring-boot-demo:latest',
    hasDockerfile: true,
    hasK8sManifest: true,
  },
  {
    id: 'proj-frontend-portal',
    name: 'frontend-portal',
    repoPath: 'osc/frontend/portal',
    endpoint: 'http://631-one.dev.gitee.work/osc/frontend/portal.git',
    defaultBranch: 'main',
    branches: ['main', 'develop', 'release/2.0'],
    projectType: 'npm',
    detectHint: '根目录存在 package.json 与 lock 文件，识别为 NPM 前端工程',
    nodeVersion: '18',
    imageName: 'demo/frontend-portal:latest',
    hasDockerfile: true,
    hasK8sManifest: true,
  },
  {
    id: 'proj-gradle-api',
    name: 'microservice-api',
    repoPath: 'osc/backend/microservice-api',
    endpoint: 'http://631-one.dev.gitee.work/osc/backend/microservice-api.git',
    defaultBranch: 'master',
    branches: ['master', 'develop', 'hotfix/api'],
    projectType: 'gradle',
    detectHint: 'build.gradle + settings.gradle，Gradle Kotlin DSL 工程',
    jdkVersion: '17',
    imageName: 'demo/microservice-api:latest',
    hasDockerfile: true,
    hasK8sManifest: true,
  },
  {
    id: 'proj-container-app',
    name: 'container-app',
    repoPath: 'osc/ops/container-app',
    endpoint: 'http://631-one.dev.gitee.work/osc/ops/container-app.git',
    defaultBranch: 'master',
    branches: ['master', 'staging'],
    projectType: 'docker',
    detectHint: '根目录仅含 Dockerfile 与部署脚本，无构建工具清单',
    imageName: 'demo/container-app:latest',
    hasDockerfile: true,
    hasK8sManifest: true,
  },
  {
    id: 'proj-go-service',
    name: 'go-order-service',
    repoPath: 'osc/backend/go-order-service',
    endpoint: 'http://631-one.dev.gitee.work/osc/backend/go-order-service.git',
    defaultBranch: 'master',
    branches: ['master', 'develop'],
    projectType: 'go',
    detectHint: 'go.mod + main.go，Go 模块工程',
    imageName: 'demo/go-order-service:latest',
    hasDockerfile: true,
    hasK8sManifest: true,
  },
];

export function getCodeProjectById(id: string): CodeProject | undefined {
  return CODE_PROJECTS.find((p) => p.id === id);
}

export function getCodeProjectBranches(project: CodeProject): string[] {
  return project.branches?.length ? project.branches : [project.defaultBranch];
}
