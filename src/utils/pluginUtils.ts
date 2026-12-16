import type { PluginCategory } from '../data/mockPlugins';

/**
 * 插件图标可选底色 —— 私有化色板（v7.0 统一 UI 设计）。
 *
 * 原来用的是 antd v5 默认色板（#1677ff / #52c41a / #722ed1 / #faad14 / #eb2f96 / #13c2c2 / #0958d9），
 * 那是公有云的蓝绿紫，与私有化全家桶（blue6 #0c62ff / green #09b866 / purple #5b42ff /
 * gold #ffaa0c / magenta #f23dad / cyan #0cc0f2）并排时明显不是一个体系：
 * 私有化的蓝偏正蓝、绿更冷、紫更沉，旧色板放在同一屏里会显得发灰。
 * 图标底色是品牌表达，取 primitives 里的辅助色原值，不插中间色。
 */
const ICON_COLORS = ['#0c62ff', '#09b866', '#5b42ff', '#ffaa0c', '#f23dad', '#0cc0f2', '#0045d9'];

export const PLUGIN_ICON_COLORS = ICON_COLORS;

/** 短语优先替换（长匹配优先） */
const PHRASE_TO_ENGLISH: Array<{ pattern: RegExp; english: string }> = [
  { pattern: /http\s*api/gi, english: 'http_api' },
  { pattern: /api\s*调用/gi, english: 'api_call' },
  { pattern: /rest\s*api/gi, english: 'rest_api' },
  { pattern: /webhook/gi, english: 'webhook' },
  { pattern: /sonarqube/gi, english: 'sonarqube' },
  { pattern: /sonar\s*qube/gi, english: 'sonarqube' },
  { pattern: /maven/gi, english: 'maven' },
  { pattern: /gradle/gi, english: 'gradle' },
  { pattern: /npm/gi, english: 'npm' },
  { pattern: /docker/gi, english: 'docker' },
  { pattern: /k8s/gi, english: 'k8s' },
  { pattern: /kubernetes/gi, english: 'kubernetes' },
  { pattern: /jenkins/gi, english: 'jenkins' },
  { pattern: /gitlab/gi, english: 'gitlab' },
  { pattern: /github/gi, english: 'github' },
  { pattern: /dingtalk/gi, english: 'dingtalk' },
  { pattern: /钉钉/g, english: 'dingtalk' },
  { pattern: /飞书/g, english: 'feishu' },
  { pattern: /企业微信/g, english: 'wecom' },
  { pattern: /微信/g, english: 'wechat' },
  { pattern: /shell\s*脚本/gi, english: 'shell_script' },
  { pattern: /shell/gi, english: 'shell' },
  { pattern: /groovy/gi, english: 'groovy' },
  { pattern: /python/gi, english: 'python' },
  { pattern: /node\.?js/gi, english: 'nodejs' },
  { pattern: /java/gi, english: 'java' },
  { pattern: /go语言|golang/gi, english: 'golang' },
  { pattern: /第三方平台/g, english: 'third_party_platform' },
  { pattern: /测试套件/g, english: 'test_suite' },
  { pattern: /代码扫描/g, english: 'code_scan' },
  { pattern: /安全扫描/g, english: 'security_scan' },
  { pattern: /质量门禁/g, english: 'quality_gate' },
  { pattern: /回调解析/g, english: 'callback_parse' },
  { pattern: /产物上传/g, english: 'artifact_upload' },
  { pattern: /代码克隆/g, english: 'code_clone' },
  { pattern: /自定义插件/g, english: 'custom_plugin' },
  { pattern: /ai\s*新插件/gi, english: 'ai_new_plugin' },
  { pattern: /ai\s*插件/gi, english: 'ai_plugin' },
];

