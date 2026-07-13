# 插件 with 自校验

组装 `job.with` 后，按本清单对照对应 `plugins/<PLUGIN_ID>/guide.md` 上半部分自检。无需依赖 skill 包外脚本。

与 [plugin-param-assembly.md](plugin-param-assembly.md) 配合使用。

## 校验流程

```
- [ ] 1. 确认 plugin ID 与 guide 一致
- [ ] 2. 逐项对照 guide「用户参数清单」
- [ ] 3. 应用联动规则（可配置条件列）
- [ ] 4. 检查未知键名与隐藏字段
- [ ] 5. 业务组件 value 对照 plugin-business-component-fields.md
```

## 规则

### 1. 参数键名

| 检查 | 处理 |
|------|------|
| `with` 中的键必须在 guide「用户参数清单」中存在 | 多余键删除或改回 guide 参数名 |
| 参数写在 `with` 下，不提升到 `variables` / `stage.variables` | 结构纠错 |

### 2. 联动可见性（可配置条件）

guide「可配置条件」列描述何时显示某参数。组装时：

1. **先写控制参数**（如 `authMethod`、`implementation`、`repoUrlType`）
2. 仅当条件满足时，才写入从属参数
3. 条件不满足时，**不要**写入该参数（即使 guide 中有该字段）

常见模式：

| 条件表述 | 含义 |
|----------|------|
| 无联动条件（始终显示） | 始终可写入 `with` |
| 当 `authMethod` = 凭证（`cert`）时显示 | 仅 `authMethod: cert` 时写入凭证相关字段 |
| 当 `implementation` = 主机（`1`）时显示 | 按 implementation 值决定主机选择字段是否出现 |

<HARD-GATE>
当前联动条件下不应出现的参数写入 `with`，视为错误（对应校验码 `HIDDEN_PARAM_PRESENT`）。
</HARD-GATE>

### 3. 必填参数

| 情况 | 处理 |
|------|------|
| guide 标记必填，且当前条件下可见，值未确定 | 使用 `TODO_<参数名>` 占位 |
| 值为 `TODO_*` | 视为已处理，不算缺失 |
| 可见且必填但键缺失或值为空 | 补键并填值或 `TODO_*` |

### 4. 业务组件

表单类型为业务组件时，除可见性/必填外，还须核对 value 结构：

- `AddCertificateSelect`：`id` 非空或 `TODO_CERTIFICATE_ID`
- `ArtifactBuild`（`pluginArtifactBuildPath`）：见 [plugin-business-component-fields.md#artifactbuild](plugin-business-component-fields.md#artifactbuild)
- 其他组件：见 component-fields 对应章节

### 5. 脚本参数

guide 中标注为脚本参数、通常由执行环境注入的字段，**默认不写入** `with`（除非 guide 明确要求用户配置）。

## 错误类型对照

自检时发现下列问题须修复后再输出 YAML：

| 类型 | 说明 | 修复 |
|------|------|------|
| `UNKNOWN_PARAM` | `with` 含 guide 未声明的键 | 删除或改正键名 |
| `HIDDEN_PARAM_PRESENT` | 联动条件下不应出现的参数 | 删除该键或调整控制参数 |
| `MISSING_REQUIRED` | 可见必填项缺失或为空 | 补值或 `TODO_<参数名>` |
| `INVALID_CERTIFICATE` | 凭证组件 `id` 为空 | 填有效 id 或 `TODO_CERTIFICATE_ID` |

## 无自动化脚本时

环境无校验 Tool 时：

1. 按本节 + guide 手工核对每个 job 的 `with`
2. 摘要段落校验句写 `YAML 结构已自检` 或 `未执行自动化校验`
3. 不确定项用 `TODO_*`，在 `pipeline-summary`「待替换参数」中说明
