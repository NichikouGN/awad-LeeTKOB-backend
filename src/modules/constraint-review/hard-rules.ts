import type Parser from "web-tree-sitter";
import type { ConstraintInput, ConstraintVerdict } from "./contract";
import { nodes, parseCpp } from "./cpp-parser";

type Node = Parser.SyntaxNode;
type Scope = {
  parent?: Scope;
  namespace: string;
  symbols: Map<string, string>;
  imports: string[];
};
const scopes = new Set([
  "translation_unit",
  "compound_statement",
  "namespace_definition",
  "function_definition",
  "class_specifier",
  "struct_specifier",
  "lambda_expression",
  "for_statement",
  "if_statement",
]);

function nameOf(node: Node | null): string {
  if (!node) return "";
  if (node.type === "qualified_identifier") {
    const scope = nameOf(node.childForFieldName("scope"));
    const name = nameOf(node.childForFieldName("name"));
    const qualified = scope ? `${scope}::${name}` : name;
    return node.children[0]?.type === "::" ? `::${qualified}` : qualified;
  }
  if (node.type.startsWith("template_"))
    return nameOf(node.childForFieldName("name"));
  if (node.type.endsWith("declarator"))
    return nameOf(node.childForFieldName("declarator"));
  return node.text.replace(/^::/, "");
}

function lookup(name: string, scope: Scope): string | undefined {
  for (
    let current: Scope | undefined = scope;
    current;
    current = current.parent
  ) {
    const found = current.symbols.get(name);
    if (found) return found;
  }
}

function resolve(name: string, scope: Scope): string {
  if (name.startsWith("::")) return name.slice(2);
  const [first, ...rest] = name.split("::");
  const symbol = lookup(first, scope);
  return [symbol ?? first, ...rest].join("::");
}

function snapshot(scope: Scope): Scope {
  const chain: Scope[] = [];
  for (
    let current: Scope | undefined = scope;
    current;
    current = current.parent
  ) {
    if (chain.length >= 128 || current.symbols.size > 512)
      throw new Error("C++ scope analysis limit");
    chain.push(current);
  }
  let copied: Scope | undefined;
  for (const current of chain.reverse())
    copied = {
      parent: copied,
      namespace: current.namespace,
      symbols: new Map(current.symbols),
      imports: [...current.imports],
    };
  if (!copied) throw new Error("Missing C++ scope");
  return copied;
}

function importedNamespaces(scope: Scope): string[] {
  const result: string[] = [];
  for (
    let current: Scope | undefined = scope;
    current;
    current = current.parent
  )
    result.push(...current.imports);
  return result;
}