/** 中文词 → 英文词（用于剩余中文片段） */
const WORD_TO_ENGLISH: Record<string, string> = {
  插件: 'plugin',
  调用: 'call',
  请求: 'request',
  响应: 'response',
  构建: 'build',
  编译: 'compile',
  部署: 'deploy',
  发布: 'release',
  扫描: 'scan',
  通知: 'notify',
  消息: 'message',
  测试: 'test',
  执行: 'execute',
  脚本: 'script',
  自定义: 'custom',
  工具: 'tool',
  第三方: 'third_party',
  平台: 'platform',
  结果: 'result',
  参数: 'param',
  环境: 'env',
  主机: 'host',
  代码: 'code',
  新建: 'new',
  创建: 'create',
  生成: 'generate',
  计算: 'compute',
  相加: 'add',
  流水线: 'pipeline',
  套件: 'suite',
  凭证: 'credential',
  访问: 'access',
  方法: 'method',
  地址: 'url',
  接口: 'api',
  服务: 'service',
  任务: 'task',
  步骤: 'step',
  表单: 'form',
  字段: 'field',
  配置: 'config',
  解析: 'parse',
  回调: 'callback',
  上传: 'upload',
  下载: 'download',
  克隆: 'clone',
  镜像: 'image',
  资源: 'resource',
  集群: 'cluster',
  容器: 'container',
  制品: 'artifact',
  报告: 'report',
  日志: 'log',
  超时: 'timeout',
  重试: 'retry',
  认证: 'auth',
  密钥: 'secret',
  令牌: 'token',
  新: 'new',
  智能: 'smart',
  自动: 'auto',
  远程: 'remote',
  本地: 'local',
  数据: 'data',
  文件: 'file',
  网络: 'network',
  连接: 'connect',
  检查: 'check',
  校验: 'validate',
  转换: 'convert',
  处理: 'process',
  管理: 'manage',
  监控: 'monitor',
  告警: 'alert',
  集成: 'integration',
  同步: 'sync',
  异步: 'async',
  批量: 'batch',
  单: 'single',
  多: 'multi',
  两: 'two',
  数: 'number',
  数字: 'number',
  输入: 'input',
  输出: 'output',
  内容: 'content',
  描述: 'description',
  名称: 'name',
  标识: 'id',
  版本: 'version',
  类型: 'type',
  状态: 'status',
  成功: 'success',
  失败: 'failure',
  错误: 'error',
  默认: 'default',
  高级: 'advanced',
  基础: 'basic',
  通用: 'generic',
  示例: 'example',
  模板: 'template',
  引擎: 'engine',
  驱动: 'driver',
  代理: 'proxy',
  网关: 'gateway',
  数据库: 'database',
  存储: 'storage',
  缓存: 'cache',
  队列: 'queue',
  事件: 'event',
  触发: 'trigger',
  调度: 'schedule',
  运行: 'run',
  启动: 'start',
  停止: 'stop',
  重启: 'restart',
  安装: 'install',
  卸载: 'uninstall',
  升级: 'upgrade',
  回滚: 'rollback',
  备份: 'backup',
  恢复: 'restore',
  清理: 'clean',
  删除: 'delete',
  更新: 'update',
  查询: 'query',
  搜索: 'search',
  过滤: 'filter',
  排序: 'sort',
  合并: 'merge',
  拆分: 'split',
  打包: 'package',
  签名: 'sign',
  加密: 'encrypt',
  解密: 'decrypt',
  压缩: 'compress',
  解压: 'decompress',
  推送: 'push',
  拉取: 'pull',
  拉: 'pull',
  推: 'push',
  体: 'body',
  头: 'header',
  和: 'and',
  与: 'and',
  或: 'or',
  的: '',
  一个: '',
  进行: '',
  需要: '',
  支持: 'support',
  展示: 'display',
  显示: 'display',
  在: '',
  将: '',
  把: '',
  用: 'use',
  使用: 'use',
  通过: 'via',
  到: 'to',
  从: 'from',
  为: 'for',
  并: 'and',
  及: 'and',
  等: '',
  中: '',
  后: 'after',
  前: 'before',
  时: 'when',
  可以: 'can',
  能够: 'can',
  完成: 'complete',
  实现: 'implement',
  提供: 'provide',
  获取: 'get',
  发送: 'send',
  接收: 'receive',
  保存: 'save',
  加载: 'load',
  导入: 'import',
  导出: 'export',
};

