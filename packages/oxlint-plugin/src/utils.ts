import type { ESTree } from '@oxlint/plugins'

export type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function

const FUNCTIONS = new Set<string>([
  'ArrowFunctionExpression',
  'FunctionDeclaration',
  'FunctionExpression',
])

function isFunction(node: ESTree.Node): node is FunctionNode {
  return FUNCTIONS.has(node.type)
}

export function enclosingFunction(node: ESTree.Node): FunctionNode | null {
  let current = node.parent
  while (current && !isFunction(current)) current = current.parent
  return current
}
