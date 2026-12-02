import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'

interface Report {
  diagnostics: {
    code?: string
    filename: string
    message: string
  }[]
  number_of_files: number
}

const run = promisify(execFile)

export const root: string = join(import.meta.dirname, '..')

export async function lint(cwd: string, args: string[]): Promise<Report> {
  const oxlint = join(root, 'node_modules', '.bin', 'oxlint')
  let output: { stderr: string; stdout: string }
  try {
    output = await run(oxlint, [...args, '--format', 'json'], { cwd })
  } catch (error) {
    output = error as { stderr: string; stdout: string }
  }
  try {
    return JSON.parse(output.stdout) as Report
  } catch (error) {
    throw new Error(`oxlint printed no JSON report:\n${output.stdout}\n${output.stderr}`, {
      cause: error,
    })
  }
}
