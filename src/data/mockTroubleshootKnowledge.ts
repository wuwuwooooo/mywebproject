export type TroubleshootScenario =
  | 'maven-compile'
  | 'maven-test'
  | 'git-clone'
  | 'npm-install'
  | 'artifact-upload'
  | 'agent-offline'
  | 'generic';

export interface TroubleshootKnowledgeItem {
  id: string;
  scenario: TroubleshootScenario;
  scenarioLabel: string;
  status: 'published' | 'pending_review' | 'rejected';
  confidenceScore: number;
  verifiedBySme: boolean;
  tags: string[];
  logPatterns: RegExp[];
  intro: string;
  oneLineDiagnosis: string;
  goodNews?: string;
  rootCause: string;
  fixGuide: string;
  quickVerify?: string;
  errorQuickRef?: { keyword: string; diagnosis: string; checkItems: string }[];
  pluginId?: string;
  pluginIdentifier?: string;
}

export const TROUBLESHOOT_KNOWLEDGE_ITEMS: TroubleshootKnowledgeItem[] = [
  {
    id: 'sol-maven-compile-symbol',
    scenario: 'maven-compile',
    scenarioLabel: 'Maven 编译',
    status: 'published',
    confidenceScore: 96,
    verifiedBySme: true,
    tags: ['maven', 'compile', 'cannot-find-symbol'],
    logPatterns: [/cannot find symbol|Compilation failure|maven-compiler-plugin/i],
    intro: '你好，AI 分析了你的「Maven 编译」日志，问题定位在 mvn compile / mvn package 的编译环节。',
    oneLineDiagnosis:
      'Maven 编译失败，因为源代码引用了不存在的方法或字段，或依赖版本与源码不匹配。',
    goodNews: '好消息是，pom.xml 格式正确，Maven 已成功解析项目结构。',
    rootCause: `1. **源码问题**：语法错误、缺少 import、方法签名不匹配、或使用了未定义的类/变量。
2. **依赖问题**：pom.xml 中未声明依赖、版本冲突、或私服/远程仓库无法拉取依赖。
3. **环境问题**：JDK 版本与项目要求不一致、编码配置错误，或 Maven 本地仓库损坏。`,
    fixGuide: `**步骤1：定位编译错误**
1. 在日志中查找 \`[ERROR]\` 及 \`Cannot find symbol\`、\`package ... does not exist\` 等关键字。
2. 记录报错的**文件名**和**行号**，直接跳转到对应源码位置。

**步骤2：按错误类型修复**
1. **Cannot find symbol**：确认类/方法是否存在，修正 import 或补充 pom 依赖。
2. **JDK 版本不一致**：对齐 \`JDK_VERSION\` 变量与 pom.xml 中 \`java.version\`。
3. 本地执行 \`mvn clean compile -DskipTests\` 验证修复后再触发流水线。`,
    quickVerify: `\`\`\`bash
# 仅执行编译，快速验证
mvn clean compile

# 查看详细错误
mvn compile -e

# 检查 JDK 版本
java -version
mvn -version
\`\`\``,
    errorQuickRef: [
      { keyword: 'Cannot find symbol', diagnosis: '找不到符号', checkItems: '补充依赖、修正 import、检查类名/方法名' },
      { keyword: 'Unsupported class file major version', diagnosis: 'JDK 版本不兼容', checkItems: '统一 JDK 版本与 maven-compiler-plugin 配置' },
      { keyword: 'Could not resolve dependencies', diagnosis: '依赖拉取失败', checkItems: '网络、私服配置、镜像、凭证' },
    ],
  },
  {
    id: 'sol-20260126-repo-auth',
    scenario: 'artifact-upload',
    scenarioLabel: '制品发布',
    status: 'published',
    confidenceScore: 98,
    verifiedBySme: true,
    tags: ['artifact-upload', 'authentication-failure', 'nexus'],
    logPatterns: [/用户名和密码认证失败|401 Unauthorized|403 Forbidden|artifact.*upload/i],
    intro: '你好，AI 分析了你的「制品发布」日志，问题定位在上传环节。',
    oneLineDiagnosis:
      '上传制品到目标仓库失败，因为制品库拒绝了我们提供的用户名和密码（或 Token）。',
    goodNews: '好消息是，制品本身没问题，上游下载也成功了。',
    rootCause: `流水线用于登录制品库的凭证（用户名/密码/Token）不正确或已失效，或者该账号没有权限上传到目标仓库。

这通常意味着：
- 凭证本身错误或已过期
- 该服务账号没有对目标仓库的写入（Deploy/Upload）权限`,
    fixGuide: `**步骤1：检查凭证**（最常见原因）
1. 进入 CI/CD 平台的 **「设置」→「凭证管理」** 页面。
2. 找到用于连接制品库的那条凭证。
3. 确认是否已过期；如有疑问，重新生成 API Key/Token 并在平台更新。

**步骤2：检查仓库权限**
1. 登录制品库管理界面（Nexus/Artifactory）。
2. 确认 CI/CD 使用的账号是否拥有目标仓库的写入权限。`,
    quickVerify: `\`\`\`bash
# 替换 <USERNAME>:<PASSWORD> 为平台配置的凭证
curl -v -u '<USERNAME>:<PASSWORD>' --upload-file test.zip \\
  "https://repo.example.com/repository/your-repo/test-upload.tmp"

# 401 → 凭证错误；403 → 无写入权限；201 → 凭证有效
\`\`\``,
  },
  {
    id: 'sol-maven-test-surefire',
    scenario: 'maven-test',
    scenarioLabel: 'Maven 单元测试',
    status: 'published',
    confidenceScore: 95,
    verifiedBySme: true,
    tags: ['maven-test', 'surefire', 'junit'],
    logPatterns: [/Tests run:|surefire|AssertionError|ApplicationContext|mvn test/i],
    intro: '你好，AI 分析了你的「Maven 单元测试」日志，问题定位在 mvn test / surefire 执行环节。',
    oneLineDiagnosis:
      'Maven 单元测试失败，因为测试用例中存在断言失败、未捕获异常或 Spring 上下文加载异常。',
    goodNews: '好消息是，项目能正常编译，测试框架（JUnit/Surefire）已正确配置。',
    rootCause: `1. **断言/业务逻辑问题**：测试用例预期与实际不一致，或被测代码变更未同步更新测试。
2. **Spring 上下文问题**：缺少 Bean、配置错误、或测试环境与运行环境不一致。
3. **依赖/环境问题**：Mock 配置不当、或外部资源（端口、文件）冲突。`,
    fixGuide: `**步骤1：定位失败用例**
1. 查看 surefire-reports 目录下的 XML/TXT 报告，找到 \`failureMessage\` 或 stacktrace。
2. 根据报错类名和方法名，定位到 \`src/test/java\` 中的对应测试类。

**步骤2：本地复现**
1. 执行 \`mvn test -Dtest=失败类名\` 单独运行失败用例。
2. 修复后提交，确保 CI 中再次执行 \`mvn test\` 通过。`,
    quickVerify: `\`\`\`bash
mvn test -Dtest=IndexControllerTest
mvn test -e
\`\`\``,
  },
  {
    id: 'sol-git-clone-ssh',
    scenario: 'git-clone',
    scenarioLabel: '源码拉取',
    status: 'published',
    confidenceScore: 96,
    verifiedBySme: true,
    tags: ['git-clone', 'ssh', 'publickey'],
    logPatterns: [/Permission denied \(publickey\)|git clone|Host key verification failed|Could not read from remote/i],
    intro: '你好，AI 分析了你的「源码拉取 / Git Clone (SSH)」日志，问题定位在克隆环节。',
    oneLineDiagnosis: '通过 SSH 克隆远程仓库失败，因为 SSH 公钥认证未通过（或无法连接 Git 服务器）。',
    goodNews: '好消息是，克隆命令本身语法正确，SSH URL 格式也没有明显错误。',
    rootCause: `1. **SSH 密钥问题**：私钥未配置、公钥未添加到 Git 平台，或密钥与目标平台不匹配。
2. **权限问题**：该 SSH 公钥对应的账号对仓库没有读权限。
3. **网络/Host Key 问题**：无法连通 Git 服务器，或 \`known_hosts\` 校验失败。`,
    fixGuide: `**步骤1：检查 SSH 密钥**
1. 进入 **「设置」→「凭证管理」**，确认公钥已添加到 Git 平台。
2. 确认私钥完整且为流水线所使用的密钥。

**步骤2：检查仓库权限**
1. 用该公钥对应账号登录 Git 平台，确认能访问目标仓库。`,
    quickVerify: `\`\`\`bash
git clone git@your-host:group/repo.git
ssh -T git@your-host
\`\`\``,
  },
  {
    id: 'sol-npm-install',
    scenario: 'npm-install',
    scenarioLabel: 'NPM 依赖安装',
    status: 'published',
    confidenceScore: 95,
    verifiedBySme: true,
    tags: ['npm', 'install', 'registry'],
    logPatterns: [/npm ERR!|npm ci|ENOTFOUND|peer dep|fetch failed/i],
    intro: '你好，AI 分析了你的「NPM 依赖安装」日志，问题定位在 npm install / npm ci 环节。',
    oneLineDiagnosis: '依赖安装失败，因为网络/镜像不可达、依赖版本冲突、或 Node/npm 版本与 lock 文件不兼容。',
    goodNews: '好消息是，package.json 格式正确，项目结构完整。',
    rootCause: `1. **网络/镜像问题**：npm registry 无法访问、镜像源配置错误、或私服凭证失效。
2. **依赖问题**：版本冲突、peer dependency 不满足、或 lock 文件与 package.json 不同步。
3. **环境问题**：Node/npm 版本过旧、磁盘空间不足、或权限不足。`,
    fixGuide: `**步骤1：定位错误关键字**
在日志中查找 \`npm ERR!\`、\`fetch failed\`、\`ENOTFOUND\`、\`peer dep\` 等。

**步骤2：按错误类型修复**
1. 网络超时：切换镜像或配置代理。
2. 401/403：检查 .npmrc 中的 token、私服凭证。`,
    quickVerify: `\`\`\`bash
npm config get registry
npm install --registry=https://registry.npmmirror.com
npm ci
\`\`\``,
  },
  {
    id: 'sol-agent-offline',
    scenario: 'agent-offline',
    scenarioLabel: '主机 Agent',
    status: 'published',
    confidenceScore: 97,
    verifiedBySme: true,
    tags: ['agent', 'host', 'shell', 'offline'],
    logPatterns: [/Agent离线|Agent offline|sa register error|code":912/i],
    intro: '你好，AI 分析了你的「Shell 脚本执行 / 主机任务」日志，问题定位在 Agent 注册与任务下发环节。',
    oneLineDiagnosis:
      '任务执行失败，因为目标主机上的 Pipe Agent 处于离线状态，引擎无法向其下发执行指令。',
    goodNews: '好消息是，流水线编排与脚本内容本身没有语法错误，问题出在运行资源侧。',
    rootCause: `1. **Agent 进程异常**：目标主机上的 Agent 未启动、崩溃或被防火墙拦截。
2. **主机资源变更**：主机被下线、IP 变更，或资源池中该 Agent 已被移除。
3. **网络连通性**：构建引擎与 Agent 之间网络不通，导致注册心跳失败。`,
    fixGuide: `**步骤1：确认 Agent 状态**
1. 进入 **产品配置 → Pipe 主机管理**，找到任务绑定的主机/Agent。
2. 检查 Agent 是否在线；若离线，登录主机重启 Agent 服务。

**步骤2：检查资源池配置**
1. 确认流水线任务引用的 \`resourceId\` / 主机标签仍指向可用资源。
2. 若主机已更换，更新流水线编排中的主机选择策略。

**步骤3：验证后重跑**
1. Agent 恢复在线后，重新触发该流水线运行。`,
    quickVerify: `\`\`\`bash
# 在目标主机检查 Agent 进程
systemctl status pipe-agent

# 查看 Agent 日志
tail -f /var/log/pipe-agent/agent.log
\`\`\``,
  },
];
