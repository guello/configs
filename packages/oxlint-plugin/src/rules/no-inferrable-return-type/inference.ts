import type { ESTree, Scope, SourceCode, Variable } from '@oxlint/plugins'

import type { FunctionNode } from '../../utils.ts'

type Kind = 'bigint' | 'boolean' | 'null' | 'number' | 'string' | 'symbol'

type Proof = { wide: true } | { wide: false; value: unknown }

const KINDS: Partial<Record<string, Kind>> = {
  TSBigIntKeyword: 'bigint',
  TSBooleanKeyword: 'boolean',
  TSNullKeyword: 'null',
  TSNumberKeyword: 'number',
  TSStringKeyword: 'string',
  TSSymbolKeyword: 'symbol',
}

const CONVERSIONS = new Map<string, Kind>([
  ['BigInt', 'bigint'],
  ['Boolean', 'boolean'],
  ['Number', 'number'],
  ['String', 'string'],
  ['Symbol', 'symbol'],
])

const NARROWING = new Set<string>(['==', '!=', '===', '!==', 'in', 'instanceof'])

const ARITHMETIC = new Set<string>(['-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>'])

const COMPARISON = new Set<string>([
  '==',
  '!=',
  '===',
  '!==',
  '<',
  '<=',
  '>',
  '>=',
  'in',
  'instanceof',
])

const DECLARATIONS = new Set<string>([
  'DebuggerStatement',
  'EmptyStatement',
  'FunctionDeclaration',
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
])

const WIDE: Proof = { wide: true }

const UNKNOWN = Symbol('unknown')

export function typeArgument(type: ESTree.TSType, name: string): ESTree.TSType | undefined {
  if (type.type !== 'TSTypeReference' || type.typeName.type !== 'Identifier') return undefined
  const params = type.typeArguments?.params ?? []
  return type.typeName.name === name && params.length === 1 ? params[0] : undefined
}

export function keywordKind(type: ESTree.TSType): Kind | undefined {
  return KINDS[type.type]
}

function literal(value: unknown): Proof {
  return { wide: false, value }
}

function findVariable(
  node: ESTree.Node,
  name: string,
  sourceCode: SourceCode,
): Variable | undefined {
  for (let scope: Scope | null = sourceCode.getScope(node); scope; scope = scope.upper) {
    const variable = scope.set.get(name)
    if (variable) return variable
  }
  return undefined
}

function isGlobal(node: ESTree.Node, name: string, sourceCode: SourceCode) {
  if (node.type !== 'Identifier' || node.name !== name) return false
  return !findVariable(node, name, sourceCode)?.defs.length
}

function conversionKind(node: ESTree.Node, sourceCode: SourceCode): Kind | undefined {
  if (node.type !== 'CallExpression' || node.optional) return undefined
  const { callee } = node
  if (callee.type === 'Identifier') {
    const kind = CONVERSIONS.get(callee.name)
    return kind && isGlobal(callee, callee.name, sourceCode) ? kind : undefined
  }
  const symbolFor =
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    isGlobal(callee.object, 'Symbol', sourceCode) &&
    callee.property.type === 'Identifier' &&
    callee.property.name === 'for'
  return symbolFor ? 'symbol' : undefined
}

function isClosedName(
  node: ESTree.Node,
  name: string,
  sourceCode: SourceCode,
  seen: Set<ESTree.Node>,
) {
  const variable = findVariable(node, name, sourceCode)
  if (!variable || variable.defs.length === 0) return true
  const [definition, ...others] = variable.defs
  if (!definition || others.length > 0) return false
  if (variable.references.some(reference => reference.isWrite() && !reference.init)) return false
  const binding: { typeAnnotation?: ESTree.TSTypeAnnotation | null } = definition.name
  const annotation = binding.typeAnnotation?.typeAnnotation
  if (annotation && !isSimpleType(annotation)) return false
  if (definition.type === 'Parameter') {
    const { parent } = definition.name
    if (parent === definition.node) return true
    return (
      parent.type === 'AssignmentPattern' &&
      parent.parent === definition.node &&
      isClosed(parent.right, sourceCode, seen)
    )
  }
  if (definition.type !== 'Variable') return false
  const { node: declarator, parent } = definition
  if (declarator.type !== 'VariableDeclarator' || seen.has(declarator)) return false
  if (!declarator.init) return annotation !== undefined
  const constant = parent?.type === 'VariableDeclaration' && parent.kind === 'const'
  if (!annotation && !constant) return false
  seen.add(declarator)
  const closed = isClosed(declarator.init, sourceCode, seen)
  seen.delete(declarator)
  return closed
}

