import { type ESTree, type Rule, defineRule } from '@oxlint/plugins'

import { type FunctionNode, enclosingFunction } from '../../utils.ts'
import { infersSameType, keywordKind, typeArgument } from './inference.ts'
import { isolatedDeclarations } from './tsconfig.ts'

interface Options {
  allowExported?: boolean
  /**
   * With `true`, the rule reports a return type only when TypeScript infers the same type, and
   * `oxlint --fix` removes it. With `false`, it reports all keyword return types with a
   * suggestion.
   */
  exact?: boolean
}

interface Candidate {
  node: FunctionNode
  returnType: ESTree.TSTypeAnnotation
  /** The module-scope name, `true` for inline exports and `false` for local functions. */
  exported: boolean | string | undefined
}

const EXPORT_PATH = new Set<string>([
  'ArrayExpression',
  'ClassBody',
  'ClassDeclaration',
  'ClassExpression',
  'MethodDefinition',
  'ObjectExpression',
  'Property',
  'PropertyDefinition',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'VariableDeclaration',
  'VariableDeclarator',
])

function isKeywordValue(type: ESTree.TSType): boolean {
  if (keywordKind(type)) return true
  if (type.type === 'TSArrayType') return isKeywordValue(type.elementType)
  const element = typeArgument(type, 'Array')
  return element ? isKeywordValue(element) : false
}

function isInferrable(type: ESTree.TSType) {
  if (type.type === 'TSVoidKeyword') return true
  const awaited = typeArgument(type, 'Promise')
  if (awaited) return awaited.type === 'TSVoidKeyword' || isKeywordValue(awaited)
  return isKeywordValue(type)
}

function keyName(node: ESTree.Node) {
  return node.type === 'Identifier' || node.type === 'PrivateIdentifier' ? node.name : undefined
}

function isOverloadedMethod(node: FunctionNode) {
  const { parent } = node
  if (parent.type !== 'MethodDefinition' || parent.computed) return false
  const name = keyName(parent.key)
  return (parent.parent as ESTree.ClassBody).body.some(
    member =>
      member.type === 'MethodDefinition' &&
      member.value.type === 'TSEmptyBodyFunctionExpression' &&
      keyName(member.key) === name,
  )
}

function exportTarget(node: FunctionNode) {
  let name = node.type === 'FunctionDeclaration' ? node.id?.name : undefined
  for (let current = node.parent; current; current = current.parent) {
    if (current.type === 'ExportNamedDeclaration' || current.type === 'ExportDefaultDeclaration') {
      return true
    }
    if (current.type === 'Program') return name
    if (!EXPORT_PATH.has(current.type)) return false
    if (current.type === 'VariableDeclarator' && current.id.type === 'Identifier') {
      name = current.id.name
    }
    if (current.type === 'ClassDeclaration' && current.id) name = current.id.name
  }
  return false
}

function binding(node: FunctionNode) {
  if (node.type !== 'ArrowFunctionExpression' && node.id) {
    return { declaration: node, name: node.id.name }
  }
  const { parent } = node
  return parent.type === 'VariableDeclarator'
    ? { declaration: parent, name: keyName(parent.id) }
    : { declaration: undefined, name: undefined }
}

function contains(outer: ESTree.Node, inner: { range: [number, number] }) {
  return inner.range[0] >= outer.range[0] && inner.range[1] <= outer.range[1]
}

export const noInferrableReturnType: Rule = defineRule({
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Remove a return type when TypeScript infers the same type.',
      url: 'https://github.com/guello/configs/blob/main/packages/oxlint-plugin/docs/rules/no-inferrable-return-type.md',
    },
    fixable: 'code',
    hasSuggestions: true,
    messages: {
      inferred: 'TypeScript infers `{{type}}` for this function. Remove the return type.',
      inferrable: 'If TypeScript infers `{{type}}` for this function, remove the return type.',
      remove: 'Remove the `{{type}}` return type.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowExported: {
            type: 'boolean',
          },
          exact: {
            type: 'boolean',
          },
        },
        additionalProperties: false,
      },
    ],
  },
  createOnce(context) {
    const candidates: Candidate[] = []
    const declaredOverloads = new Set<string>()
    const exportedNames = new Set<string>()
    const returns: ESTree.ReturnStatement[] = []
    const thisMembers: ESTree.MemberExpression[] = []

    const isRecursive = (node: FunctionNode) => {
      const { declaration, name } = binding(node)
      const variable =
        declaration &&
        context.sourceCode.getDeclaredVariables(declaration).find(item => item.name === name)
      if (variable?.references.some(reference => contains(node, reference.identifier))) return true
      const { parent } = node
      if (parent.type !== 'MethodDefinition' || parent.computed) return false
      const method = keyName(parent.key)
      return thisMembers.some(
        member => contains(node, member) && keyName(member.property) === method,
      )
    }

    const check = (node: FunctionNode) => {
      const { body, returnType } = node
      if (!body || !returnType || !isInferrable(returnType.typeAnnotation)) return
      if (node.type === 'FunctionDeclaration' && node.id && declaredOverloads.has(node.id.name)) {
        return
      }
      if (isOverloadedMethod(node)) return
      candidates.push({ node, returnType, exported: exportTarget(node) })
    }

    return {
      before() {
        candidates.length = 0
        declaredOverloads.clear()
        exportedNames.clear()
        returns.length = 0
        thisMembers.length = 0
      },
      TSDeclareFunction(node) {
        if (node.id) declaredOverloads.add(node.id.name)
      },
      ReturnStatement(node) {
        returns.push(node)
      },
      MemberExpression(node) {
        if (node.object.type === 'ThisExpression' && !node.computed) thisMembers.push(node)
      },
      ExportSpecifier(node) {
        if (node.parent.type === 'ExportNamedDeclaration' && !node.parent.source) {
          const name = keyName(node.local)
          if (name) exportedNames.add(name)
        }
      },
      ExportDefaultDeclaration(node) {
        if (node.declaration.type === 'Identifier') exportedNames.add(node.declaration.name)
      },
      ArrowFunctionExpression: check,
      FunctionDeclaration: check,
      FunctionExpression: check,
      'Program:exit'() {
        const options = (context.options[0] ?? {}) as Options
        const allowExported = options.allowExported ?? isolatedDeclarations(context.filename)
        const exact = options.exact ?? true
        const ownReturns = new Map<ESTree.Node, ESTree.ReturnStatement[]>(
          candidates.map(({ node }) => [node, []]),
        )
        for (const statement of returns) {
          const owner = enclosingFunction(statement)
          if (owner) ownReturns.get(owner)?.push(statement)
        }
        for (const { node, returnType, exported } of candidates) {
          if (allowExported) {
            if (exported === true) continue
            if (typeof exported === 'string' && exportedNames.has(exported)) continue
          }
          if (isRecursive(node)) continue
          const data = { type: context.sourceCode.getText(returnType.typeAnnotation) }
          if (!exact) {
            context.report({
              node: returnType,
              messageId: 'inferrable',
              data,
              suggest: [{ messageId: 'remove', data, fix: fixer => fixer.remove(returnType) }],
            })
            continue
          }
          const own = ownReturns.get(node) ?? []
          if (!infersSameType(node, returnType.typeAnnotation, own, context.sourceCode)) continue
          context.report({
            node: returnType,
            messageId: 'inferred',
            data,
            fix: fixer => fixer.remove(returnType),
          })
        }
      },
    }
  },
})