function flushLatinBuffer(buffer: string, tokens: string[]) {
  if (!buffer) return;
  const parts = buffer
    .split(/[^a-zA-Z0-9]+/)
    .map((s) => s.toLowerCase())
    .filter((s) => s.length > 0);
  tokens.push(...parts);
}

function translateChineseSegment(text: string, tokens: string[]) {
  let remaining = text;
  while (remaining.length > 0) {
    let matched = false;
    for (let len = Math.min(6, remaining.length); len >= 1; len -= 1) {
      const chunk = remaining.slice(0, len);
      const en = WORD_TO_ENGLISH[chunk];
      if (en !== undefined) {
        if (en) tokens.push(en);
        remaining = remaining.slice(len);
        matched = true;
        break;
      }
    }
    if (!matched) {
      remaining = remaining.slice(1);
    }
  }
}

/**
 * 从插件名称生成标识：保留英文名/缩写，中文按词义译为英文 slug（非拼音）
 */
export function generatePluginIdentifierFromEnglishName(name: string): string {
  let normalized = name.trim();
  if (!normalized) return 'plugin';

  for (const { pattern, english } of PHRASE_TO_ENGLISH) {
    normalized = normalized.replace(pattern, ` ${english} `);
  }

  const tokens: string[] = [];
  let latinBuffer = '';
  let chineseBuffer = '';

  const flushChinese = () => {
    if (!chineseBuffer) return;
    translateChineseSegment(chineseBuffer, tokens);
    chineseBuffer = '';
  };

  for (const char of normalized) {
    if (/[\u4e00-\u9fff]/.test(char)) {
      flushLatinBuffer(latinBuffer, tokens);
      latinBuffer = '';
      chineseBuffer += char;
    } else if (/[a-zA-Z0-9]/.test(char)) {
      flushChinese();
      latinBuffer += char;
    } else {
      flushLatinBuffer(latinBuffer, tokens);
      latinBuffer = '';
      flushChinese();
    }
  }
  flushLatinBuffer(latinBuffer, tokens);
  flushChinese();

  let slug = tokens
    .join('_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  if (slug.length < 2) {
    slug = `plugin_${Date.now().toString(36).slice(-6)}`;
  }

  return slug;
}

/** 从插件名称生成默认标识（英文名 slug） */
export function generatePluginIdentifier(name: string): string {
  return generatePluginIdentifierFromEnglishName(name);
}

/** @deprecated 使用英文名规则，保留别名兼容旧调用 */
export function generatePluginIdentifierFromPinyin(name: string): string {
  return generatePluginIdentifierFromEnglishName(name);
}

/** 图标文字：名称前 4 字或空格前第一个单词 */
export function getPluginIconText(name: string): string {
  const trimmed = name.trim();
  const firstWord = trimmed.split(/\s+/)[0];
  if (/^[\u4e00-\u9fff]/.test(firstWord)) {
    return firstWord.slice(0, 4);
  }
  return firstWord.slice(0, 4).toUpperCase();
}

export function getRandomIconColor(seed?: string): string {
  if (!seed) return ICON_COLORS[Math.floor(Math.random() * ICON_COLORS.length)];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return ICON_COLORS[Math.abs(hash) % ICON_COLORS.length];
}

export function validatePluginName(name: string): string | null {
  const len = name.trim().length;
  if (len < 2 || len > 30) return '插件名称支持 2-30 个字符';
  return null;
}

export function validatePluginIdentifier(identifier: string): string | null {
  if (!identifier.trim()) return '请输入插件标识';
  if (!/^[a-zA-Z0-9_-]+$/.test(identifier)) return '标识仅支持字母、数字、下划线和连字符';
  return null;
}

const PLUGIN_IDENTIFIER_CAPTURE = '([a-zA-Z][a-zA-Z0-9_-]{0,62})';