function isSimpleType(type: ESTree.TSType): boolean {
  if (type.type.endsWith('Keyword') || type.type === 'TSLiteralType') return true
  if (type.type === 'TSArrayType') return isSimpleType(type.elementType)
  if (type.type === 'TSUnionType' || type.type === 'TSIntersectionType') {
    return type.types.every(item => isSimpleType(item))
  }
  if (type.type === 'TSTypeOperator') {
    return type.operator === 'readonly' && isSimpleType(type.typeAnnotation)
  }
  const element = typeArgument(type, 'Array') ?? typeArgument(type, 'ReadonlyArray')
  return element !== undefined && isSimpleType(element)
}

function isClosed(
  node: ESTree.Node,
  sourceCode: SourceCode,
  seen = new Set<ESTree.Node>(),
): boolean {
  const closed = (item: ESTree.Node) =>
    isClosed(item.type === 'SpreadElement' ? item.argument : item, sourceCode, seen)
  if (node.type === 'Literal' || node.type === 'PrivateIdentifier') return true
  if (node.type === 'Identifier') return isClosedName(node, node.name, sourceCode, seen)
  if (node.type === 'TemplateLiteral' || node.type === 'SequenceExpression') {
    return node.expressions.every(item => closed(item))
  }
  if (node.type === 'UnaryExpression' || node.type === 'UpdateExpression') {
    return closed(node.argument)
  }
  if (node.type === 'BinaryExpression' || node.type === 'LogicalExpression') {
    return closed(node.left) && closed(node.right)
  }
  if (node.type === 'ConditionalExpression') {
    return closed(node.test) && closed(node.consequent) && closed(node.alternate)
  }
  if (node.type === 'MemberExpression') {
    return closed(node.object) && (!node.computed || closed(node.property))
  }
  if (node.type === 'ArrayExpression') {
    return node.elements.every(item => item === null || closed(item))
  }
  if (node.type === 'CallExpression') {
    return (
      conversionKind(node, sourceCode) !== undefined && node.arguments.every(item => closed(item))
    )
  }
  if (node.type === 'ChainExpression' || node.type === 'TSNonNullExpression') {
    return closed(node.expression)
  }
  const asserted =
    node.type === 'TSAsExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSTypeAssertion'
  return asserted && isSimpleType(node.typeAnnotation) && closed(node.expression)
}

function mayNarrow(node: ESTree.Node): boolean {
  if (node.type === 'UnaryExpression') return node.operator === '!'
  if (node.type === 'BinaryExpression') return NARROWING.has(node.operator)
  const wrapped = node.type === 'TSAsExpression' || node.type === 'TSTypeAssertion'
  return wrapped && mayNarrow(node.expression)
}

function accessorKey(node: ESTree.MethodDefinition | ESTree.ObjectProperty): string | undefined {
  if (node.computed) return undefined
  const { key } = node
  if (key.type === 'Identifier' || key.type === 'PrivateIdentifier') return key.name
  return key.type === 'Literal' ? String(key.value) : undefined
}

function hasSetter(node: FunctionNode) {
  const { parent } = node
  if ((parent.type !== 'MethodDefinition' && parent.type !== 'Property') || parent.kind !== 'get') {
    return false
  }
  const key = accessorKey(parent)
  if (key === undefined) return true
  const members =
    parent.type === 'MethodDefinition'
      ? (parent.parent as ESTree.ClassBody).body
      : (parent.parent as ESTree.ObjectExpression).properties
  return members.some(
    member =>
      (member.type === 'MethodDefinition' || member.type === 'Property') &&
      member.kind === 'set' &&
      accessorKey(member) === key,
  )
}

function isTypedName(node: ESTree.Node, kind: Kind, sourceCode: SourceCode) {
  if (node.type !== 'Identifier') return false
  const [definition, ...others] = findVariable(node, node.name, sourceCode)?.defs ?? []
  if (!definition || others.length > 0) return false
  if (definition.type !== 'Parameter' && definition.type !== 'Variable') return false
  const binding: { optional?: boolean; typeAnnotation?: ESTree.TSTypeAnnotation | null } =
    definition.name
  const annotation = binding.typeAnnotation?.typeAnnotation
  return !binding.optional && annotation !== undefined && keywordKind(annotation) === kind
}

function isOperand(node: ESTree.Node, kind: Kind, sourceCode: SourceCode) {
  return proveKind(node, kind, sourceCode) !== undefined || isTypedName(node, kind, sourceCode)
}

function proveString(node: ESTree.Node, sourceCode: SourceCode): Proof | undefined {
  if (node.type === 'Literal' && typeof node.value === 'string') return literal(node.value)
  if (node.type === 'TemplateLiteral') {
    return node.expressions.length > 0 ? WIDE : literal(node.quasis[0]?.value.cooked)
  }
  if (node.type !== 'BinaryExpression' || node.operator !== '+') return undefined
  const { left, right } = node
  return isOperand(left, 'string', sourceCode) || isOperand(right, 'string', sourceCode)
    ? WIDE
    : undefined
}

