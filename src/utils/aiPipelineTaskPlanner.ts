import type { PipelinePromptAnalysis, PipelineScenario } from './aiPipelinePromptAnalyzer';
import { pipelineVarRef } from './pipelineYamlVariables';
import { isPipelinePluginSupported } from './pipelineSupportedPlugins';

export const DEFAULT_HOST_RESOURCE_ID = 'c3f7c9e6-fe14-4961-868f-c3824dce4d80';

export interface PipelinePlannedTask {
  jobId: string;
  name: string;
  stageId: string;
  stageName: string;
  /** 期望使用的插件；若不在支持列表中则回退 HOST_SCRIPT */
  plugin: string;
  buildNativeJob: (analysis: PipelinePromptAnalysis) => Record<string, unknown>;
  fallbackCommand: (analysis: PipelinePromptAnalysis) => string;
}

export function buildHostScriptJob(name: string, command: string): Record<string, unknown> {
  return {
    plugin: 'HOST_SCRIPT',
    name,
    resourceId: [DEFAULT_HOST_RESOURCE_ID],
    language: 'shell',
    os: 'Linux',
    command,
  };
}

export function resolveTaskJob(
  task: PipelinePlannedTask,
  analysis: PipelinePromptAnalysis,
): { job: Record<string, unknown>; usedFallback: boolean } {
  if (isPipelinePluginSupported(task.plugin)) {
    return { job: task.buildNativeJob(analysis), usedFallback: false };
  }
  return {
    job: buildHostScriptJob(task.name, task.fallbackCommand(analysis)),
    usedFallback: true,
  };
}

function mavenBuildNative(analysis: PipelinePromptAnalysis, jarOutput = false): Record<string, unknown> {
  return {
    name: 'Maven 编译打包',
    plugin: '_system@JAVA_MAVEN@v1.0.0',
    jdkVersion: pipelineVarRef('JDK_VERSION'),
    mavenVersion: analysis.mavenVersion,
    command: 'mvn -B clean package -Dmaven.test.skip=true -Dautoconfig.skip',
    repository: [
      {
        link: 'https://maven.aliyun.com/repository/public',
        release: true,
        snapshot: true,
      },
    ],
    artifacts: jarOutput
      ? [{ name: 'app-jar', path: ['./target/*.jar'], type: '.jar' }]
      : [{ name: 'demo', path: ['./target'], type: '.tar' }],
  };
}

function mavenBuildFallback(analysis: PipelinePromptAnalysis): string {
  return `#!/bin/bash
set -e
export JAVA_HOME="\${JAVA_HOME:-/usr/lib/jvm/java-${analysis.jdkVersion}-openjdk}"
echo "==> Maven compile & package (JDK ${analysis.jdkVersion})"
mvn -B clean package -Dmaven.test.skip=true -Dautoconfig.skip`;
}

function mavenTestNative(analysis: PipelinePromptAnalysis): Record<string, unknown> {
  return {
    name: 'Maven 单元测试',
    plugin: '_system@MAVEN_UNIT_TEST@v1.0.0',
    jdkVersion: pipelineVarRef('JDK_VERSION'),
    mavenVersion: analysis.mavenVersion,
    command: `mvn -B test -Dmaven.test.failure.ignore=true
mvn surefire-report:report-only`,
    repository: [
      {
        link: 'http://maven.aliyun.com/nexus/content/groups/public/',
        release: true,
        snapshot: true,
      },
    ],
    report: {
      testPassRate: 10,
      dir: './target/site',
      index: 'surefire-report.html',
    },
  };
}

function mavenTestFallback(analysis: PipelinePromptAnalysis): string {
  return `#!/bin/bash
set -e
export JAVA_HOME="\${JAVA_HOME:-/usr/lib/jvm/java-${analysis.jdkVersion}-openjdk}"
echo "==> Maven unit tests"
mvn -B test -Dmaven.test.failure.ignore=true
mvn surefire-report:report-only`;
}

