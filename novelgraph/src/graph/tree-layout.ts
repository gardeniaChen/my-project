/** FR-22：把一棵有向树铺成层叠结构（纯函数，便于单测） */

export interface TreeEdgeLike {
  source: string;
  target: string;
  type: string;
}

export interface TreeLayoutOptions {
  /** 层与层之间的纵距 */
  levelGap?: number;
  /** 相邻兄弟的横距 */
  siblingGap?: number;
  /** 用哪种关系表示"父 → 子"，默认 child_of（子指向父的边） */
  childType?: string;
}

export interface TreePoint {
  id: string;
  x: number;
  y: number;
  level: number;
}

/**
 * 以 rootId 为根，沿"子 → 父"边反向找出子树，按层铺开。
 * 父节点横向居中于其子节点；叶子按出现顺序等距排开；成环的边直接跳过。
 */
export function computeTreeLayout(
  rootId: string,
  edges: TreeEdgeLike[],
  options: TreeLayoutOptions = {}
): Map<string, TreePoint> {
  const levelGap = options.levelGap ?? 150;
  const siblingGap = options.siblingGap ?? 150;
  const childType = options.childType ?? "child_of";

  // 父 → [子]
  const childrenOf = new Map<string, string[]>();
  edges.forEach((edge) => {
    if (edge.type !== childType) return;
    const parent = edge.target;
    const child = edge.source;
    const list = childrenOf.get(parent) ?? [];
    if (!list.includes(child)) list.push(child);
    childrenOf.set(parent, list);
  });

  // BFS 去环、定层
  const seen = new Set<string>([rootId]);
  const level = new Map<string, number>([[rootId, 0]]);
  const tree = new Map<string, string[]>();
  const queue: string[] = [rootId];

  while (queue.length) {
    const id = queue.shift() as string;
    const kids: string[] = [];
    for (const child of childrenOf.get(id) ?? []) {
      if (seen.has(child)) continue;
      seen.add(child);
      kids.push(child);
      level.set(child, (level.get(id) ?? 0) + 1);
      queue.push(child);
    }
    tree.set(id, kids);
  }

  const result = new Map<string, TreePoint>();
  let leafCursor = 0;

  // 后序：叶子按序占位，父取子节点的横向中点
  const place = (id: string): number => {
    const kids = tree.get(id) ?? [];
    let x: number;
    if (!kids.length) {
      x = leafCursor * siblingGap;
      leafCursor += 1;
    } else {
      const xs = kids.map((child) => place(child));
      x = (Math.min(...xs) + Math.max(...xs)) / 2;
    }
    const depth = level.get(id) ?? 0;
    result.set(id, { id, x, y: depth * levelGap, level: depth });
    return x;
  };

  place(rootId);

  // 横向居中：整体平移，让根落在 0
  const rootPoint = result.get(rootId);
  if (rootPoint && rootPoint.x !== 0) {
    const shift = rootPoint.x;
    result.forEach((point) => {
      point.x -= shift;
    });
  }
  return result;
}
