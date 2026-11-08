import {
  AppstoreOutlined,
  BranchesOutlined,
  CodeOutlined,
  DatabaseOutlined,
  DeploymentUnitOutlined,
  GitlabOutlined,
  InboxOutlined,
  SolutionOutlined,
} from '@ant-design/icons';
import type { PipelineSourceKind } from '../../data/mockPipelineSources';

/**
 * 源类型 → 线性图标。
 * 统一继承父级文字色（灰阶 → hover/选中转品牌紫），不按类型上彩色：
 * 同屏最多三个源，类型已在文字里写明，再给五颜六色的图标只是噪音。
 */
export const SOURCE_ICONS: Record<PipelineSourceKind, React.ReactNode> = {
  code: <CodeOutlined />,
  gitlab: <GitlabOutlined />,
  svn: <BranchesOutlined />,
  gerrit: <SolutionOutlined />,
  repo: <DatabaseOutlined />,
  jfrog: <InboxOutlined />,
  pipeline: <DeploymentUnitOutlined />,
  delivery: <AppstoreOutlined />,
};