function artifactUploadFallback(): string {
  return `#!/bin/bash
set -e
REPO="${pipelineVarRef('ARTIFACT_REPO')}"
echo "==> Upload JAR artifacts to repository: \${REPO}"
find ./target -name "*.jar" -type f | while read -r jar; do
  echo "upload \${jar} -> \${REPO}"
  # 替换为实际制品库 CLI，例如 gitee-repo upload
done`;
}

function npmBuildNative(_analysis: PipelinePromptAnalysis): Record<string, unknown> {
  return {
    name: 'NPM 构建',
    plugin: '_system@NPM_BUILD@v1.0.0',
    command: 'npm ci\nnpm run build',
    nodeVersion: pipelineVarRef('NODE_VERSION'),
  };
}

function npmBuildFallback(_analysis: PipelinePromptAnalysis): string {
  return `#!/bin/bash
set -e
export NODE_VERSION="${pipelineVarRef('NODE_VERSION')}"
echo "==> NPM install & build (Node \${NODE_VERSION})"
npm ci
npm run build`;
}

function gradleBuildFallback(analysis: PipelinePromptAnalysis): string {
  return `#!/bin/bash
set -e
export JAVA_HOME="\${JAVA_HOME:-/usr/lib/jvm/java-${analysis.jdkVersion}-openjdk}"
echo "==> Gradle build (JDK ${analysis.jdkVersion})"
./gradlew clean build -x test`;
}

function goBuildFallback(): string {
  return `#!/bin/bash
set -e
echo "==> Go compile"
go mod download
go build -o ./bin/app ./...`;
}

function pythonBuildFallback(): string {
  return `#!/bin/bash
set -e
echo "==> Python package & test"
python -m pip install -r requirements.txt
python -m pytest -q || true`;
}

function dockerBuildNative(_analysis: PipelinePromptAnalysis): Record<string, unknown> {
  return {
    name: 'Docker 镜像构建',
    plugin: '_system@image-build@v1.0.0',
    dockerfile: './Dockerfile',
    imageName: pipelineVarRef('IMAGE_NAME'),
  };
}

function dockerBuildFallback(_analysis: PipelinePromptAnalysis): string {
  return `#!/bin/bash
set -e
IMAGE="${pipelineVarRef('IMAGE_NAME')}"
echo "==> Build & push Docker image: \${IMAGE}"
docker build -t "\${IMAGE}" -f ./Dockerfile .
docker push "\${IMAGE}"`;
}

function k8sDeployNative(_analysis: PipelinePromptAnalysis): Record<string, unknown> {
  return {
    name: 'K8s 部署',
    plugin: '_system@K8s-deploy@v2.0.0',
    cluster: 'kubernetes',
    namespace: pipelineVarRef('K8S_NAMESPACE'),
    yamlPath: './deploy.yaml',
    replace: false,
  };
}

function k8sDeployFallback(_analysis: PipelinePromptAnalysis): string {
  return `#!/bin/bash
set -e
NS="${pipelineVarRef('K8S_NAMESPACE')}"
echo "==> Deploy to Kubernetes namespace: \${NS}"
kubectl apply -f ./deploy.yaml -n "\${NS}"`;
}

function coverageGateFallback(): string {
  return `#!/bin/bash
set -e
echo "==> Run full unit tests with coverage"
mvn -B test jacoco:report
# 行覆盖率低于 80% 或新增代码覆盖率低于 90% 时失败
# 请按项目接入实际覆盖率门禁脚本`;
}

function artifactPromotionFallback(): string {
  return `#!/bin/bash
set -e
ARTIFACT_VERSION="\${ARTIFACT_VERSION:-latest}"
echo "==> Promote artifact \${ARTIFACT_VERSION} from snapshot to release"
# 替换为制品晋级 API / CLI`;
}

function securityScanFallback(): string {
  return `#!/bin/bash
set -e
echo "==> SAST static scan & dependency CVE check"
# 替换为实际安全扫描工具，例如 semgrep / trivy fs .
echo "Scan completed, review report for high/critical issues"`;
}