function references(
  all: Node[],
): { name: string; line: number; scope: Scope }[] {
  const byNode = new Map<number, Scope>();
  const namedScopes = new Map<string, Scope>();
  const refs: { name: string; line: number; scope: Scope }[] = [];
  const root: Scope = { namespace: "", symbols: new Map(), imports: [] };
  for (const node of all) {
    let scope = (node.parent && byNode.get(node.parent.id)) || root;
    if (node.type === "namespace_definition") {
      const name = nameOf(node.childForFieldName("name"));
      if (name)
        scope.symbols.set(
          name,
          [scope.namespace, name].filter(Boolean).join("::"),
        );
    }
    if (node.type === "class_specifier" || node.type === "struct_specifier") {
      const name = nameOf(node.childForFieldName("name"));
      if (name)
        scope.symbols.set(name, `${scope.namespace || "@local"}::${name}`);
    }
    // A function/class name belongs to its enclosing scope, not its own body.
    if (
      [
        "function_definition",
        "declaration",
        "parameter_declaration",
        "init_declarator",
      ].includes(node.type)
    ) {
      const name = nameOf(node.childForFieldName("declarator"));
      if (/^[A-Za-z_]\w*$/.test(name))
        scope.symbols.set(
          name,
          scope.namespace ? `${scope.namespace}::${name}` : `@local::${name}`,
        );
    }
    if (scopes.has(node.type) && node.type !== "translation_unit") {
      let namespace = [
        "namespace_definition",
        "class_specifier",
        "struct_specifier",
      ].includes(node.type)
        ? [scope.namespace, nameOf(node.childForFieldName("name"))]
            .filter(Boolean)
            .join("::")
        : scope.namespace;
      if (node.type === "function_definition") {
        const declared = nameOf(node.childForFieldName("declarator"));
        if (declared.includes("::")) {
          namespace = resolve(declared, scope)
            .replace(/^@local::/, "")
            .split("::")
            .slice(0, -1)
            .join("::");
          scope = namedScopes.get(namespace) ?? scope;
        }
      }
      const priorNamespace =
        node.type === "namespace_definition" && namespace
          ? namedScopes.get(namespace)
          : undefined;
      scope = priorNamespace ?? {
        parent: scope,
        namespace,
        symbols: new Map(),
        imports: [],
      };
      if (
        [
          "namespace_definition",
          "class_specifier",
          "struct_specifier",
        ].includes(node.type) &&
        namespace
      )
        namedScopes.set(namespace, scope);
      // C++ member lookup sees the complete class, including members declared
      // later than an inline method. A namespace does not have this rule.
      if (node.type === "class_specifier" || node.type === "struct_specifier") {
        for (const member of node.childForFieldName("body")?.namedChildren ??
          []) {
          const declarations = [
            member.childForFieldName("declarator"),
            ...member.namedChildren.filter(
              (child) => child.type === "function_declarator",
            ),
          ];
          for (const declaration of declarations) {
            const name = nameOf(declaration);
            if (/^[A-Za-z_]\w*$/.test(name))
              scope.symbols.set(name, `${namespace}::${name}`);
          }
        }
      }
    }
    byNode.set(node.id, scope);
    if (node.type === "namespace_alias_definition") {
      const name = node.childForFieldName("name");
      const target = node.namedChildren.at(-1);
      if (name && target)
        scope.symbols.set(name.text, resolve(nameOf(target), scope));
    }
    if (node.type === "using_declaration") {
      const target = node.namedChildren.at(-1);
      if (target) {
        const name = resolve(nameOf(target), scope);
        if (node.children.some((child) => child.type === "namespace"))
          scope.imports.push(name);
        else scope.symbols.set(name.split("::").at(-1) ?? name, name);
      }
    }
    if (node.type === "qualified_identifier") {
      // Only the outermost qualified name represents a complete reference.
      if (node.parent?.type === "qualified_identifier") continue;
      if (
        ["using_declaration", "namespace_alias_definition"].includes(
          node.parent?.type ?? "",
        )
      )
        continue;
      refs.push({
        name: nameOf(node),
        line: node.startPosition.row + 1,
        scope: snapshot(scope),
      });
    } else if (node.type === "call_expression") {
      const fn = node.childForFieldName("function");
      if (fn?.type === "identifier" || fn?.type === "template_function")
        refs.push({
          name: nameOf(fn),
          line: fn.startPosition.row + 1,
          scope: snapshot(scope),
        });
      else if (fn?.type === "field_expression") {
        const field = fn.childForFieldName("field");
        if (field)
          refs.push({
            name: nameOf(field),
            line: field.startPosition.row + 1,
            scope: snapshot(scope),
          });
      }
    } else if (
      ["template_function", "template_type", "type_identifier"].includes(
        node.type,
      ) &&
      node.parent?.type !== "template_type" &&
      node.parent?.type !== "qualified_identifier"
    ) {
      refs.push({
        name: nameOf(node),
        line: node.startPosition.row + 1,
        scope: snapshot(scope),
      });
    } else if (
      node.type === "identifier" &&
      [
        "argument_list",
        "return_statement",
        "pointer_expression",
        "assignment_expression",
      ].includes(node.parent?.type ?? "")
    ) {
      refs.push({
        name: nameOf(node),
        line: node.startPosition.row + 1,
        scope: snapshot(scope),
      });
    }
  }
  return refs;
}

