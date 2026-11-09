/**
 * 参数设计页「资源参数引用」说明数据
 *
 * 凭证 / 主机 / 板载属于平台托管的资源类参数：任务里只写资源标识，
 * 执行时由平台解析成鉴权信息或执行目标，密钥与明文不进入 YAML、日志与界面回显。
 */
export interface PipelineResourceRefDoc {
  /** 资源类型名称 */
  kind: string;
  /** 引用写法（格式模板，唯一标识部分需用户替换成自己的） */
  pattern: string;
  /** 引用示例 */
  example: string;
  /** 唯一标识从哪个管理页面查看 */
  source: string;
  /** 运行时行为 */
  behavior: string;
}

export const PIPELINE_RESOURCE_REF_DOCS: PipelineResourceRefDoc[] = [
  {
    kind: '凭证',
    pattern: '${凭证唯一标识}',
    example: '${CREDEN_sitRepo}',
    source: '凭证管理页面',
    behavior:
      '按凭证类型自动注入鉴权信息（代码仓库、镜像仓库、K8s 集群、制品库等），脚本可直接拉取、登录或推送；密钥明文不进入 YAML、脚本与日志。标识需全局唯一，跨个人 / 空间 / 企业三级统一寻址',
  },
  {
    kind: '主机',
    pattern: '${主机唯一标识}',
    example: '${b2b3c4d5}',
    source: '主机管理页面',
    behavior:
      '任务调度到该主机上执行，等价于在「主机命令执行」任务里指定主机；主机离线或越权时保存与运行前拦截',
  },
  {
    kind: '板载',
    pattern: '${板载唯一标识}',
    example: '${rk3588-board-01}',
    source: '板载管理页面',
    behavior:
      '刷机、串口指令、上下电作用于该开发板，按板载上绑定的智能电源与串口服务器下发，无需在脚本里写 IP 与端口',
  },
];

/** 资源参数与普通参数并存时的取值说明 */
export const PIPELINE_RESOURCE_REF_HINT =
  '引用写法是格式模板，唯一标识各不相同，需从对应的管理页面获取后再写进任务，这里不提供复制。资源标识优先生效：能匹配到凭证 / 主机 / 板载时按资源解析，匹配不到才当作普通参数取值，因此资源标识不要与全局参数重名。资源参数不参与「运行参数」覆盖，执行时不能临时改指向，避免误用生产资源。凭证标识在所有级别内全局唯一，无需也无法用级别前缀区分。';