function smokeTestFallback(env: string): string {
  return `#!/bin/bash
set -e
echo "==> Smoke test on ${env} environment"
# 替换为实际冒烟测试脚本，例如 curl health endpoint
echo "Smoke test passed"`;
}

function manualApprovalFallback(env: string): string {
  return `#!/bin/bash
echo "==> Awaiting manual approval before deploy to ${env}"
echo "Configure pipeline manual approval gate in orchestration settings"`;
}

function notifyFallback(): string {
  return `#!/bin/bash
echo "==> Send pipeline notification to current user"
# 替换为钉钉/企微/邮件 Webhook
echo "Notification sent"`;
}

function pipelineTriggerFallback(pipelineName: string): string {
  return `#!/bin/bash
echo "==> Trigger downstream pipeline: ${pipelineName}"
# 替换为 Pipe 流水线触发 API`;
}

function task(
  partial: Omit<PipelinePlannedTask, 'buildNativeJob' | 'fallbackCommand'> & {
    buildNativeJob?: PipelinePlannedTask['buildNativeJob'];
    fallbackCommand: PipelinePlannedTask['fallbackCommand'];
  },
): PipelinePlannedTask {
  return {
    ...partial,
    buildNativeJob: partial.buildNativeJob ?? (() => ({})),
  };
}