function proveNumber(node: ESTree.Node, sourceCode: SourceCode): Proof | undefined {
  if (node.type === 'Literal' && typeof node.value === 'number') return literal(node.value)
  if (node.type === 'UnaryExpression') {
    const { argument, operator } = node
    if (operator !== '-' && operator !== '+' && operator !== '~') return undefined
    if (operator === '~' || argument.type !== 'Literal' || typeof argument.value !== 'number') {
      return WIDE
    }
    return literal(operator === '-' ? -argument.value : argument.value)
  }
  if (node.type === 'UpdateExpression') return WIDE
  if (node.type !== 'BinaryExpression') return undefined
  if (ARITHMETIC.has(node.operator)) return WIDE
  const { left, operator, right } = node
  return operator === '+' &&
    isOperand(left, 'number', sourceCode) &&
    isOperand(right, 'number', sourceCode)
    ? WIDE
    : undefined
}

function proveBigint(node: ESTree.Node, sourceCode: SourceCode): Proof | undefined {
  if (node.type === 'Literal' && typeof node.value === 'bigint') return literal(node.value)
  if (node.type === 'UnaryExpression') {
    const { argument, operator } = node
    if (operator !== '-' && operator !== '~') return undefined
    if (operator === '~' || argument.type !== 'Literal' || typeof argument.value !== 'bigint') {
      return WIDE
    }
    return literal(-argument.value)
  }
  if (node.type === 'UpdateExpression') return WIDE
  if (node.type !== 'BinaryExpression') return undefined
  if (ARITHMETIC.has(node.operator) && node.operator !== '>>>') return WIDE
  const { left, operator, right } = node
  return operator === '+' &&
    isOperand(left, 'bigint', sourceCode) &&
    isOperand(right, 'bigint', sourceCode)
    ? WIDE
    : undefined
}

function proveBoolean(node: ESTree.Node): Proof | undefined {
  if (node.type === 'Literal' && typeof node.value === 'boolean') return literal(node.value)
  if (node.type === 'UnaryExpression' && node.operator === '!') return literal(UNKNOWN)
  if (node.type === 'UnaryExpression' && node.operator === 'delete') return WIDE
  return node.type === 'BinaryExpression' && COMPARISON.has(node.operator) ? WIDE : undefined
}

function proveKind(node: ESTree.Node, kind: Kind, sourceCode: SourceCode): Proof | undefined {
  if (kind === 'null') return undefined
  const asserted = node.type === 'TSAsExpression' || node.type === 'TSTypeAssertion'
  if (asserted && keywordKind(node.typeAnnotation) === kind) return WIDE
  if (conversionKind(node, sourceCode) === kind) return WIDE
  switch (kind) {
    case 'bigint': {
      return proveBigint(node, sourceCode)
    }
    case 'boolean': {
      return proveBoolean(node)
    }
    case 'number': {
      return proveNumber(node, sourceCode)
    }
    case 'string': {
      return proveString(node, sourceCode)
    }
    case 'symbol': {
      return undefined
    }
    default: {
      const unexpected: never = kind
      return unexpected
    }
  }
}

function branches(node: ESTree.Node): ESTree.Node[] {
  if (node.type === 'ConditionalExpression') {
    return [...branches(node.consequent), ...branches(node.alternate)]
  }
  return [node]
}

function arrayElement(type: ESTree.TSType) {
  return type.type === 'TSArrayType' ? type.elementType : typeArgument(type, 'Array')
}

function provesType(node: ESTree.Node, type: ESTree.TSType, sourceCode: SourceCode): boolean {
  const element = arrayElement(type)
  if (element) return isArrayOf(node, element, sourceCode)
  const kind = keywordKind(type)
  return kind !== undefined && proveKind(node, kind, sourceCode) !== undefined
}

function isArrayOf(node: ESTree.Node, element: ESTree.TSType, sourceCode: SourceCode): boolean {
  if (node.type !== 'ArrayExpression' || node.elements.length === 0) return false
  return node.elements.every(
    item =>
      item !== null &&
      item.type !== 'SpreadElement' &&
      branches(item).every(branch => provesType(branch, element, sourceCode)),
  )
}

function isCall(node: ESTree.Node): boolean {
  if (node.type === 'CallExpression') return true
  if (node.type === 'SequenceExpression') return node.expressions.some(item => isCall(item))
  const wrapped =
    node.type === 'ChainExpression' ||
    node.type === 'TSAsExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSTypeAssertion'
  return wrapped && isCall(node.expression)
}

