// Lê o código público do jogo (minificado) sem depender dos nomes, que mudam a cada versão: cada função é reconhecida
// pela impressão digital do que ela faz. Se a impressão de uma regra mudou, a regra mudou.
import { parse } from 'acorn';
import { createHash } from 'node:crypto';

const FN = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 20);
const isNode = (v) => !!v && typeof v === 'object' && typeof v.type === 'string';
const kids = (n) => Object.entries(n).filter(([k]) => k !== 'type').flatMap(([, v]) => (Array.isArray(v) ? v.filter(isNode) : isNode(v) ? [v] : []));

function bound(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') for (const x of p.properties) bound(x.type === 'RestElement' ? x.argument : x.value, out);
  else if (p.type === 'ArrayPattern') for (const x of p.elements) bound(x, out);
  else if (p.type === 'AssignmentPattern') bound(p.left, out);
  else if (p.type === 'RestElement') bound(p.argument, out);
  return out;
}

/** Os `var` de uma função valem na função inteira. */
function vars(n, out = []) {
  for (const k of kids(n)) {
    if (FN.has(k.type)) continue;
    if (k.type === 'VariableDeclaration' && k.kind === 'var') for (const d of k.declarations) bound(d.id, out);
    vars(k, out);
  }
  return out;
}
const lexical = (body) => body.flatMap((s) => (s.type === 'VariableDeclaration' && s.kind !== 'var' ? s.declarations.flatMap((d) => bound(d.id))
  : (s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id ? [s.id.name] : []));

/** Os nomes de fora que um trecho usa, na ordem em que aparecem. */
function freeNames(root) {
  const seen = new Set();
  const walk = (n, scope) => {
    if (n.type === 'Identifier') { if (!scope.some((s) => s.has(n.name))) seen.add(n.name); return; }
    if (n.type === 'MemberExpression') { walk(n.object, scope); if (n.computed) walk(n.property, scope); return; }
    if (n.type === 'Property' || n.type === 'PropertyDefinition' || n.type === 'MethodDefinition') {
      if (n.computed) walk(n.key, scope);
      if (n.value) walk(n.value, scope);
      return;
    }
    if (['LabeledStatement', 'BreakStatement', 'ContinueStatement'].includes(n.type)) { if (n.body) walk(n.body, scope); return; }
    let next = scope;
    if (FN.has(n.type)) next = [...scope, new Set([...n.params.flatMap((p) => bound(p)), ...vars(n.body), ...(n.id ? [n.id.name] : []), 'arguments'])];
    else if (n.type === 'ClassExpression' && n.id) next = [...scope, new Set([n.id.name])];
    else if (n.type === 'BlockStatement' || n.type === 'StaticBlock') next = [...scope, new Set(lexical(n.body))];
    else if (n.type === 'SwitchStatement') next = [...scope, new Set(n.cases.flatMap((c) => lexical(c.consequent)))];
    else if (n.type === 'CatchClause') next = [...scope, new Set(bound(n.param))];
    else if (n.type === 'ForStatement' && n.init) next = [...scope, new Set(lexical([n.init]))];
    else if (n.type === 'ForOfStatement' || n.type === 'ForInStatement') next = [...scope, new Set(lexical([n.left]))];
    for (const k of kids(n)) walk(k, next);
  };
  walk(root, []);
  return [...seen];
}

/** O trecho sem os nomes: só a forma, os campos e os valores. */
function shape(n) {
  if (Array.isArray(n)) return `[${n.map(shape).join()}]`;
  if (n === null || n === undefined) return '~';
  if (!isNode(n)) return typeof n === 'object' ? JSON.stringify(n) : String(n);
  if (n.type === 'Identifier') return '$';
  if (n.type === 'Literal') return n.regex ? `/${n.regex.pattern}/${n.regex.flags}` : JSON.stringify(n.bigint ?? n.value);
  const key = (k) => (n.computed ? shape(k) : k.type === 'Identifier' ? k.name : shape(k));
  if (n.type === 'MemberExpression') return `(${shape(n.object)}${n.optional ? '?' : ''}.${key(n.property)})`;
  if (n.type === 'Property') return `{${n.kind}:${key(n.key)}=${shape(n.value)}}`;
  return `${n.type}(${Object.keys(n).filter((k) => !['type', 'start', 'end', 'raw'].includes(k)).sort().map((k) => `${k}:${shape(n[k])}`).join()})`;
}

export class Chunk {
  constructor(name, source) {
    this.name = name;
    this.source = source;
    this.decls = new Map(); // nome → { node, fn, code, at }
    this.imports = [];
    this.exports = new Map(); // nome de fora → nome de dentro
    this.effects = [];
    this.cache = new Map();
    const ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module' });
    const src = (n) => source.slice(n.start, n.end);
    for (const s of ast.body) {
      if (s.type === 'ImportDeclaration') this.imports.push({ from: s.source.value, names: s.specifiers.map((x) => ({ local: x.local.name, code: x.type === "ImportSpecifier" ? `${src(x.imported)} as ${x.local.name}` : null, all: src(x) })) });
      else if (s.type === 'ExportNamedDeclaration' && !s.declaration && !s.source) for (const e of s.specifiers) this.exports.set(e.exported.name, e.local.name);
      else this.declare(s.type.startsWith('Export') && s.declaration ? s.declaration : s, src);
    }
  }

  declare(s, src) {
    if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) this.decls.set(s.id.name, { node: s, fn: s.type === 'FunctionDeclaration', code: src(s), at: s.start });
    else if (s.type === 'VariableDeclaration') {
      for (const d of s.declarations) {
        const decl = { node: d.init, fn: !!d.init && FN.has(d.init.type), code: `${s.kind} ${src(d)};`, at: d.start };
        for (const n of bound(d.id)) this.decls.set(n, decl);
      }
    } else if (s.type === 'ExpressionStatement') this.effects.push({ node: s, code: `${src(s)};`, at: s.start });
  }

  free(d) { return (d.free ||= d.node ? freeNames(d.node) : []); }

  shallow(name) {
    const d = this.decls.get(name);
    return d && d.fn ? (d.shallow ||= sha(shape({ ...d.node, id: null, type: 'F', expression: null }))) : null;
  }

  /** A função mais tudo o que ela chama neste arquivo, e as constantes pequenas. As tabelas de dados ficam de fora. */
  deep(name) {
    const seen = new Set();
    const parts = [];
    const add = (n) => {
      const d = this.decls.get(n);
      if (!d || seen.has(d)) return;
      seen.add(d);
      if (d.fn) { parts.push(this.shallow(n)); this.free(d).forEach(add); return; }
      const v = d.node ? shape(d.node) : '';
      if (v.length < 400) parts.push(v);
    };
    add(name);
    return sha(parts.join('|'));
  }

  find(hash) {
    this.byHash ||= Map.groupBy([...this.decls.keys()].filter((n) => this.decls.get(n).fn), (n) => this.shallow(n));
    return this.byHash.get(hash) || [];
  }

  /** Só as funções pedidas e o que elas usam: o resto do jogo (telas, sons, rede) nem é carregado. */
  extract(wanted) {
    const need = new Set();
    const queue = Object.values(wanted);
    const effects = new Set();
    while (queue.length) {
      const d = this.decls.get(queue.pop());
      if (!d || need.has(d)) continue;
      need.add(d);
      queue.push(...this.free(d));
      if (!queue.length) {
        for (const e of this.effects) {
          if (effects.has(e)) continue;
          const x = e.node.expression;
          let t = x.type === 'AssignmentExpression' ? x.left : x.type === 'CallExpression' && x.arguments.length === 1 && x.arguments[0].type === 'LogicalExpression' ? x.arguments[0].left : null;
          while (t && t.type === 'MemberExpression') t = t.object;
          if (t && t.type === 'Identifier' && need.has(this.decls.get(t.name))) { effects.add(e); queue.push(...freeNames(e.node)); }
        }
      }
    }
    // Dos outros arquivos, só o que é usado: sem isso, a tela de entrada do jogo carregaria junto.
    const used = new Set([...need].flatMap((d) => this.free(d)));
    const imports = this.imports.flatMap(({ from, names }) => {
      const mine = names.filter((n) => used.has(n.local));
      const named = mine.filter((n) => n.code).map((n) => n.code);
      return [...(named.length ? [`import{${named.join()}}from${JSON.stringify(from)};`] : []), ...mine.filter((n) => !n.code).map((n) => `import ${n.all} from${JSON.stringify(from)};`)];
    });
    const body = [...need, ...effects].sort((a, b) => a.at - b.at).map((d) => d.code);
    return [...imports, ...body, `export{${Object.entries(wanted).map(([k, n]) => `${n} as ${k}`).join()}};`].join('\n');
  }
}