/** 从 Prompt 提取用户显式指定的插件标识 */
export function extractPluginIdentifierFromPrompt(prompt: string): string | null {
  const patterns = [
    new RegExp(`(?:插件)?标识[是为：:\\s]+[\`"']?${PLUGIN_IDENTIFIER_CAPTURE}`, 'i'),
    new RegExp(`identifier[是为：:\\s]+[\`"']?${PLUGIN_IDENTIFIER_CAPTURE}`, 'i'),
    new RegExp(`(?:标识|identifier)\\s*改为\\s*[\`"']?${PLUGIN_IDENTIFIER_CAPTURE}`, 'i'),
    new RegExp(`(?:标识|identifier)\\s*(?:设为|换成|调整为|改成)\\s*[\`"']?${PLUGIN_IDENTIFIER_CAPTURE}`, 'i'),
  ];
  for (const re of patterns) {
    const match = prompt.match(re);
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

/** 显式标识是否格式合法且在企业内唯一（排除当前草稿） */
export function canUseExplicitPluginIdentifier(
  identifier: string,
  existingIdentifiers: string[],
): boolean {
  const trimmed = identifier.trim();
  if (validatePluginIdentifier(trimmed)) return false;
  return !existingIdentifiers.includes(trimmed);
}

/** 确认阶段：从底部 Prompt 解析插件标识调整（仅标识，不含名称） */
export function parsePluginIdentifierAdjustment(prompt: string): string | null {
  const trimmed = prompt.trim();
  const explicitId = extractPluginIdentifierFromPrompt(trimmed);
  if (explicitId) return explicitId;
  if (/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(trimmed)) return trimmed;
  return null;
}

/** @deprecated 确认阶段仅允许调整标识，请使用 parsePluginIdentifierAdjustment */
export function parsePluginInfoAdjustment(
  prompt: string,
  current: { name: string; identifier: string },
): Partial<{ name: string; identifier: string }> | null {
  const trimmed = prompt.trim();
  const patch: Partial<{ name: string; identifier: string }> = {};

  const namePatterns = [
    /(?:插件)?名称[是为：:\s]+[「"']?([^「"'\n，,。]{2,30})/,
    /名称\s*(?:改为|设为|换成|改成|调整为)\s*[「"']?([^「"'\n，,。]{2,30})/,
  ];
  for (const re of namePatterns) {
    const match = trimmed.match(re);
    if (match?.[1]) {
      patch.name = match[1].trim();
      break;
    }
  }

  const explicitId = extractPluginIdentifierFromPrompt(trimmed);
  if (explicitId) {
    patch.identifier = explicitId;
  } else if (/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(trimmed)) {
    patch.identifier = trimmed;
  }

  if (Object.keys(patch).length === 0) return null;

  return {
    name: patch.name ?? current.name,
    identifier: patch.identifier ?? current.identifier,
  };
}

export function validatePluginDescription(desc: string): string | null {
  if (desc.length > 50) return '插件简介不超过 50 个字符';
  return null;
}

export const PLUGIN_CATEGORY_OPTIONS: { value: Exclude<PluginCategory, 'all'>; label: string }[] = [
  { value: 'security', label: '安全扫描' },
  { value: 'test', label: '测试' },
  { value: 'build', label: '编译构建' },
  { value: 'deploy', label: '发布部署' },
  { value: 'tool', label: '工具' },
];

export function validatePluginVersion(version: string): string | null {
  const trimmed = version.trim();
  if (!trimmed) return '请输入版本号';
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return '版本号仅支持字母、数字、"."、"_"、"-"';
  }
  return null;
}

export function validateVersionDescription(desc: string): string | null {
  if (!desc.trim()) return '请输入版本说明';
  if (desc.length > 300) return '版本说明不超过 300 个字符';
  return null;
}

/** 展示最新动态时间，兼容仅日期的 Mock 数据 */
export function formatPluginActivityTime(updatedAt: string): string {
  return updatedAt.includes(' ') ? updatedAt : `${updatedAt} 14:40:52`;
}
