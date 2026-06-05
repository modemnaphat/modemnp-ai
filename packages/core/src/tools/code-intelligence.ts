import fs from "node:fs/promises"
import path from "node:path"
import ts from "typescript"
import { z } from "zod"

import {
  resolveRepoPath,
  toRelativePath,
  walkRepoFiles,
} from "./path-safety.js"

const CODE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".cts",
])

export const fileOutlineSchema = z.object({
  path: z.string(),
})

export const findSymbolsSchema = z.object({
  query: z.string().default(""),
  path: z.string().default("."),
  maxResults: z.number().int().min(1).max(500).default(100),
})

export const findReferencesSchema = z.object({
  query: z.string(),
  path: z.string().default("."),
  maxResults: z.number().int().min(1).max(500).default(100),
})

type SymbolKind =
  | "function"
  | "class"
  | "interface"
  | "type"
  | "enum"
  | "method"
  | "variable"
  | "import"
  | "export"

type SymbolInfo = {
  name: string
  kind: SymbolKind
  path: string
  line: number
  exported: boolean
}

function isCodeFile(
  file: string
) {
  return CODE_EXTENSIONS.has(
    path.extname(file)
  )
}

function getLine(
  sourceFile: ts.SourceFile,
  node: ts.Node
) {
  return sourceFile
    .getLineAndCharacterOfPosition(
      node.getStart(sourceFile)
    ).line + 1
}

function hasExportModifier(
  node: ts.Node
) {
  return Boolean(
    ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((modifier) => {
        return modifier.kind === ts.SyntaxKind.ExportKeyword
      })
  )
}

function getName(
  node: ts.Node
) {
  if (
    "name" in node &&
    node.name &&
    ts.isIdentifier(node.name as ts.Node)
  ) {
    return (node.name as ts.Identifier).text
  }

  return undefined
}

function collectSymbols(
  sourceFile: ts.SourceFile,
  relativePath: string
) {
  const symbols: SymbolInfo[] = []

  function add(
    node: ts.Node,
    kind: SymbolKind,
    fallbackName?: string
  ) {
    const name =
      getName(node) ?? fallbackName

    if (!name) {
      return
    }

    symbols.push({
      name,
      kind,
      path: relativePath,
      line: getLine(sourceFile, node),
      exported: hasExportModifier(node),
    })
  }

  function visit(
    node: ts.Node
  ) {
    if (ts.isFunctionDeclaration(node)) {
      add(node, "function")
    }

    if (ts.isClassDeclaration(node)) {
      add(node, "class")
    }

    if (ts.isInterfaceDeclaration(node)) {
      add(node, "interface")
    }

    if (ts.isTypeAliasDeclaration(node)) {
      add(node, "type")
    }

    if (ts.isEnumDeclaration(node)) {
      add(node, "enum")
    }

    if (ts.isMethodDeclaration(node)) {
      const name = node.name.getText(sourceFile)
      add(node, "method", name)
    }

    if (ts.isVariableStatement(node)) {
      for (const declaration of node.declarationList.declarations) {
        const name = declaration.name.getText(sourceFile)

        symbols.push({
          name,
          kind: "variable",
          path: relativePath,
          line: getLine(sourceFile, declaration),
          exported: hasExportModifier(node),
        })
      }
    }

    if (ts.isImportDeclaration(node)) {
      symbols.push({
        name: node.moduleSpecifier.getText(sourceFile).replace(/^["']|["']$/g, ""),
        kind: "import",
        path: relativePath,
        line: getLine(sourceFile, node),
        exported: false,
      })
    }

    if (ts.isExportDeclaration(node)) {
      symbols.push({
        name: node.moduleSpecifier
          ? node.moduleSpecifier.getText(sourceFile).replace(/^["']|["']$/g, "")
          : "local export",
        kind: "export",
        path: relativePath,
        line: getLine(sourceFile, node),
        exported: true,
      })
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)

  return symbols
}

async function getSymbolsForFile(
  file: string
) {
  const fullPath =
    resolveRepoPath(file)

  const content = await fs.readFile(
    fullPath,
    "utf8"
  )

  const sourceFile =
    ts.createSourceFile(
      fullPath,
      content,
      ts.ScriptTarget.Latest,
      true
    )

  return collectSymbols(
    sourceFile,
    toRelativePath(fullPath)
  )
}

export async function fileOutlineTool(
  input: unknown
) {
  const { path } =
    fileOutlineSchema.parse(input)

  const symbols =
    await getSymbolsForFile(path)

  return JSON.stringify(
    {
      path,
      symbols,
    },
    null,
    2
  )
}

export async function findSymbolsTool(
  input: unknown
) {
  const {
    query,
    path,
    maxResults,
  } = findSymbolsSchema.parse(input)

  const normalizedQuery =
    query.toLowerCase()

  const files = (
    await walkRepoFiles(path)
  ).filter(isCodeFile)

  const matches: SymbolInfo[] = []

  for (const file of files) {
    try {
      const symbols =
        await getSymbolsForFile(
          toRelativePath(file)
        )

      for (const symbol of symbols) {
        if (
          !normalizedQuery ||
          symbol.name.toLowerCase().includes(normalizedQuery)
        ) {
          matches.push(symbol)
        }

        if (matches.length >= maxResults) {
          return JSON.stringify(
            {
              matches,
              truncated: true,
            },
            null,
            2
          )
        }
      }
    } catch {
      // ignore files that cannot be parsed/read
    }
  }

  return JSON.stringify(
    {
      matches,
      truncated: false,
    },
    null,
    2
  )
}

export async function findReferencesTool(
  input: unknown
) {
  const {
    query,
    path,
    maxResults,
  } = findReferencesSchema.parse(input)

  const files = (
    await walkRepoFiles(path)
  ).filter(isCodeFile)

  const matches: Array<{
    path: string
    line: number
    column: number
    snippet: string
  }> = []

  for (const file of files) {
    try {
      const content =
        await fs.readFile(file, "utf8")

      const lines = content.split(/\r?\n/)

      for (
        let index = 0;
        index < lines.length;
        index++
      ) {
        const column =
          lines[index].indexOf(query)

        if (column === -1) {
          continue
        }

        matches.push({
          path: toRelativePath(file),
          line: index + 1,
          column: column + 1,
          snippet: lines[index].trim(),
        })

        if (matches.length >= maxResults) {
          return JSON.stringify(
            {
              matches,
              truncated: true,
            },
            null,
            2
          )
        }
      }
    } catch {
      // ignore unreadable files
    }
  }

  return JSON.stringify(
    {
      matches,
      truncated: false,
    },
    null,
    2
  )
}
