/** 拖拽碰撞建边的几何判定（纯函数，便于单测） */

export interface CollisionBody {
  id: string;
  x: number;
  y: number;
  /** 节点半径（像素） */
  radius: number;
}

export interface CollisionHit {
  id: string;
  distance: number;
  /** 两节点表面间距，<= maxGap 才算碰到 */
  gap: number;
}

/**
 * 找出与 source 表面间距最小、且小于阈值的节点。
 * exclude 里的是当前已相连或自身，直接跳过。
 */
export function pickCollisionTarget(
  source: CollisionBody,
  others: CollisionBody[],
  exclude: Iterable<string>,
  maxGap = 14
): CollisionHit | null {
  const skip = new Set(exclude);
  let best: CollisionHit | null = null;
  for (const other of others) {
    if (skip.has(other.id)) continue;
    const dx = other.x - source.x;
    const dy = other.y - source.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const gap = distance - (source.radius + other.radius);
    if (gap > maxGap) continue;
    if (!best || gap < best.gap) best = { id: other.id, distance, gap };
  }
  return best;
}
