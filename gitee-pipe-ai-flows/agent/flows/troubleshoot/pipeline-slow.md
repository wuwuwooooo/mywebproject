# 流水线性能问题排错 - Flow

## 元信息
- **intent**: `troubleshoot.slow`
- **触发信号**: 太慢了、跑了好久、耗时太长、能不能快点、优化一下速度
- **priority**: medium
- **estimated_turns**: 2-4 轮

## 前置条件
- 用户有关联的流水线
- 有历史运行数据可供对比

---

## 槽位定义

### 自动收集（静默）

| 槽位 | 说明 | 获取方式 |
|------|------|---------|
| `pipeline_id` | 流水线 ID | 自动获取 |
| `recent_runs` | 最近运行记录 | pipeline-analyzer |
| `step_durations` | 各步骤耗时 | log-analyzer |
| `avg_duration` | 平均耗时 | pipeline-analyzer |
| `current_duration` | 当前运行耗时 | pipeline-analyzer |

---

## 排错步骤

### Step 1: 主动分析（静默执行）

**执行动作**：
1. 调用 `pipeline-analyzer` 获取最近 10 次运行数据
2. 调用 `log-analyzer` 分析各步骤耗时分布
3. 识别耗时异常点（与历史平均值对比）

### Step 2: 展示分析结果

**发现明显瓶颈时**：

```
🔍 分析了你的流水线 `{pipeline_name}` 最近 10 次运行

**平均耗时**：{avg_duration}（最近一次：{current_duration}）

**耗时分布**：
```
步骤                 耗时      占比
─────────────────────────────────
📦 代码拉取          12s       5%
🔨 Maven 编译       8min      40%   ⚠️ 瓶颈
🧪 单元测试         5min      25%
📊 SonarQube 扫描   4min      20%
🐳 Docker 构建      2min      10%
─────────────────────────────────
总计                20min
```

**主要瓶颈**：Maven 编译阶段（8 分钟，占 40%）

**优化建议**：

1. **方案 A（推荐）**：启用 Maven 依赖缓存
   - 预计效果：编译时间缩短 50%（8min → 4min）
   - 原理：缓存 ~/.m2/repository，避免重复下载

2. **方案 B**：使用并行编译
   - 预计效果：编译时间缩短 30%
   - 原理：`mvn -T 4 compile` 并行编译多模块

3. **方案 C**：升级到更大的构建机
   - 预计效果：整体提速 40%
   - 原理：更多 CPU/内存资源

需要我帮你应用哪个优化方案？
→ [应用方案 A] / [应用方案 B] / [应用方案 C] / [先看看就好]
```

**未发现明显瓶颈时**：

```
🔍 分析了你的流水线 `{pipeline_name}` 最近 10 次运行

**平均耗时**：{avg_duration}
**各步骤耗时均匀，没有明显瓶颈**

**可能的优化方向**：

1. **并行化**：目前质量扫描和构建是串行的，可以改为并行
   - 预计效果：总时间缩短 30%

2. **缓存依赖**：Maven/npm 依赖每次都重新下载
   - 预计效果：节省 2-3 分钟

3. **跳过不必要的步骤**：检测到每次都会跑 E2E 测试
   - 建议：只在 main 分支跑 E2E，PR 只跑单元测试

你觉得哪个方向想优化？
→ [并行化] / [缓存依赖] / [调整测试策略] / [先看看就好]
```

### Step 3: 执行优化

**调用 Skill**: `update-pipeline`

**传入参数**：
```json
{
  "action": "optimize_performance",
  "pipeline_id": "xxx",
  "optimization": {
    "type": "enable_cache",
    "config": {
      "cache_paths": ["~/.m2/repository"],
      "cache_key": "maven-${{ hashFiles('pom.xml') }}"
    }
  }
}
```

**执行结果展示**：
```
✅ 已启用 Maven 依赖缓存

**修改内容**：
- 添加缓存步骤：缓存 ~/.m2/repository
- 缓存 Key：基于 pom.xml 的 hash（依赖变更时自动刷新）

**预期效果**：
- 首次运行：正常耗时（需要建立缓存）
- 后续运行：编译时间预计缩短 50%

💡 下次运行后可以对比一下耗时变化
```

---

## 性能优化检查清单

| 检查项 | 检测方法 | 优化方案 |
|-------|---------|---------|
| 依赖未缓存 | 每次构建都下载依赖 | 启用缓存（Maven/npm/pip） |
| 串行执行 | 独立步骤顺序执行 | 改为并行执行 |
| 全量测试 | PR 也跑完整 E2E | 按分支策略调整测试范围 |
| 镜像每次重建 | Docker 层缓存未命中 | 优化 Dockerfile 层顺序 |
| 构建机资源不足 | CPU/内存使用率 > 90% | 升级构建机规格 |
| 日志过多 | 大量 debug 输出 | 调整日志级别 |
| 网络慢 | 依赖下载/镜像拉取慢 | 使用镜像源/代理 |

---

## 引用公共模块

- `flows/troubleshoot/_shared-troubleshoot.md` → 排错公共逻辑
- `flows/_shared/confirm-and-generate.md` → 确认优化方案