function expandSimpleObjectMacros(
  sourceCode: string,
  all: Node[],
): string | null {
  const directives = all.filter(
    (node) =>
      node.type.startsWith("preproc_") &&
      node.type !== "preproc_arg" &&
      node.type !== "preproc_params",
  );
  const definitions: {
    name: string;
    replacement: string;
    end: number;
  }[] = [];
  const names = new Set<string>();

  for (const directive of directives) {
    if (directive.type === "preproc_include") continue;
    if (directive.type !== "preproc_def") return null;
    const match = directive.text.match(
      /^[ \t]*#[ \t]*define[ \t]+([A-Za-z_][A-Za-z_0-9]*)[ \t]+([^\r\n]+?)[ \t]*(?:\r?\n)?$/,
    );
    const replacement = match?.[2].trim();
    if (
      !match ||
      !replacement ||
      names.has(match[1]) ||
      names.size >= 256 ||
      /[#\\'"`]|\/[/*]/.test(replacement)
    )
      return null;
    names.add(match[1]);
    definitions.push({
      name: match[1],
      replacement,
      end: directive.endIndex,
    });
  }
  if (!definitions.length) return sourceCode;
  const definitionsByName = new Map(
    definitions.map((definition) => [definition.name, definition]),
  );
  const directiveRanges = directives
    .map(({ startIndex, endIndex }) => ({ start: startIndex, end: endIndex }))
    .sort((a, b) => a.start - b.start);
  const insideDirective = (node: Node) => {
    let low = 0;
    let high = directiveRanges.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (directiveRanges[middle].start <= node.startIndex) low = middle + 1;
      else high = middle;
    }
    const range = directiveRanges[low - 1];
    return !!range && node.endIndex <= range.end;
  };

  const expand = (
    text: string,
    position: number,
    chain: Set<string> = new Set(),
  ): string | null => {
    let result = "";
    let cursor = 0;
    const identifiers = /[A-Za-z_][A-Za-z_0-9]*/g;
    for (const match of text.matchAll(identifiers)) {
      const start = match.index;
      const name = match[0];
      result += text.slice(cursor, start);
      const definition = definitionsByName.get(name);
      if (!definition || definition.end > position) {
        result += name;
      } else {
        if (chain.has(name) || chain.size >= 16) return null;
        const nextChain = new Set(chain);
        nextChain.add(name);
        const expanded = expand(definition.replacement, position, nextChain);
        if (expanded === null) return null;
        result += expanded;
      }
      cursor = start + name.length;
    }
    return result + text.slice(cursor);
  };

  const edits: { start: number; end: number; text: string }[] = directives
    .filter((directive) => directive.type === "preproc_def")
    .map((directive) => ({
      start: directive.startIndex,
      end: directive.endIndex,
      text: directive.text.replace(/[^\r\n]/g, " "),
    }));
  let expandedBytes = Buffer.byteLength(sourceCode);
  for (const node of all) {
    if (
      node.childCount !== 0 ||
      !/^[A-Za-z_][A-Za-z_0-9]*$/.test(node.text) ||
      insideDirective(node)
    )
      continue;
    const definition = definitionsByName.get(node.text);
    if (!definition || definition.end > node.startIndex) continue;
    const replacement = expand(definition.replacement, node.startIndex);
    if (replacement === null) return null;
    expandedBytes +=
      Buffer.byteLength(replacement) - Buffer.byteLength(node.text);
    if (expandedBytes > 65_536) return null;
    edits.push({
      start: node.startIndex,
      end: node.endIndex,
      text: replacement,
    });
  }

  let expanded = sourceCode;
  for (const edit of edits.sort((a, b) => b.start - a.start))
    expanded =
      expanded.slice(0, edit.start) + edit.text + expanded.slice(edit.end);
  return Buffer.byteLength(expanded) <= 65_536 ? expanded : null;
}

type StatementMacroExpansion = {
  sourceCode: string;
  expansions: {
    callLine: number;
    definitionLine: number;
    statementTypes: string[];
  }[];
};

const statementKeywords: Record<string, string[]> = {
  for_statement: ["for"],
  for_range_loop: ["for"],
  while_statement: ["while"],
  do_statement: ["do", "while"],
  goto_statement: ["goto"],
};

