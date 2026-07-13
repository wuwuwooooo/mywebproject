import type { ReactNode } from 'react';

function inlineDiffTagClass(content: string): string {
  if (content.startsWith('新增')) return 'plugin-ai-modify__inline-tag--added';
  if (content.startsWith('删除')) return 'plugin-ai-modify__inline-tag--removed';
  if (content.startsWith('更新')) return 'plugin-ai-modify__inline-tag--updated';
  return '';
}

function parseInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /(〔[^〕]+〕|\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('〔') && token.endsWith('〕')) {
      const inner = token.slice(1, -1);
      parts.push(
        <span
          key={`${match.index}-diff`}
          className={`plugin-ai-modify__inline-tag ${inlineDiffTagClass(inner)}`}
        >
          {inner}
        </span>,
      );
    } else if (token.startsWith('**')) {
      parts.push(<strong key={`${match.index}-b`}>{token.slice(2, -2)}</strong>);
    } else {
      parts.push(<code key={`${match.index}-c`}>{token.slice(1, -1)}</code>);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

function isTableRow(line: string): boolean {
  return line.trim().startsWith('|') && line.trim().endsWith('|');
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

export function renderSimpleMarkdown(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const nodes: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i += 1;
      continue;
    }

    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      nodes.push(
        <pre key={`pre-${key++}`} className="plugin-ai-md__pre">
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    if (isTableRow(line)) {
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        if (!isTableSeparator(lines[i])) {
          rows.push(parseTableRow(lines[i]));
        }
        i += 1;
      }
      if (rows.length > 0) {
        const [head, ...body] = rows;
        nodes.push(
          <div key={`table-${key++}`} className="plugin-ai-md__table-wrap">
            <table className="plugin-ai-md__table">
              <thead>
                <tr>
                  {head.map((cell, ci) => (
                    <th key={ci}>{parseInline(cell)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci}>{parseInline(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
      }
      continue;
    }

    if (line.startsWith('## ')) {
      nodes.push(
        <h2 key={`h2-${key++}`} className="plugin-ai-md__h2">{parseInline(line.slice(3))}</h2>,
      );
      i += 1;
      continue;
    }

    if (line.startsWith('### ')) {
      nodes.push(
        <h3 key={`h3-${key++}`} className="plugin-ai-md__h3">{parseInline(line.slice(4))}</h3>,
      );
      i += 1;
      continue;
    }

    if (line.startsWith('#### ')) {
      nodes.push(
        <h4 key={`h4-${key++}`} className="plugin-ai-md__h4">{parseInline(line.slice(5))}</h4>,
      );
      i += 1;
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      nodes.push(<hr key={`hr-${key++}`} className="plugin-ai-md__hr" />);
      i += 1;
      continue;
    }

    if (line.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith('- ')) {
        items.push(lines[i].slice(2));
        i += 1;
      }
      nodes.push(
        <ul key={`ul-${key++}`} className="plugin-ai-md__ul">
          {items.map((item, idx) => (
            <li key={idx}>{parseInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    nodes.push(
      <p key={`p-${key++}`} className="plugin-ai-md__p">{parseInline(line)}</p>,
    );
    i += 1;
  }

  return nodes;
}
