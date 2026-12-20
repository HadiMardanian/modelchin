const opencodeFiles: Record<string, string> = {
  'win32-x64': 'opencode-desktop-win-x64.exe',
  'win32-arm64': 'opencode-desktop-win-arm64.exe',
  'linux-x64': 'opencode-desktop-linux-x86_64.AppImage',
  'linux-arm64': 'opencode-desktop-linux-arm64.AppImage',
  'darwin-x64': 'opencode-desktop-mac-x64.dmg',
  'darwin-arm64': 'opencode-desktop-mac-arm64.dmg',
};

export function downloadLinks(platform: string, arch: string) {
  const platformName: Record<string, string> = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' };
  const file = opencodeFiles[`${platform}-${arch}`];
  const system = platformName[platform];
  return {
    opencode: {
      url: file ? `https://opencode.ai/update/api/latest/desktop/opencode/${file}` : 'https://opencode.ai/download',
      label: file ? `دانلود OpenCode برای ${system} (${arch})` : 'صفحه دانلود OpenCode',
    },
    codex: {
      url: 'https://developers.openai.com/codex/cli/',
      label: system ? `راهنمای نصب Codex برای ${system}` : 'راهنمای نصب Codex',
    },
  };
}
