import { ipcMain } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { normalizePath } from './fileSystem'

const activeProcesses = new Map<number, ChildProcess>()
let processIdCounter = 0

function assertWorkspaceAuthorized(cwd: string) {
  if (!cwd) throw new Error('Workspace path required for terminal commands')
  return normalizePath(cwd)
}

export function registerTerminalHandlers() {
  ipcMain.handle('terminal:execute', async (event, payload: { command: string; cwd: string; shell?: string }) => {
    const { command, cwd } = payload
    const resolvedCwd = assertWorkspaceAuthorized(cwd)
    const id = ++processIdCounter
    const sender = event.sender

    return new Promise((resolve) => {
      const isWin = process.platform === 'win32'
      const shell = payload.shell || (isWin ? 'powershell.exe' : '/bin/bash')
      const shellArgs = isWin ? ['-NoProfile', '-Command', command] : ['-c', command]

      let stdout = ''
      let stderr = ''

      const child = spawn(shell, shellArgs, {
        cwd: resolvedCwd,
        env: { ...process.env },
        windowsHide: true,
      })

      activeProcesses.set(id, child)

      child.stdout?.on('data', (data: Buffer) => {
        const text = data.toString()
        stdout += text
        sender.send('terminal:output', { processId: id, type: 'stdout', text })
      })

      child.stderr?.on('data', (data: Buffer) => {
        const text = data.toString()
        stderr += text
        sender.send('terminal:output', { processId: id, type: 'stderr', text })
      })

      child.on('close', (code) => {
        activeProcesses.delete(id)
        sender.send('terminal:output', { processId: id, type: 'exit', code })
        resolve({ success: true, processId: id, stdout, stderr, exitCode: code })
      })

      child.on('error', (err) => {
        activeProcesses.delete(id)
        resolve({ success: false, error: err.message, stdout, stderr })
      })
    })
  })

  ipcMain.handle('terminal:kill', async (_, processId: number) => {
    const child = activeProcesses.get(processId)
    if (child) {
      child.kill()
      activeProcesses.delete(processId)
    }
    return { success: true }
  })
}
