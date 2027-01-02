import pkg from '../../../package.json' with { type: 'json' };

// Keep the MCP identifier stable across repository or package renames.
export const serverInfo = {
  name: 'naver-mail-mcp',
  title: 'Naver Mail Kit',
  version: pkg.version,
} as const;
// AI apps may show this logo. MCP tells them to check that icons come from the server's own address.
export const serverIcons = (origin: string) => [
  { src: origin + '/icon.png', mimeType: 'image/png', sizes: ['256x256'] },
  { src: origin + '/icon.svg', mimeType: 'image/svg+xml', sizes: ['any'] },
];
export const readTools = { folders: 'list_folders', recent: 'recent_messages' } as const;
export const writeTools = [
  'get_message',
  'prepare_move',
  'prepare_read',
  'prepare_send',
  'select_messages',
];

export function clientEntry(launcher: string, real: boolean, write: boolean) {
  return {
    command: process.execPath,
    args: [launcher, 'stdio', ...(real ? ['--naver'] : []), ...(write ? ['--write'] : [])],
    enabledTools: [...Object.values(readTools), ...(write ? writeTools : [])].sort(),
  };
}
