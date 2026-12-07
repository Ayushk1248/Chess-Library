import { Chess } from "chess.js";

export type RepertoireMove = {
  id: string;
  move_san: string;
  fen_after: string;
  move_number: number;
};

export type RepertoireTreeNode = RepertoireMove & {
  parent_node_id: string | null;
  is_mainline: boolean;
  variation_name: string | null;
};

/**
 * Resolve one saved variation as its ancestor path plus its own principal line.
 * A variation's continuation is explicit: only `is_mainline` children belong
 * to that line. A lone sibling must never be adopted implicitly.
 */
export function variationPath(nodes: RepertoireTreeNode[], variationId: string) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const root = byId.get(variationId);
  if (!root?.variation_name) throw new Error("This saved variation could not be found.");

  const ancestorPath: RepertoireTreeNode[] = [];
  const visited = new Set<string>([root.id]);
  let ancestorId = root.parent_node_id;
  while (ancestorId) {
    if (visited.has(ancestorId)) throw new Error(`The variation "${root.variation_name}" contains a cycle.`);
    const ancestor = byId.get(ancestorId);
    if (!ancestor) throw new Error(`The variation "${root.variation_name}" has a missing parent move.`);
    ancestorPath.unshift(ancestor);
    visited.add(ancestor.id);
    ancestorId = ancestor.parent_node_id;
  }

  const path = [...ancestorPath, root];
  let parentNodeId = root.id;
  while (true) {
    const mainlineChildren = nodes.filter(
      (node) => node.parent_node_id === parentNodeId && node.is_mainline
    );
    if (mainlineChildren.length > 1) {
      throw new Error(`The variation "${root.variation_name}" has multiple mainline continuations.`);
    }
    const nextNode = mainlineChildren[0];
    if (!nextNode) break;
    if (visited.has(nextNode.id)) throw new Error(`The variation "${root.variation_name}" contains a cycle.`);
    path.push(nextNode);
    visited.add(nextNode.id);
    parentNodeId = nextNode.id;
  }

  return { root, ancestorPath, path };
}

export function moveLabel(move: RepertoireMove) {
  return `${move.move_number}${move.fen_after.split(" ")[1] === "b" ? "." : "..."} ${move.move_san}`;
}

/** Keep the original move number and side even when a variation starts with Black. */
export function repertoireMoveRows(moves: RepertoireMove[]) {
  const rows: { no: number; white?: string; whiteIndex?: number; black?: string; blackIndex?: number }[] = [];
  moves.forEach((move, index) => {
    let row = rows.at(-1);
    if (!row || row.no !== move.move_number) {
      row = { no: move.move_number };
      rows.push(row);
    }
    if (move.fen_after.split(" ")[1] === "b") { row.white = move.move_san; row.whiteIndex = index; }
    else { row.black = move.move_san; row.blackIndex = index; }
  });
  return rows;
}

/** Resolve a selected variation move against its full ancestor path, not just its local index. */
export function repertoirePosition(path: RepertoireMove[], lineStart: number, moveCount: number) {
  const count = Math.max(0, Math.min(path.length - lineStart, moveCount));
  const prefix = path.slice(0, lineStart + count);
  const chess = new Chess();
  for (const node of prefix) {
    const move = chess.move(node.move_san);
    if (!move || chess.fen() !== node.fen_after) throw new Error(`Could not replay saved move ${node.move_san}.`);
  }
  const parent = prefix.at(-1);
  return { fen: chess.fen(), parentNodeId: parent?.id ?? null,
    label: parent ? `After ${moveLabel(parent)}` : "Starting position", count };
}
