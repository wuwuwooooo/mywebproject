/**
 * 「凭证在任务中的使用」示例数据
 *
 * 目的不是教语法，而是让用户看清三件事：
 *   脚本里写的是引用 → 运行时被替换成鉴权信息 → 日志里只看到 ****
 * 因此示例按「一段真实任务脚本 + 运行时解析对照 + 三个解析时机」组织。
 */

export interface CredentialDemoLine {
  /** comment 为注释行，弱化展示；code 为可执行行 */
  kind: 'comment' | 'code';
  text: string;
}

export interface CredentialRuntimeRow {
  /** 脚本里的写法 */
  ref: string;
  /** 执行时替换成什么 */
  resolved: string;
  /** 补充说明 */
  note: string;
}

export interface CredentialDemoStep {
  /** 时机 */
  title: string;
  /** 该时机下发生了什么 */
  detail: string;
}

/** 示例任务名 */
export const CREDENTIAL_DEMO_TASK = 'Maven 编译构建';

/** 示例用到的凭证标识 */
export const CREDENTIAL_DEMO_KEY = 'CREDEN_sitRepo';

/** 示例凭证的类型，决定它在脚本里展开成什么 */
export const CREDENTIAL_DEMO_TYPE = '通用凭证 · 访问令牌';

/**
 * 示例脚本：拉私有仓库 → 编译构建 → 推镜像。
 * 三处引用分别落在「仓库地址的密码位」「镜像标签」「docker login 的 stdin」，
 * 覆盖凭证在任务里最常见的三种落点。
 */
export const CREDENTIAL_DEMO_SCRIPT: CredentialDemoLine[] = [
  { kind: 'comment', text: '# ① 拉取私有仓库：凭证的令牌值直接放进仓库地址的鉴权位' },
  {
    kind: 'code',
    text: 'git clone https://oauth2:${CREDEN_sitRepo}@git.example.com/osc/demo.git',
  },
  { kind: 'code', text: 'cd demo' },
  { kind: 'comment', text: '' },
  { kind: 'comment', text: '# ② 编译构建：全局参数与系统参数照常引用，和凭证互不影响' },
  { kind: 'code', text: 'mvn -B clean package -DskipTests' },
  {
    kind: 'code',
    text: 'docker build -t registry.example.com/osc/demo:${CI_COMMIT_SHORT_SHA} .',
  },
  { kind: 'comment', text: '' },
  { kind: 'comment', text: '# ③ 推送镜像：同一个凭证登录镜像仓库，脚本里不写任何字面量口令' },
  {
    kind: 'code',
    text: 'echo "${CREDEN_sitRepo}" | docker login registry.example.com -u oauth2 --password-stdin',
  },
  {
    kind: 'code',
    text: 'docker push registry.example.com/osc/demo:${CI_COMMIT_SHORT_SHA}',
  },
];

/** 运行时解析对照：让「引用」与「实际值」的差别一眼可见 */
export const CREDENTIAL_DEMO_RUNTIME: CredentialRuntimeRow[] = [
  {
    ref: '${CREDEN_sitRepo}',
    resolved: '凭证 sitRepo 的令牌值（加密存储，运行时解密后注入）',
    note: 'YAML 与界面上始终只有引用，看不到明文',
  },
  {
    ref: '${CI_COMMIT_SHORT_SHA}',
    resolved: '如 4f1c9a2e',
    note: '系统参数，由平台在每次构建时注入',
  },
];

/** 解析失败时的报错样例：凭证类问题要在运行前拦住，而不是跑到一半才失败 */
export const CREDENTIAL_DEMO_FAILURE =
  '任务开始前校验失败：凭证 CREDEN_sitRepo 不存在或已停用，请到凭证管理页面确认标识与状态';

/** 日志里看到的样子：证明令牌不会被打出来 */
export const CREDENTIAL_DEMO_LOG: CredentialDemoLine[] = [
  { kind: 'comment', text: '[INFO] 解析凭证 CREDEN_sitRepo … 成功（访问令牌，企业级）' },
  { kind: 'code', text: '[INFO] $ git clone https://oauth2:****@git.example.com/osc/demo.git' },
  { kind: 'code', text: "[INFO] Cloning into 'demo'... done." },
  { kind: 'comment', text: '[INFO] 解析凭证 CREDEN_sitRepo … 成功（访问令牌，企业级）' },
  { kind: 'code', text: '[INFO] $ echo "****" | docker login registry.example.com -u oauth2 --password-stdin' },
  { kind: 'code', text: '[INFO] Login Succeeded' },
];

/** 三个解析时机：保存 / 触发 / 执行 */
export const CREDENTIAL_DEMO_STEPS: CredentialDemoStep[] = [
  {
    title: '保存时',
    detail:
      'YAML 里只写入 ${CREDEN_sitRepo} 这个引用，凭证的令牌值不会落进流水线配置，配置被导出或复制也不泄密',
  },
  {
    title: '触发运行时',
    detail:
      '执行引擎按标识找到凭证，先校验操作人与该流水线是否具备使用权限；无权限或凭证已停用则任务直接失败，不会带着空值继续跑',
  },
  {
    title: '执行时',
    detail:
      '把引用替换成令牌后交给 Shell 执行，日志与界面回显统一替换为 ****，复制日志同样拿不到明文',
  },
];
