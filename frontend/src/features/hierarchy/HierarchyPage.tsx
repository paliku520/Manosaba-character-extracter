import { useEffect, useMemo, useState } from 'react';
import type { HierarchyNode } from '../../bridge/types';
import { useT } from '../../i18n/i18n';
import { partsStore } from '../../store/partsStore';
import { fmtNum } from '../../utils/format';
import { copyText } from '../../utils/clipboard';

function collectClosedIds(nodes: HierarchyNode[], prefix = ''): string[] {
  const ids: string[] = [];
  nodes.forEach((n, i) => {
    const id = prefix ? `${prefix}.${i}` : String(i);
    if (n.children && n.children.length) {
      ids.push(id);
      ids.push(...collectClosedIds(n.children, id));
    }
  });
  return ids;
}

function TreeNode({
  node,
  idPrefix,
  closed,
  onToggle,
}: {
  node: HierarchyNode;
  idPrefix: string;
  closed: Set<string>;
  onToggle: (id: string) => void;
}) {
  const t = useT();
  const children = node.children && node.children.length ? node.children : null;
  const isClosed = closed.has(idPrefix);

  const pos = node.position || {};
  const posStr = '(' + fmtNum(pos.x as number) + ', ' + fmtNum(pos.y as number) + ')';
  let labelText: string;
  let spriteClass = false;
  if (node.has_sprite) {
    spriteClass = true;
    labelText = node.name + ' — ' + posStr + ' · order ' + node.sorting_order;
  } else if (children) {
    labelText = node.name + ' (' + children.length + ')';
  } else {
    labelText = node.name + ' — ' + posStr;
  }

  return (
    <div className="tree-node">
      <div
        className={
          'tree-row' + (isClosed ? '' : ' open') + (node.level === 0 ? ' tree-node-root' : '')
        }
        onClick={() => {
          if (children) onToggle(idPrefix);
        }}
      >
        <span className="tree-caret">{children ? '▶' : ''}</span>
        <button
          type="button"
          className="tree-copy"
          data-tip={t('app.click_to_copy')}
          onClick={(e) => {
            e.stopPropagation();
            copyText(node.name);
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h10" />
          </svg>
        </button>
        <span className={spriteClass ? 'tree-sprite' : undefined}>{labelText}</span>
      </div>
      {children && !isClosed ? (
        <div>
          {children.map((c, i) => (
            <TreeNode
              key={idPrefix + '.' + i}
              node={c}
              idPrefix={idPrefix + '.' + i}
              closed={closed}
              onToggle={onToggle}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** 组件层级页：树形结构展示 / 展开折叠 / 单节点复制 */
export function HierarchyPage() {
  const t = useT();
  const hierarchy = partsStore.useStore((s) => s.characterData?.hierarchy ?? null);
  const [closed, setClosed] = useState<Set<string>>(() => new Set());

  // 新角色数据到达时重置展开状态（与旧版重建树一致）；仅改预设列表等不重建树
  useEffect(() => {
    setClosed(new Set());
  }, [hierarchy]);

  const nodes = useMemo(() => hierarchy ?? [], [hierarchy]);
  const allIds = useMemo(() => collectClosedIds(nodes), [nodes]);

  const onToggle = (id: string) => {
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <>
      <div className="hierarchy-toolbar">
        <span>{t('hierarchy.hint')}</span>
        <div>
          <button id="btn-expand" className="btn sm" type="button" onClick={() => setClosed(new Set())}>
            {t('hierarchy.expand_all')}
          </button>
          <button
            id="btn-collapse"
            className="btn sm"
            type="button"
            onClick={() => setClosed(new Set(allIds))}
          >
            {t('hierarchy.collapse_all')}
          </button>
        </div>
      </div>
      <div id="hierarchy-tree" className="hierarchy-tree">
        {nodes.length ? (
          <div className="tree-root">
            {nodes.map((n, i) => (
              <TreeNode key={i} node={n} idPrefix={String(i)} closed={closed} onToggle={onToggle} />
            ))}
          </div>
        ) : null}
      </div>
      <div id="hierarchy-empty" className="empty-state" hidden={nodes.length > 0}>
        <div className="empty-icon">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M5 6h14M5 12h14M5 18h14" />
            <rect x="3" y="4" width="4" height="4" rx="1" />
            <rect x="17" y="4" width="4" height="4" rx="1" />
            <rect x="3" y="10" width="4" height="4" rx="1" />
            <rect x="17" y="10" width="4" height="4" rx="1" />
            <rect x="3" y="16" width="4" height="4" rx="1" />
            <rect x="17" y="16" width="4" height="4" rx="1" />
          </svg>
        </div>
        <p>{t('hierarchy.empty_hint')}</p>
      </div>
    </>
  );
}
