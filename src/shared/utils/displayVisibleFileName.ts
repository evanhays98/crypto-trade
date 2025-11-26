export type VisiblePath = string;

export type DisplayOptions = Readonly<{
  readonly maxItemsPerFolder?: number;
  readonly maxDepth?: number;
  readonly bullet?: string;
}>;

type TreeNode = Readonly<{
  readonly name: string;
  readonly path: string;
  readonly children: readonly TreeNode[];
  readonly isFolder: boolean;
}>;

// By default, show everything: no limits
const defaultOptions: Required<DisplayOptions> = {
  maxItemsPerFolder: Number.POSITIVE_INFINITY,
  maxDepth: Number.POSITIVE_INFINITY,
  bullet: '-',
};

const splitPath = (path: string): readonly string[] =>
  path.split('/').filter(Boolean);

const buildTree = (paths: readonly VisiblePath[]): readonly TreeNode[] => {
  const insertPath = (
    nodes: readonly TreeNode[],
    parts: readonly string[],
    fullPath: string,
    prefix: string[] = [],
  ): readonly TreeNode[] => {
    if (parts.length === 0) return nodes;

    const [head, ...rest] = parts;
    const currentPath = [...prefix, head].join('/');

    const existingIndex = nodes.findIndex((n) => n.name === head);

    if (existingIndex === -1) {
      const newNode: TreeNode = {
        name: head,
        path: currentPath,
        children:
          rest.length === 0
            ? []
            : insertPath([], rest, fullPath, [...prefix, head]),
        isFolder: rest.length !== 0,
      };
      return [...nodes, newNode].sort((a, b) =>
        a.isFolder === b.isFolder
          ? a.name.localeCompare(b.name)
          : a.isFolder
            ? -1
            : 1,
      );
    }

    const updated = nodes.map((n, idx) =>
      idx !== existingIndex
        ? n
        : ({
            ...n,
            isFolder: n.isFolder || rest.length !== 0,
            children:
              rest.length === 0
                ? n.children
                : insertPath(n.children, rest, fullPath, [...prefix, head]),
          } as TreeNode),
    );

    return updated;
  };

  return paths
    .map(splitPath)
    .reduce<
      readonly TreeNode[]
    >((acc, parts) => insertPath(acc, parts, parts.join('/')), []);
};

const getDisplayName = (node: TreeNode): string => node.name;

const formatFile = (name: string, indent: string, bullet: string): string =>
  `${indent}${bullet} ${name}`;

const formatFolder = (name: string, indent: string, bullet: string): string =>
  `${indent}${bullet} ${name}/`;

const indentString = (level: number): string =>
  level <= 0 ? '' : '  '.repeat(level);

const sortTree = (nodes: readonly TreeNode[]): readonly TreeNode[] =>
  [...nodes].sort((a, b) =>
    a.isFolder === b.isFolder
      ? a.name.localeCompare(b.name)
      : a.isFolder
        ? -1
        : 1,
  );

const renderNodes = (
  nodes: readonly TreeNode[],
  level: number,
  options: Required<DisplayOptions>,
): readonly string[] => {
  const { maxItemsPerFolder, maxDepth, bullet } = options;

  const renderNode = (node: TreeNode): readonly string[] => {
    const indent = indentString(level);

    if (!node.isFolder)
      return [formatFile(getDisplayName(node), indent, bullet)];

    if (level >= maxDepth)
      return [formatFolder(getDisplayName(node), indent, bullet)];

    const sortedChildren = sortTree(node.children);
    const shownChildren = sortedChildren.slice(0, maxItemsPerFolder);

    const header = formatFolder(getDisplayName(node), indent, bullet);

    const renderedChildren = shownChildren
      .map((child) => renderNodes([child], level + 1, options))
      .reduce<string[]>((acc, lines) => acc.concat(lines), []);

    return [header, ...renderedChildren];
  };

  return nodes
    .map(renderNode)
    .reduce<string[]>((acc, lines) => acc.concat(lines), []);
};

export const displayVisibleFileName = (
  visiblePaths: readonly VisiblePath[],
  options?: DisplayOptions,
): string => {
  const opts = {
    ...defaultOptions,
    ...(options ?? {}),
  } as Required<DisplayOptions>;
  const tree = buildTree(visiblePaths);
  const lines = renderNodes(sortTree(tree), 0, opts);
  return ['```', ...lines, '```'].join('\n');
};