function hasBooleanLiteral(node: ESTree.Node): boolean {
  if (node.type === 'Literal') return typeof node.value === 'boolean'
  if (node.type === 'UnaryExpression') {
    return node.operator === '!' && hasBooleanLiteral(node.argument)
  }
  if (node.type === 'LogicalExpression') {
    return hasBooleanLiteral(node.left) || hasBooleanLiteral(node.right)
  }
  if (node.type === 'ConditionalExpression') {
    return [node.test, node.consequent, node.alternate].some(item => hasBooleanLiteral(item))
  }
  return (
    node.type === 'SequenceExpression' && node.expressions.some(item => hasBooleanLiteral(item))
  )
}

function completesLoop(node: ESTree.Statement) {
  if (node.type === 'ForInStatement' || node.type === 'ForOfStatement') return true
  if (node.type === 'WhileStatement') return !hasBooleanLiteral(node.test)
  if (node.type === 'DoWhileStatement') return !hasBooleanLiteral(node.test) && completes(node.body)
  if (node.type !== 'ForStatement' || !node.test || hasBooleanLiteral(node.test)) return false
  return !node.init || !isCall(node.init)
}

function completes(node: ESTree.Directive | ESTree.Statement): boolean {
  if (DECLARATIONS.has(node.type)) return true
  if (node.type === 'BlockStatement') return node.body.every(item => completes(item))
  if (node.type === 'ExpressionStatement') return !isCall(node.expression)
  if (node.type === 'VariableDeclaration') {
    return node.kind === 'const' || node.kind === 'let' || node.kind === 'var'
  }
  if (node.type === 'IfStatement') {
    if (hasBooleanLiteral(node.test)) return false
    return !node.alternate || completes(node.consequent) || completes(node.alternate)
  }
  if (node.type === 'LabeledStatement') return completes(node.body)
  if (node.type === 'TryStatement') {
    return completes(node.block) && (!node.finalizer || completes(node.finalizer))
  }
  return completesLoop(node)
}

function isDeclarationLike(node: FunctionNode) {
  if (node.type === 'FunctionDeclaration') return true
  const { parent } = node
  return (
    parent.type === 'MethodDefinition' || (parent.type === 'Property' && parent.kind !== 'init')
  )
}

function hasNoContext(node: FunctionNode) {
  if (node.type === 'FunctionDeclaration') return true
  let child: ESTree.Node = node
  let { parent } = node
  while (
    parent.type === 'ArrayExpression' ||
    parent.type === 'ObjectExpression' ||
    (parent.type === 'Property' && parent.value === child)
  ) {
    child = parent
    ;({ parent } = parent)
  }
  if (parent.type === 'VariableDeclarator') {
    const { id, init } = parent
    return init === child && id.type === 'Identifier' && !id.typeAnnotation
  }
  return parent.type === 'ExportDefaultDeclaration' || parent.type === 'MethodDefinition'
}

function infersVoid(node: FunctionNode, returns: ESTree.ReturnStatement[]) {
  const { body } = node
  if (body?.type !== 'BlockStatement' || returns.some(({ argument }) => argument)) return false
  return isDeclarationLike(node) || returns.length > 0 || body.body.every(item => completes(item))
}

export function infersSameType(
  node: FunctionNode,
  type: ESTree.TSType,
  returns: ESTree.ReturnStatement[],
  sourceCode: SourceCode,
): boolean {
  const awaited = typeArgument(type, 'Promise')
  if (node.generator || (awaited !== undefined) !== node.async || hasSetter(node)) return false
  const target = awaited ?? type
  if (target.type === 'TSVoidKeyword') return infersVoid(node, returns)
  const { body } = node
  if (!body || returns.some(({ argument }) => !argument)) return false
  const values =
    body.type === 'BlockStatement'
      ? returns.flatMap(({ argument }) => (argument ? [argument] : []))
      : [body]
  if (values.length === 0 || !values.every(value => isClosed(value, sourceCode))) return false
  const items = values.flatMap(value => branches(value))
  const element = arrayElement(target)
  if (element) {
    return items.every(item => isArrayOf(item, element, sourceCode)) && hasNoContext(node)
  }
  const kind = keywordKind(target)
  if (!kind) return false
  const predicate =
    kind === 'boolean' && !node.async && node.params.length > 0 && values.length === 1
  if (predicate && items.some(item => mayNarrow(item))) return false
  const proofs: Proof[] = []
  for (const item of items) {
    const proof = proveKind(item, kind, sourceCode)
    if (!proof) return false
    proofs.push(proof)
  }
  const templated = items.some(
    item => item.type === 'TemplateLiteral' && item.expressions.length > 0,
  )
  if (templated && !hasNoContext(node)) return false
  if (proofs.some(({ wide }) => wide)) return true
  const literals = new Set(proofs.map(proof => (proof.wide ? undefined : proof.value)))
  if (kind === 'boolean' && literals.has(true) && literals.has(false)) return true
  if (kind !== 'boolean' && literals.size > 1) return false
  return hasNoContext(node)
}