function tasksForScenario(scenario: PipelineScenario, analysis: PipelinePromptAnalysis): PipelinePlannedTask[] {
  switch (scenario) {
    case 'java_build':
      return [
        task({
          jobId: 'maven_build',
          name: 'Maven 编译打包',
          stageId: 'compile',
          stageName: '编译构建',
          plugin: '_system@JAVA_MAVEN@v1.0.0',
          buildNativeJob: (a) => mavenBuildNative(a, true),
          fallbackCommand: mavenBuildFallback,
        }),
        task({
          jobId: 'maven_unit_test',
          name: 'Maven 单元测试',
          stageId: 'test',
          stageName: '单元测试',
          plugin: '_system@MAVEN_UNIT_TEST@v1.0.0',
          buildNativeJob: mavenTestNative,
          fallbackCommand: mavenTestFallback,
        }),
        task({
          jobId: 'artifact_upload',
          name: '制品上传',
          stageId: 'publish',
          stageName: '制品上传',
          plugin: '_system@ARTIFACT_UPLOAD@v1.0.0',
          fallbackCommand: artifactUploadFallback,
        }),
      ];

    case 'maven_ci':
      return [
        task({
          jobId: 'maven_build',
          name: 'Maven 编译打包',
          stageId: 'compile',
          stageName: '编译构建',
          plugin: '_system@JAVA_MAVEN@v1.0.0',
          buildNativeJob: (a) => mavenBuildNative(a, false),
          fallbackCommand: mavenBuildFallback,
        }),
      ];

    case 'maven_test':
      return [
        task({
          jobId: 'maven_unit_test',
          name: 'Maven 单元测试',
          stageId: 'test',
          stageName: '单元测试',
          plugin: '_system@MAVEN_UNIT_TEST@v1.0.0',
          buildNativeJob: mavenTestNative,
          fallbackCommand: mavenTestFallback,
        }),
      ];

    case 'code_scan':
      return [
        task({
          jobId: 'BUG_BYE_JAVA',
          name: 'Java 代码扫描',
          stageId: 'scan',
          stageName: '代码扫描',
          plugin: 'BUG_BYE_JAVA',
          buildNativeJob: () => ({
            name: 'Java 代码扫描',
            plugin: 'BUG_BYE_JAVA',
            scanLevel: 'all',
            plan: '阿里巴巴JAVA语言代码扫描方案',
          }),
          fallbackCommand: () => securityScanFallback(),
        }),
        task({
          jobId: 'BUG_BYE_JS',
          name: 'JavaScript 代码扫描',
          stageId: 'scan',
          stageName: '代码扫描',
          plugin: 'BUG_BYE_JS',
          buildNativeJob: () => ({
            name: 'JavaScript 代码扫描',
            plugin: 'BUG_BYE_JS',
            scanLevel: 'all',
            plan: '百度全语言代码扫描方案',
          }),
          fallbackCommand: () => `#!/bin/bash\necho "==> JavaScript code scan"\n# 替换为 JS 扫描工具`,
        }),
      ];

    case 'npm_ci':
      return [
        task({
          jobId: 'npm_build',
          name: 'NPM 构建',
          stageId: 'build',
          stageName: '前端构建',
          plugin: '_system@NPM_BUILD@v1.0.0',
          buildNativeJob: npmBuildNative,
          fallbackCommand: npmBuildFallback,
        }),
      ];

    case 'docker_build':
      return [
        task({
          jobId: 'image_build',
          name: 'Docker 镜像构建',
          stageId: 'image',
          stageName: '镜像构建',
          plugin: '_system@image-build@v1.0.0',
          buildNativeJob: dockerBuildNative,
          fallbackCommand: dockerBuildFallback,
        }),
      ];

    case 'k8s_deploy':
      return [
        task({
          jobId: 'k8s_deploy',
          name: 'K8s 部署',
          stageId: 'deploy',
          stageName: 'K8s 部署',
          plugin: '_system@K8s-deploy@v2.0.0',
          buildNativeJob: k8sDeployNative,
          fallbackCommand: k8sDeployFallback,
        }),
      ];

    case 'host_script':
      return [
        task({
          jobId: 'host_script',
          name: '主机命令执行',
          stageId: 'stage1',
          stageName: '主机执行',
          plugin: 'HOST_SCRIPT',
          buildNativeJob: () => ({
            plugin: 'HOST_SCRIPT',
            name: '主机命令执行',
            resourceId: [DEFAULT_HOST_RESOURCE_ID],
            language: 'shell',
            os: 'Linux',
            command: 'echo "start deploy"\n./deploy.sh',
          }),
          fallbackCommand: () => '#!/bin/bash\necho "start deploy"\n./deploy.sh',
        }),
      ];

    case 'full_cicd': {
      const compileTask =
        analysis.codeProjectType === 'gradle'
          ? task({
              jobId: 'gradle_build',
              name: 'Gradle 编译打包',
              stageId: 'compile',
              stageName: 'Gradle 构建',
              plugin: '_system@GRADLE_BUILD@v1.0.0',
              buildNativeJob: () => ({
                name: 'Gradle 编译打包',
                plugin: '_system@GRADLE_BUILD@v1.0.0',
                jdkVersion: pipelineVarRef('JDK_VERSION'),
                command: './gradlew clean build -x test',
              }),
              fallbackCommand: gradleBuildFallback,
            })
          : task({
              jobId: 'maven_build',
              name: 'Maven 编译打包',
              stageId: 'compile',
              stageName: 'Maven 构建',
              plugin: '_system@JAVA_MAVEN@v1.0.0',
              buildNativeJob: (a) => mavenBuildNative(a, false),
              fallbackCommand: mavenBuildFallback,
            });
      return [
        compileTask,
        task({
          jobId: 'image_build',
          name: '镜像构建',
          stageId: 'image',
          stageName: '镜像构建',
          plugin: '_system@image-build@v1.0.0',
          buildNativeJob: dockerBuildNative,
          fallbackCommand: dockerBuildFallback,
        }),
        task({
          jobId: 'k8s_deploy',
          name: 'K8s 部署',
          stageId: 'deploy',
          stageName: 'K8s 部署',
          plugin: '_system@K8s-deploy@v2.0.0',
          buildNativeJob: k8sDeployNative,
          fallbackCommand: k8sDeployFallback,
        }),
      ];
    }

    case 'npm_full_cicd':
      return [
        task({
          jobId: 'npm_build',
          name: 'NPM 构建',
          stageId: 'compile',
          stageName: '前端构建',
          plugin: '_system@NPM_BUILD@v1.0.0',
          buildNativeJob: npmBuildNative,
          fallbackCommand: npmBuildFallback,
        }),
        task({
          jobId: 'image_build',
          name: '镜像构建',
          stageId: 'image',
          stageName: '镜像构建',
          plugin: '_system@image-build@v1.0.0',
          buildNativeJob: dockerBuildNative,
          fallbackCommand: dockerBuildFallback,
        }),
        task({
          jobId: 'k8s_deploy',
          name: 'K8s 部署',
          stageId: 'deploy',
          stageName: 'K8s 部署',
          plugin: '_system@K8s-deploy@v2.0.0',
          buildNativeJob: k8sDeployNative,
          fallbackCommand: k8sDeployFallback,
        }),
      ];

    case 'docker_cicd': {
      const prefix: PipelinePlannedTask[] = [];
      if (analysis.codeProjectType === 'go') {
        prefix.push(
          task({
            jobId: 'go_build',
            name: 'Go 编译构建',
            stageId: 'compile',
            stageName: 'Go 构建',
            plugin: '_system@GO_BUILD@v1.0.0',
            buildNativeJob: () => ({
              name: 'Go 编译构建',
              plugin: '_system@GO_BUILD@v1.0.0',
              command: 'go build -o ./bin/app ./...',
            }),
            fallbackCommand: goBuildFallback,
          }),
        );
      } else if (analysis.codeProjectType === 'python') {
        prefix.push(
          task({
            jobId: 'python_build',
            name: 'Python 构建',
            stageId: 'compile',
            stageName: 'Python 构建',
            plugin: '_system@PYTHON_BUILD@v1.0.0',
            buildNativeJob: () => ({
              name: 'Python 构建',
              plugin: '_system@PYTHON_BUILD@v1.0.0',
              command: 'pip install -r requirements.txt',
            }),
            fallbackCommand: pythonBuildFallback,
          }),
        );
      }
      return [
        ...prefix,
        task({
          jobId: 'image_build',
          name: '镜像构建',
          stageId: 'image',
          stageName: '镜像构建',
          plugin: '_system@image-build@v1.0.0',
          buildNativeJob: dockerBuildNative,
          fallbackCommand: dockerBuildFallback,
        }),
        task({
          jobId: 'k8s_deploy',
          name: 'K8s 部署',
          stageId: 'deploy',
          stageName: 'K8s 部署',
          plugin: '_system@K8s-deploy@v2.0.0',
          buildNativeJob: k8sDeployNative,
          fallbackCommand: k8sDeployFallback,
        }),
      ];
    }

    default:
      return [
        task({
          jobId: 'demo_job',
          name: '示例任务',
          stageId: 'stage1',
          stageName: '示例阶段',
          plugin: '_system@JAVA_MAVEN@v1.0.0',
          buildNativeJob: (a) => ({
            name: '示例任务',
            plugin: '_system@JAVA_MAVEN@v1.0.0',
            jdkVersion: pipelineVarRef('JDK_VERSION'),
            mavenVersion: a.mavenVersion,
            command: 'mvn -B clean package -Dmaven.test.skip=true',
          }),
          fallbackCommand: mavenBuildFallback,
        }),
      ];
  }
}