async function expandSafeStatementMacros(
  sourceCode: string,
  all: Node[],
): Promise<StatementMacroExpansion | null> {
  const directives = all.filter(
    (node) =>
      node.type.startsWith("preproc_") &&
      node.type !== "preproc_arg" &&
      node.type !== "preproc_params",
  );
  const functionDirectives = directives.filter(
    (node) => node.type === "preproc_function_def",
  );
  if (!functionDirectives.length) return { sourceCode, expansions: [] };

  const objectNames = new Set(
    directives
      .filter((node) => node.type === "preproc_def")
      .map(
        (node) =>
          node.text.match(
            /^[ \t]*#[ \t]*define[ \t]+([A-Za-z_][A-Za-z_0-9]*)/,
          )?.[1],
      )
      .filter((name): name is string => !!name),
  );
  const definitions: {
    name: string;
    parameters: string[];
    replacement: string;
    end: number;
    line: number;
    statementTypes: string[];
  }[] = [];
  const names = new Set<string>();

  for (const directive of functionDirectives) {
    const match = directive.text.match(
      /^[ \t]*#[ \t]*define[ \t]+([A-Za-z_][A-Za-z_0-9]*)\(([^()\r\n]*)\)[ \t]*([^\r\n]+?)[ \t]*(?:\r?\n)?$/,
    );
    const replacement = match?.[3].trim();
    const parameters = match?.[2].trim()
      ? match[2].split(",").map((parameter) => parameter.trim())
      : [];
    if (
      !match ||
      !replacement ||
      replacement.length > 8_192 ||
      objectNames.has(match[1]) ||
      names.has(match[1]) ||
      names.size >= 128 ||
      parameters.length > 16 ||
      parameters.some((parameter) => !/^[A-Za-z_]\w*$/.test(parameter)) ||
      new Set(parameters).size !== parameters.length ||
      /[#\\'"`]|\/[/*]/.test(replacement)
    )
      return null;

    const probe = await parseCpp(`void __macro_probe(){${replacement} {}}`);
    const statementTypes = nodes(probe.rootNode)
      .filter((node) => Object.hasOwn(statementKeywords, node.type))
      .map((node) => node.type);
    const parseError = probe.rootNode.hasError();
    probe.delete();
    if (parseError || !statementTypes.length) return null;

    names.add(match[1]);
    definitions.push({
      name: match[1],
      parameters,
      replacement,
      end: directive.endIndex,
      line: directive.startPosition.row + 1,
      statementTypes: [...new Set(statementTypes)],
    });
  }

  if (
    definitions.some((definition) =>
      definitions.some((other) =>
        new RegExp(`\\b${other.name}\\s*\\(`).test(definition.replacement),
      ),
    )
  )
    return null;

  const definitionsByName = new Map(
    definitions.map((definition) => [definition.name, definition]),
  );
  const edits: { start: number; end: number; text: string }[] =
    functionDirectives.map((directive) => ({
      start: directive.startIndex,
      end: directive.endIndex,
      text: directive.text.replace(/[^\r\n]/g, " "),
    }));
  const expansions: StatementMacroExpansion["expansions"] = [];

  for (const node of all) {
    if (node.type !== "call_expression") continue;
    const fn = node.childForFieldName("function");
    const name = fn?.text.split("::").at(-1);
    const definition = name ? definitionsByName.get(name) : undefined;
    if (!definition || definition.end > node.startIndex) continue;
    if (fn?.type !== "identifier") return null;

    const args = node
      .childForFieldName("arguments")
      ?.namedChildren.map((argument) => argument.text);
    if (!args || args.length !== definition.parameters.length) return null;
    let replacement = definition.replacement;
    for (const [index, parameter] of definition.parameters.entries())
      replacement = replacement.replace(
        new RegExp(`\\b${parameter}\\b`, "g"),
        () => args[index],
      );
    edits.push({
      start: node.startIndex,
      end: node.endIndex,
      text: replacement,
    });
    expansions.push({
      callLine: node.startPosition.row + 1,
      definitionLine: definition.line,
      statementTypes: definition.statementTypes,
    });
  }

  const orderedEdits = edits.sort((a, b) => b.start - a.start);
  for (let index = 1; index < orderedEdits.length; index++)
    if (orderedEdits[index - 1].start < orderedEdits[index].end) return null;

  let expanded = sourceCode;
  for (const edit of orderedEdits)
    expanded =
      expanded.slice(0, edit.start) + edit.text + expanded.slice(edit.end);
  if (Buffer.byteLength(expanded) > 65_536) return null;
  return { sourceCode: expanded, expansions };
}

export async function checkHardRules(
  sourceCode: string,
  constraints: ConstraintInput[],
): Promise<ConstraintVerdict[]> {
  const results: ConstraintVerdict[] = constraints.map((constraint) => ({
    constraint: constraint.id,
    verdict: "unsure",
    evidence: [],
    method: /^(Do not use|Do not call)\b/i.test(constraint.text.trim())
      ? "hard_rule"
      : "semantic",
    reason: "semantic-constraint",
  }));
  if (!results.some((result) => result.method === "hard_rule")) return results;
  let tree: Parser.Tree | undefined;
  try {
    if (Buffer.byteLength(sourceCode) > 65_536) throw new Error("source-limit");
    tree = await parseCpp(sourceCode);
    let all = nodes(tree.rootNode);
    const statementMacros = await expandSafeStatementMacros(sourceCode, all);
    let analysisSource = statementMacros?.sourceCode ?? sourceCode;
    let unsupported = statementMacros === null;
    if (!unsupported && statementMacros && analysisSource !== sourceCode) {
      tree.delete();
      tree = undefined;
      tree = await parseCpp(analysisSource);
      all = nodes(tree.rootNode);
      unsupported = tree.rootNode.hasError();
    } else unsupported ||= tree.rootNode.hasError();
    const expandedSource = unsupported
      ? null
      : expandSimpleObjectMacros(analysisSource, all);
    unsupported ||= expandedSource === null;
    if (
      !unsupported &&
      expandedSource !== null &&
      expandedSource !== analysisSource
    ) {
      tree.delete();
      tree = undefined;
      tree = await parseCpp(expandedSource);
      analysisSource = expandedSource;
      all = nodes(tree.rootNode);
      unsupported = tree.rootNode.hasError();
    }
    unsupported ||= all.some(
      (node) =>
        node.type.startsWith("preproc_") &&
        node.type !== "preproc_include" &&
        node.type !== "preproc_arg",
    );
    const refs = unsupported ? [] : references(all);
    const lines = sourceCode.split(/\r?\n/);
    for (const [index, constraint] of constraints.entries()) {
      const result = results[index];
      if (result.method !== "hard_rule") continue;
      const banned = [...constraint.text.matchAll(/`([^`]+)`/g)].map((match) =>
        match[1].replace(/\s/g, "").replace(/^::/, ""),
      );
      if (
        !banned.length ||
        banned.some((name) => !/^[A-Za-z_]\w*(::[A-Za-z_]\w*)*$/.test(name))
      ) {
        result.reason = "unsupported-ban-list";
        continue;
      }
      if (unsupported) {
        result.reason = "cpp-preprocessing-or-parse-unsupported";
        continue;
      }
      const evidenceLines = new Set<number>();
      let ambiguous = false;
      for (const node of all) {
        const keywords = statementKeywords[node.type];
        if (keywords?.some((keyword) => banned.includes(keyword)))
          evidenceLines.add(node.startPosition.row + 1);
      }
      if (banned.includes("goto")) {
        const functionId = (node: Node) => {
          let current: Node | null = node;
          while (current && current.type !== "function_definition")
            current = current.parent;
          return current?.id;
        };
        const targets = new Map<number, Set<string>>();
        for (const node of all) {
          if (node.type !== "goto_statement") continue;
          const owner = functionId(node);
          const target = node.namedChildren.find(
            (child) => child.type === "statement_identifier",
          )?.text;
          if (owner === undefined || !target) continue;
          const names = targets.get(owner) ?? new Set<string>();
          names.add(target);
          targets.set(owner, names);
        }
        for (const node of all) {
          if (node.type !== "labeled_statement") continue;
          const owner = functionId(node);
          const target = node.namedChildren.find(
            (child) => child.type === "statement_identifier",
          )?.text;
          if (owner !== undefined && target && targets.get(owner)?.has(target))
            evidenceLines.add(node.startPosition.row + 1);
        }
      }
      for (const expansion of statementMacros?.expansions ?? [])
        if (
          evidenceLines.has(expansion.callLine) &&
          expansion.statementTypes.some((type) =>
            statementKeywords[type]?.some((keyword) =>
              banned.includes(keyword),
            ),
          )
        )
          evidenceLines.add(expansion.definitionLine);
      for (const ref of refs) {
        const resolved = resolve(ref.name, ref.scope);
        const candidates = [resolved];
        if (!ref.name.includes("::") && !lookup(ref.name, ref.scope)) {
          for (const ns of importedNamespaces(ref.scope))
            candidates.push(`${ns}::${ref.name}`);
          if (ref.scope.namespace)
            candidates.push(`${ref.scope.namespace}::${ref.name}`);
        }
        if (banned.some((name) => candidates.includes(name)))
          evidenceLines.add(ref.line);
        // Overload resolution between a local function and a using-directive
        // needs a compiler. Never infer a violation in that ambiguous case.
        if (
          !ref.name.includes("::") &&
          resolved.startsWith("@local::") &&
          banned.some((name) =>
            importedNamespaces(ref.scope).some(
              (ns) => `${ns}::${ref.name}` === name,
            ),
          )
        )
          ambiguous = true;
      }
      if (evidenceLines.size) {
        result.verdict = "violation";
        result.evidence = [...evidenceLines]
          .sort((a, b) => a - b)
          .map((line) => ({ line, text: lines[line - 1] }));
        delete result.reason;
      } else if (ambiguous) result.reason = "cpp-name-resolution-ambiguous";
      else {
        result.verdict = "violation";
        delete result.reason;
      }
    }
  } catch {
    for (const result of results) {
      if (result.method === "hard_rule")
        result.reason = "cpp-parser-unavailable";
    }
  } finally {
    tree?.delete();
  }
  return results;
}
