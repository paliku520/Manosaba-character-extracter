/** Release 更新内容（极简 Markdown → HTML，与旧版 update.js 的 renderReleaseNotes 一致） */

const RELEASE_NOTES_MAX = 20000; // 渲染上限（防止异常超长说明卡顿）

function escapeHtml(s: string): string {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;',
  );
}

/**
 * 只支持 Release 说明常用语法（标题/列表/代码/强调/链接/引用/分隔线）；
 * 先整体转义再套标签（不会产生注入），链接不写 href，改用 data-url 由点击委托调后端 open_url 打开。
 */
export function renderReleaseNotes(md: string | null | undefined): string {
  const link = (text: string, url: string) =>
    '<a class="rn-link" role="link" tabindex="0" data-url="' + escapeHtml(url) + '">' + text + '</a>';
  const inline = (s: string): string => {
    let h = escapeHtml(s);
    h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
    h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => link(text, url));
    h = h.replace(
      /(^|[\s(（【])(https?:\/\/[^\s<)）】]+)/g,
      (_m, pre: string, url: string) => pre + link(url, url),
    );
    h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    h = h.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    return h;
  };

  const lines = String(md == null ? '' : md)
    .slice(0, RELEASE_NOTES_MAX)
    .replace(/\r\n?/g, '\n')
    .split('\n');
  let html = '';
  let list = ''; // 当前打开的列表标签：'' / 'ul' / 'ol'
  let para: string[] = []; // 待输出的段落行
  let code: string[] | null = null; // 代码块内容行（null 表示不在代码块内）

  const flushPara = () => {
    if (para.length) {
      html += '<p>' + para.map(inline).join('<br>') + '</p>';
      para = [];
    }
  };
  const closeList = () => {
    if (list) {
      html += '</' + list + '>';
      list = '';
    }
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    // 代码块围栏：``` / ~~~（首尾各一次）
    if (/^\s*(```|~~~)/.test(line)) {
      if (code === null) {
        flushPara();
        closeList();
        code = [];
      } else {
        html += '<pre><code>' + escapeHtml(code.join('\n')) + '</code></pre>';
        code = null;
      }
      continue;
    }
    if (code !== null) {
      code.push(raw);
      continue;
    }
    if (!line.trim()) {
      flushPara();
      closeList();
      continue;
    }

    let m: RegExpMatchArray | null;
    if ((m = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/))) {
      flushPara();
      closeList();
      const lvl = m[1].length <= 1 ? 4 : 5;
      html += '<h' + lvl + '>' + inline(m[2].trim()) + '</h' + lvl + '>';
    } else if (/^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushPara();
      closeList();
      html += '<hr>';
    } else if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) {
      flushPara();
      if (list !== 'ul') {
        closeList();
        html += '<ul>';
        list = 'ul';
      }
      html += '<li>' + inline(m[1]) + '</li>';
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      flushPara();
      if (list !== 'ol') {
        closeList();
        html += '<ol>';
        list = 'ol';
      }
      html += '<li>' + inline(m[1]) + '</li>';
    } else if ((m = line.match(/^\s{0,3}>\s?(.*)$/))) {
      flushPara();
      closeList();
      html += '<blockquote>' + inline(m[1]) + '</blockquote>';
    } else if (/^\s*<!--/.test(line)) {
      // 忽略 HTML 注释行（GitHub 自动生成的分隔注释等）
    } else {
      closeList();
      para.push(line.trim());
    }
  }
  flushPara();
  closeList();
  if (code !== null && code.length) {
    html += '<pre><code>' + escapeHtml(code.join('\n')) + '</code></pre>';
  }
  return html;
}