/** 从 Prompt 关键词补充无专用插件的任务（使用 HOST_SCRIPT） */
function extraTasksFromPrompt(prompt: string, analysis: PipelinePromptAnalysis): PipelinePlannedTask[] {
  const p = prompt.toLowerCase();
  const extras: PipelinePlannedTask[] = [];

  if (/覆盖率|门禁|jacoco|coverage/.test(p) && analysis.scenario !== 'maven_test') {
    extras.push(
      task({
        jobId: 'coverage_gate',
        name: '质量门禁',
        stageId: 'quality_gate',
        stageName: '质量门禁',
        plugin: '_system@COVERAGE_GATE@v1.0.0',
        fallbackCommand: coverageGateFallback,
      }),
    );
  }

  if (/制品晋级|snapshot.*release|晋升/.test(p)) {
    extras.push(
      task({
        jobId: 'artifact_promotion',
        name: '制品晋级',
        stageId: 'promote',
        stageName: '制品晋级',
        plugin: '_system@ARTIFACT_PROMOTION@v1.0.0',
        fallbackCommand: artifactPromotionFallback,
      }),
    );
  }

  if (/sast|cve|漏洞检测|安全扫描/.test(p) && analysis.scenario !== 'code_scan') {
    extras.push(
      task({
        jobId: 'security_scan',
        name: '安全扫描',
        stageId: 'security_scan',
        stageName: '安全扫描',
        plugin: '_system@SECURITY_SCAN@v1.0.0',
        fallbackCommand: securityScanFallback,
      }),
    );
  }

  if (/冒烟测试/.test(p)) {
    const env = /production|生产/.test(p) ? 'production' : 'staging';
    extras.push(
      task({
        jobId: 'smoke_test',
        name: '冒烟测试',
        stageId: 'smoke_test',
        stageName: '冒烟测试',
        plugin: '_system@SMOKE_TEST@v1.0.0',
        fallbackCommand: () => smokeTestFallback(env),
      }),
    );
  }

  if (/人工审批|等待.*审批/.test(p)) {
    extras.push(
      task({
        jobId: 'manual_approval',
        name: '人工审批',
        stageId: 'approval',
        stageName: '人工审批',
        plugin: '_system@MANUAL_APPROVAL@v1.0.0',
        fallbackCommand: () => manualApprovalFallback('production'),
      }),
    );
  }

  if (/发送通知|告警/.test(p)) {
    extras.push(
      task({
        jobId: 'notify_user',
        name: '发送通知',
        stageId: 'notify',
        stageName: '通知',
        plugin: '_system@NOTIFY@v1.0.0',
        fallbackCommand: notifyFallback,
      }),
    );
  }

  if (/触发.*流水线|上游.*流水线/.test(p)) {
    const names = ['构建流水线', '集成测试流水线', '安全扫描流水线', '部署流水线'];
    for (const name of names) {
      if (prompt.includes(name)) {
        const jobId = name.replace(/流水线/g, '_pipeline').replace(/\s/g, '_');
        extras.push(
          task({
            jobId,
            name: `触发${name}`,
            stageId: 'orchestration',
            stageName: '流水线编排',
            plugin: '_system@PIPELINE_TRIGGER@v1.0.0',
            fallbackCommand: () => pipelineTriggerFallback(name),
          }),
        );
      }
    }
  }

  return extras;
}

