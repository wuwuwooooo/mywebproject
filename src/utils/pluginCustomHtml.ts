/**
 * 结果卡片「自定义 HTML」组件：演示用多维表格。
 * 当组件值引用后端参数（如 ${value}）时，预览区按此 HTML 渲染。
 */
export const DEMO_CUSTOM_HTML_MULTI_TABLE = `
<table class="plugin-dev__html-table">
  <thead>
    <tr>
      <th rowspan="2">模块</th>
      <th colspan="2">单元测试</th>
      <th colspan="2">覆盖率</th>
      <th rowspan="2">结论</th>
    </tr>
    <tr>
      <th>通过</th>
      <th>失败</th>
      <th>行覆盖</th>
      <th>分支覆盖</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>common</td>
      <td>128</td>
      <td>0</td>
      <td>96%</td>
      <td>91%</td>
      <td>通过</td>
    </tr>
    <tr>
      <td>service</td>
      <td>86</td>
      <td>2</td>
      <td>88%</td>
      <td>79%</td>
      <td>关注</td>
    </tr>
    <tr>
      <td>web</td>
      <td>54</td>
      <td>1</td>
      <td>82%</td>
      <td>74%</td>
      <td>关注</td>
    </tr>
    <tr>
      <td>api</td>
      <td>41</td>
      <td>0</td>
      <td>93%</td>
      <td>87%</td>
      <td>通过</td>
    </tr>
  </tbody>
</table>
`.trim();

/** 判断字符串是否像 HTML 片段 */
export function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value.trim());
}

/** 判断是否为 ${param} 形式的参数引用 */
export function isParamReference(value: string): boolean {
  return /^\$\{\w+\}$/.test(value.trim());
}

/**
 * 解析自定义 HTML 组件在结果预览中应渲染的内容。
 * - 参数引用：展示演示多维表格（模拟后端返回 HTML）
 * - 直接写 HTML：原样渲染
 * - 空值：返回空
 */
export function resolveCustomHtmlPreview(defaultValue?: string): string {
  const raw = defaultValue?.trim() ?? '';
  if (!raw) return '';
  if (isParamReference(raw)) return DEMO_CUSTOM_HTML_MULTI_TABLE;
  if (looksLikeHtml(raw)) return raw;
  return '';
}
