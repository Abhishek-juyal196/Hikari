import { workspaceService } from '../workspaceService'
import { useSettingsStore } from '../../store/settingsStore'
import { useWorkspaceStore } from '../../store/workspaceStore'

export interface ToolDefinition {
  name: string
  description: string
  parameters: Record<string, { type: string; description: string; required?: boolean }>
  destructive?: boolean
  requiresApproval?: boolean
}

export interface ToolResult {
  success: boolean
  output: string
}

const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'project_tree',
    description: 'Show a compact recursive tree of the workspace or a folder',
    parameters: {
      path: { type: 'string', description: 'Directory path (empty for workspace root)' },
      max_items: { type: 'number', description: 'Maximum number of entries to return' },
    },
  },
  {
    name: 'read_file',
    description: 'Read the contents of a file in the workspace',
    parameters: {
      path: { type: 'string', description: 'Relative or absolute path to the file', required: true },
    },
  },
  {
    name: 'write_file',
    description: 'Write or overwrite a file with new content',
    parameters: {
      path: { type: 'string', description: 'Path to the file', required: true },
      content: { type: 'string', description: 'Full file content to write', required: true },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'replace_in_file',
    description: 'Replace one exact text segment in a file. Prefer this for small edits after reading the file. If exact text fails because of line endings/indentation, retry with smart_replace_in_file.',
    parameters: {
      path: { type: 'string', description: 'Path to the file', required: true },
      old_text: { type: 'string', description: 'Exact text currently in the file', required: true },
      new_text: { type: 'string', description: 'Replacement text', required: true },
      replace_all: { type: 'boolean', description: 'Replace every occurrence instead of requiring exactly one match' },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'smart_replace_in_file',
    description: 'Replace text in a file with forgiving line-ending and whitespace matching. Best for targeted edits when exact replace_in_file does not match.',
    parameters: {
      path: { type: 'string', description: 'Path to the file', required: true },
      old_text: { type: 'string', description: 'Text currently in the file', required: true },
      new_text: { type: 'string', description: 'Replacement text', required: true },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'insert_in_file',
    description: 'Insert content before or after an exact anchor in a file without rewriting the whole file.',
    parameters: {
      path: { type: 'string', description: 'Path to the file', required: true },
      anchor: { type: 'string', description: 'Exact text anchor currently in the file', required: true },
      content: { type: 'string', description: 'Content to insert', required: true },
      position: { type: 'string', description: 'before or after the anchor' },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'append_file',
    description: 'Append content to the end of a file',
    parameters: {
      path: { type: 'string', description: 'Path to the file', required: true },
      content: { type: 'string', description: 'Content to append', required: true },
    },
  },
  {
    name: 'create_file',
    description: 'Create a new empty file or file with content',
    parameters: {
      path: { type: 'string', description: 'Path for the new file', required: true },
      content: { type: 'string', description: 'Optional initial content' },
    },
  },
  {
    name: 'delete_file',
    description: 'Delete a file',
    parameters: {
      path: { type: 'string', description: 'Path to the file to delete', required: true },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'create_folder',
    description: 'Create a new folder (and parent folders if needed)',
    parameters: {
      path: { type: 'string', description: 'Path for the new folder', required: true },
    },
  },
  {
    name: 'copy_path',
    description: 'Copy a file or folder to another path',
    parameters: {
      source: { type: 'string', description: 'Source file or folder path', required: true },
      destination: { type: 'string', description: 'Destination path', required: true },
    },
  },
  {
    name: 'move_path',
    description: 'Move a file or folder to another path',
    parameters: {
      source: { type: 'string', description: 'Source file or folder path', required: true },
      destination: { type: 'string', description: 'Destination path', required: true },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'delete_folder',
    description: 'Delete a folder and all its contents',
    parameters: {
      path: { type: 'string', description: 'Path to the folder to delete', required: true },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'rename',
    description: 'Rename a file or folder',
    parameters: {
      path: { type: 'string', description: 'Current path', required: true },
      new_name: { type: 'string', description: 'New name (not full path)', required: true },
    },
    destructive: true,
    requiresApproval: true,
  },
  {
    name: 'list_directory',
    description: 'List contents of a directory',
    parameters: {
      path: { type: 'string', description: 'Directory path (empty for workspace root)' },
    },
  },
  {
    name: 'search_files',
    description: 'Search for files by name pattern (supports * and ** globs)',
    parameters: {
      pattern: { type: 'string', description: 'File name pattern e.g. *.ts, **/test/*.js', required: true },
    },
  },
  {
    name: 'search_text',
    description: 'Search for text across all files in the workspace',
    parameters: {
      query: { type: 'string', description: 'Text to search for', required: true },
      regex: { type: 'boolean', description: 'Use regex matching' },
    },
  },
  {
    name: 'run_terminal',
    description: 'Execute a terminal command in the workspace directory',
    parameters: {
      command: { type: 'string', description: 'Shell command to run', required: true },
    },
    requiresApproval: true,
  },
]

export function getToolsSystemPrompt(): string {
  const toolList = TOOL_DEFINITIONS.map(t => {
    const params = Object.entries(t.parameters)
      .map(([k, v]) => `  - ${k} (${v.type}${v.required ? ', required' : ''}): ${v.description}`)
      .join('\n')
    return `- ${t.name}: ${t.description}\n${params}`
  }).join('\n\n')

  return `You have access to filesystem tools. Behave like a coding agent inside the opened workspace.

Core workflow:
- Inspect relevant files and directories before editing.
- Prefer targeted edits with replace_in_file. Use write_file for new files or full rewrites only when appropriate.
- If replace_in_file fails due to an exact-match problem, use smart_replace_in_file or insert_in_file instead of rewriting the entire file.
- Create folders and files directly when asked.
- Run verification commands when useful, such as tests, type checks, builds, or linters.
- Keep all paths inside the workspace and use relative paths when possible.
- Summarize changed files and verification results when finished.

When the user asks you to create, modify, delete, search, or understand project files, USE THE TOOLS instead of printing code blocks.

To call a tool, output exactly one block in this format:
<tool_call>
{"name": "tool_name", "arguments": {"param": "value"}}
</tool_call>

You may call multiple tools by outputting multiple <tool_call> blocks.
After tool results are provided, continue working until the task is complete.

Available tools:
${toolList}`
}

async function confirmIfNeeded(tool: ToolDefinition, args: Record<string, unknown>): Promise<boolean> {
  const autoApprove = useSettingsStore.getState().autoApproveAiActions
  if (autoApprove) return true
  if (!tool.destructive && !tool.requiresApproval) return true

  const pathArg = args.path || args.source || args.destination || args.command || ''
  const title = tool.destructive ? 'Confirm Destructive Action' : 'Confirm Action'
  const message = tool.name === 'run_terminal'
    ? `Run command: ${args.command}`
    : `${tool.name.replace(/_/g, ' ')}: ${pathArg}`

  return useWorkspaceStore.getState().requestConfirmation(title, String(message), async () => {})
}

export async function executeTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const tool = TOOL_DEFINITIONS.find(t => t.name === name)
  if (!tool) {
    return { success: false, output: `Unknown tool: ${name}` }
  }

  const approved = await confirmIfNeeded(tool, args)
  if (!approved) {
    return { success: false, output: 'Action cancelled by user' }
  }

  try {
    switch (name) {
      case 'project_tree': {
        const maxItems = Math.max(1, Math.min(Number(args.max_items ?? 200), 1000))
        const rootPath = args.path ? String(args.path) : undefined
        const root = rootPath
          ? workspaceService.resolvePath(rootPath)
          : workspaceService.getWorkspacePath()
        if (!root) return { success: false, output: 'No workspace open' }

        const items = await workspaceService.listDirectoryRecursive(rootPath)
        const limited = items.slice(0, maxItems)
        const rootRel = workspaceService.toRelativePath(root)
        const lines = limited.map((item) => {
          const rel = workspaceService.toRelativePath(item.path)
          const depth = rel.split(/[\\/]/).length - (rootRel === root ? 0 : rootRel.split(/[\\/]/).length)
          const indent = '  '.repeat(Math.max(0, depth))
          return `${indent}${item.isDirectory ? '[dir]' : '[file]'} ${item.name}`
        })
        const suffix = items.length > limited.length ? `\n... ${items.length - limited.length} more entries` : ''
        return { success: true, output: lines.join('\n') + suffix || '(empty workspace)' }
      }
      case 'read_file': {
        const res = await workspaceService.readFile(String(args.path))
        if (!res.success) return { success: false, output: res.error || 'Failed to read file' }
        await workspaceService.openFileInEditor(String(args.path))
        const rel = workspaceService.toRelativePath(workspaceService.resolvePath(String(args.path)))
        return { success: true, output: `File: ${rel}\n\n${res.content?.slice(0, 50000) || ''}` }
      }
      case 'write_file': {
        const res = await workspaceService.writeFile(String(args.path), String(args.content ?? ''))
        if (!res.success) return { success: false, output: res.error || 'Failed to write file' }
        await workspaceService.openFileInEditor(String(args.path))
        return { success: true, output: `Successfully wrote ${args.path}` }
      }
      case 'replace_in_file': {
        const path = String(args.path)
        const oldText = String(args.old_text ?? '')
        const newText = String(args.new_text ?? '')
        if (!oldText) return { success: false, output: 'old_text is required' }

        const read = await workspaceService.readFile(path)
        if (!read.success || read.content === undefined) {
          return { success: false, output: read.error || 'Failed to read file' }
        }

        const occurrences = read.content.split(oldText).length - 1
        if (occurrences === 0) {
          return { success: false, output: 'old_text was not found in the file' }
        }
        if (!args.replace_all && occurrences > 1) {
          return { success: false, output: `old_text matched ${occurrences} times. Provide a more specific old_text or set replace_all true.` }
        }

        const nextContent = args.replace_all
          ? read.content.split(oldText).join(newText)
          : read.content.replace(oldText, newText)
        const res = await workspaceService.writeFile(path, nextContent)
        if (!res.success) return { success: false, output: res.error || 'Failed to write replacement' }
        await workspaceService.openFileInEditor(path)
        return { success: true, output: `Replaced ${args.replace_all ? occurrences : 1} occurrence(s) in ${path}` }
      }
      case 'smart_replace_in_file': {
        const path = String(args.path)
        const oldText = String(args.old_text ?? '')
        const newText = String(args.new_text ?? '')
        if (!oldText.trim()) return { success: false, output: 'old_text is required' }

        const read = await workspaceService.readFile(path)
        if (!read.success || read.content === undefined) {
          return { success: false, output: read.error || 'Failed to read file' }
        }

        const match = findFlexibleMatch(read.content, oldText)
        if (!match) {
          return { success: false, output: 'No flexible match found. Read the file again and choose a smaller unique anchor.' }
        }

        const nextContent = read.content.slice(0, match.start) + newText + read.content.slice(match.end)
        const res = await workspaceService.writeFile(path, nextContent)
        if (!res.success) return { success: false, output: res.error || 'Failed to write replacement' }
        await workspaceService.openFileInEditor(path)
        return { success: true, output: `Smart replaced one occurrence in ${path}` }
      }
      case 'insert_in_file': {
        const path = String(args.path)
        const anchor = String(args.anchor ?? '')
        const content = String(args.content ?? '')
        const position = String(args.position ?? 'after').toLowerCase() === 'before' ? 'before' : 'after'
        if (!anchor) return { success: false, output: 'anchor is required' }

        const read = await workspaceService.readFile(path)
        if (!read.success || read.content === undefined) {
          return { success: false, output: read.error || 'Failed to read file' }
        }

        const index = read.content.indexOf(anchor)
        if (index === -1) return { success: false, output: 'anchor was not found in the file' }
        if (read.content.indexOf(anchor, index + anchor.length) !== -1) {
          return { success: false, output: 'anchor matched multiple times. Provide a more specific anchor.' }
        }

        const insertAt = position === 'before' ? index : index + anchor.length
        const nextContent = read.content.slice(0, insertAt) + content + read.content.slice(insertAt)
        const res = await workspaceService.writeFile(path, nextContent)
        if (!res.success) return { success: false, output: res.error || 'Failed to insert content' }
        await workspaceService.openFileInEditor(path)
        return { success: true, output: `Inserted content ${position} anchor in ${path}` }
      }
      case 'append_file': {
        const res = await workspaceService.appendFile(String(args.path), String(args.content ?? ''))
        if (!res.success) return { success: false, output: res.error || 'Failed to append' }
        return { success: true, output: `Appended to ${args.path}` }
      }
      case 'create_file': {
        const res = await workspaceService.createFile(String(args.path), String(args.content ?? ''))
        if (!res.success) return { success: false, output: res.error || 'Failed to create file' }
        await workspaceService.openFileInEditor(String(args.path))
        return { success: true, output: `Created ${args.path}` }
      }
      case 'delete_file': {
        const res = await workspaceService.deletePath(String(args.path))
        if (!res.success) return { success: false, output: res.error || 'Failed to delete' }
        return { success: true, output: `Deleted ${args.path}` }
      }
      case 'create_folder': {
        const res = await workspaceService.createFolder(String(args.path))
        if (!res.success) return { success: false, output: res.error || 'Failed to create folder' }
        return { success: true, output: `Created folder ${args.path}` }
      }
      case 'copy_path': {
        const res = await workspaceService.copy(String(args.source), String(args.destination))
        if (!res.success) return { success: false, output: res.error || 'Failed to copy path' }
        return { success: true, output: `Copied ${args.source} to ${args.destination}` }
      }
      case 'move_path': {
        const res = await workspaceService.move(String(args.source), String(args.destination))
        if (!res.success) return { success: false, output: res.error || 'Failed to move path' }
        return { success: true, output: `Moved ${args.source} to ${args.destination}` }
      }
      case 'delete_folder': {
        const res = await workspaceService.deletePath(String(args.path))
        if (!res.success) return { success: false, output: res.error || 'Failed to delete folder' }
        return { success: true, output: `Deleted folder ${args.path}` }
      }
      case 'rename': {
        const res = await workspaceService.rename(String(args.path), String(args.new_name))
        if (!res.success) return { success: false, output: res.error || 'Failed to rename' }
        return { success: true, output: `Renamed to ${args.new_name}` }
      }
      case 'list_directory': {
        const items = await workspaceService.listDirectory(args.path ? String(args.path) : undefined)
        const listing = items.map(i => `${i.isDirectory ? '[dir]' : '[file]'} ${i.name}`).join('\n')
        return { success: true, output: listing || '(empty directory)' }
      }
      case 'search_files': {
        const res = await workspaceService.searchFiles(String(args.pattern))
        if (!res.success) return { success: false, output: res.error || 'Search failed' }
        const lines = res.results.map(r => r.path).slice(0, 100)
        return { success: true, output: lines.join('\n') || 'No matches' }
      }
      case 'search_text': {
        const res = await workspaceService.searchText(String(args.query), Boolean(args.regex))
        if (!res.success) return { success: false, output: res.error || 'Search failed' }
        const lines = res.results.slice(0, 50).map(r => `${r.path}:${r.line}: ${r.text}`)
        return { success: true, output: lines.join('\n') || 'No matches' }
      }
      case 'run_terminal': {
        const root = workspaceService.getWorkspacePath()
        if (!root) return { success: false, output: 'No workspace open' }
        const res = await window.electronAPI.terminalExecute({ command: String(args.command), cwd: root })
        const output = [res.stdout, res.stderr].filter(Boolean).join('\n')
        return {
          success: res.success && (res.exitCode === 0 || res.exitCode === null),
          output: output || `Exit code: ${res.exitCode}`,
        }
      }
      default:
        return { success: false, output: `Unhandled tool: ${name}` }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return { success: false, output: message }
  }
}

export function parseToolCalls(text: string): Array<{ name: string; arguments: Record<string, unknown> }> {
  const calls: Array<{ name: string; arguments: Record<string, unknown> }> = []
  const regex = /<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/g
  let match

  while ((match = regex.exec(text)) !== null) {
    calls.push(...parseToolCallJsonList(match[1]))
  }

  if (calls.length === 0) {
    calls.push(...parseToolCallJsonList(text))
  }

  if (calls.length === 0) {
    const fencedJson = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
    if (fencedJson) {
      calls.push(...parseToolCallJsonList(fencedJson[1]))
    }
  }

  return calls
}

export function stripToolCalls(text: string): string {
  const withoutWrapped = text.replace(/<tool_call>[\s\S]*?<\/tool_call>/g, '').trim()
  if (parseToolCallJson(withoutWrapped)) return ''

  const fencedJson = withoutWrapped.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  if (fencedJson && parseToolCallJson(fencedJson[1])) return ''

  return withoutWrapped
}

export { TOOL_DEFINITIONS }

function parseToolCallJson(text: string): { name: string; arguments: Record<string, unknown> } | null {
  return parseToolCallJsonList(text)[0] ?? null
}

function parseToolCallJsonList(text: string): Array<{ name: string; arguments: Record<string, unknown> }> {
  const cleaned = text.trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    const parsed = JSON.parse(cleaned)
    const candidates = Array.isArray(parsed) ? parsed : [parsed]
    return candidates.flatMap((candidate) => {
      if (typeof candidate?.name === 'string' && candidate.arguments && typeof candidate.arguments === 'object') {
        return [{ name: candidate.name, arguments: candidate.arguments }]
      }
      return []
    })
  } catch {
    // Not a plain JSON tool call.
  }

  return []
}

function findFlexibleMatch(content: string, oldText: string): { start: number; end: number } | null {
  const directIndex = content.indexOf(oldText)
  if (directIndex !== -1) return { start: directIndex, end: directIndex + oldText.length }

  const normalizedOld = normalizeForMatch(oldText)
  if (!normalizedOld.trim()) return null

  const contentLines = content.split(/\r?\n/)
  const oldLines = oldText.split(/\r?\n/)
  const targetLineCount = oldLines.length

  for (let startLine = 0; startLine <= contentLines.length - targetLineCount; startLine++) {
    const candidate = contentLines.slice(startLine, startLine + targetLineCount).join('\n')
    if (normalizeForMatch(candidate) === normalizedOld) {
      const start = offsetForLine(content, startLine)
      const end = offsetForLine(content, startLine + targetLineCount)
      return { start, end: trimTrailingLineBreak(content, end) }
    }
  }

  return null
}

function normalizeForMatch(value: string): string {
  return value.replace(/\r\n/g, '\n').split('\n').map(line => line.trimEnd()).join('\n').trim()
}

function offsetForLine(content: string, lineIndex: number): number {
  if (lineIndex <= 0) return 0
  let offset = 0
  for (let i = 0; i < lineIndex; i++) {
    const next = content.indexOf('\n', offset)
    if (next === -1) return content.length
    offset = next + 1
  }
  return offset
}

function trimTrailingLineBreak(content: string, offset: number): number {
  if (content[offset - 1] === '\n') return offset - (content[offset - 2] === '\r' ? 2 : 1)
  return offset
}