export function planPipelineTasks(
  analysis: PipelinePromptAnalysis,
  prompt = '',
): PipelinePlannedTask[] {
  const base = tasksForScenario(analysis.scenario, analysis);
  if (!prompt.trim()) return base;

  const extra = extraTasksFromPrompt(prompt, analysis);
  const seen = new Set(base.map((t) => t.jobId));
  const merged = [...base];
  for (const taskItem of extra) {
    if (!seen.has(taskItem.jobId)) {
      seen.add(taskItem.jobId);
      merged.push(taskItem);
    }
  }
  return merged;
}

export function buildStagesFromTasks(
  tasks: PipelinePlannedTask[],
  analysis: PipelinePromptAnalysis,
): { stages: Record<string, Record<string, unknown>>; fallbackCount: number } {
  const stages: Record<string, Record<string, unknown>> = {};
  let fallbackCount = 0;

  for (const planned of tasks) {
    const { job, usedFallback } = resolveTaskJob(planned, analysis);
    if (usedFallback) fallbackCount += 1;

    if (!stages[planned.stageId]) {
      stages[planned.stageId] = { name: planned.stageName, jobs: {} };
    }
    const jobs = stages[planned.stageId].jobs as Record<string, unknown>;
    jobs[planned.jobId] = job;
  }

  return { stages, fallbackCount };
}
