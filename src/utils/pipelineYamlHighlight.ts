function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightValue(value: string): string {
  const trimmed = value.trimStart();
  if (trimmed.startsWith('#')) {
    return `<span class="yaml-hl-comment">${escapeHtml(value)}</span>`;
  }
  if (/^["']/.test(trimmed)) {
    return `<span class="yaml-hl-string">${escapeHtml(value)}</span>`;
  }
  return `<span class="yaml-hl-value">${escapeHtml(value)}</span>`;
}

/** 将单行 YAML 转为带语法高亮的 HTML */
export function highlightYamlLine(line: string): string {
  const raw = line || ' ';
  if (/^\s*#/.test(raw)) {
    return `<span class="yaml-hl-comment">${escapeHtml(raw)}</span>`;
  }

  const keyMatch = raw.match(/^(\s*)([a-zA-Z_][\w-]*)(\s*:\s*)(.*)$/);
  if (keyMatch) {
    const [, indent, key, colon, rest] = keyMatch;
    return `${escapeHtml(indent)}<span class="yaml-hl-key">${escapeHtml(key)}</span>${escapeHtml(colon)}${highlightValue(rest)}`;
  }

  if (/^\s*-\s+/.test(raw)) {
    const listMatch = raw.match(/^(\s*-\s+)(.*)$/);
    if (listMatch) {
      return `${escapeHtml(listMatch[1])}${highlightValue(listMatch[2])}`;
    }
  }

  return escapeHtml(raw);
}
