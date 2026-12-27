/** 找出插件早期版本留下的 .md.bak 备份（纯函数，便于单测） */

export function listBackupFiles(files: Array<{ path: string }>): string[] {
  return files
    .map((file) => file.path)
    .filter((path) => path.endsWith(".md.bak") || path.endsWith(".md.bak.bak"))
    .sort();
}
