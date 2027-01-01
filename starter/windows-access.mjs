import { spawnSync } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Pass only a path through the environment. The PowerShell program is fixed and
// runs without profiles, interpolation of user input or access to mail settings.
const inspect = String.raw`
$ErrorActionPreference = 'Stop'
try {
  $path = $env:NMAIL_PATH
  $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($path))
  if ($drive.DriveFormat -ne 'NTFS' -or $drive.DriveType -ne 'Fixed') { exit 2 }
  # Check before creating anything through a junction or directory link.
  $parent = [IO.Directory]::GetParent($path)
  while ($null -ne $parent) {
    if ($parent.Attributes -band [IO.FileAttributes]::ReparsePoint) { exit 3 }
    $parent = $parent.Parent
  }
  $me = [Security.Principal.WindowsIdentity]::GetCurrent().User
  $sidType = [Security.Principal.SecurityIdentifier]
  $trusted = @($me.Value, 'S-1-5-18', 'S-1-5-32-544')
  $full = [Security.AccessControl.FileSystemRights]::FullControl
  $inherit = [Security.AccessControl.InheritanceFlags]'ObjectInherit,ContainerInherit'
  if ($env:NMAIL_CREATE -eq '1' -and ![IO.Directory]::Exists($path)) {
    $security = [Security.AccessControl.DirectorySecurity]::new()
    $security.SetOwner($me)
    $security.SetAccessRuleProtection($true,$false)
    $security.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($me,$full,$inherit,'None','Allow'))
    [void][IO.Directory]::CreateDirectory($path,$security)
  }
  $attrs = [IO.File]::GetAttributes($path)
  if ($attrs -band [IO.FileAttributes]::ReparsePoint) { exit 3 }
  $dir = [bool]($attrs -band [IO.FileAttributes]::Directory)
  if ($dir) { $acl = [IO.Directory]::GetAccessControl($path) }
  else { $acl = [IO.File]::GetAccessControl($path) }
  if ($trusted -notcontains $acl.GetOwner($sidType).Value) { exit 4 }
  $granted = $false
  foreach ($rule in $acl.GetAccessRules($true,$true,$sidType)) {
    if ($rule.AccessControlType -ne 'Allow') { continue }
    $id = $rule.IdentityReference.Value
    if ($trusted -notcontains $id) { exit 5 }
    if ($id -eq $me.Value -and $rule.FileSystemRights -eq $full -and $rule.PropagationFlags -eq 'None' -and (!$dir -or $rule.InheritanceFlags -eq $inherit)) { $granted = $true }
  }
  if (!$granted) { exit 6 }
  [Console]::Out.Write('OK')
} catch { exit 7 }
`;

const checks = new Map();
const identity = (stat) =>
  [stat.dev, stat.ino, stat.birthtimeNs, stat.ctimeNs, stat.size].join('/');

function inspectPath(path, directory) {
  const info = lstatSync(path, { throwIfNoEntry: false, bigint: true });
  if (info && !info.isDirectory() && (directory || !info.isFile() || info.nlink !== 1n))
    throw Error('Unsafe Windows path');
  return info;
}

function verify(file, create) {
  const root = process.env.SystemRoot;
  const path = resolve(file);
  if (
    process.platform !== 'win32' ||
    !root ||
    !/^\w:\\/u.test(root) ||
    !/^[a-z]:\\/iu.test(path) ||
    path.slice(2).includes(':')
  )
    throw Error('Local Windows path required');
  const info = inspectPath(path, create);
  if (!create && !info) throw Error('Missing Windows path');
  // Reuse an ACL check across promise continuations in this turn only.
  if (info && checks.get(path) === identity(info)) return;
  const { status, stdout } = spawnSync(
    join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoLogo', '-NonInteractive', '-NoProfile', '-Command', inspect],
    {
      cwd: root,
      windowsHide: true,
      encoding: 'utf8',
      timeout: 12000,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: {
        SystemRoot: root,
        windir: root,
        SystemDrive: root.slice(0, 2),
        NMAIL_PATH: path,
        NMAIL_CREATE: create ? '1' : '0',
      },
    },
  );
  if (status !== 0 || stdout !== 'OK')
    throw Error('Windows private folder or file permission check failed');
  const after = inspectPath(path, create);
  if (!after || (info && identity(info) !== identity(after))) throw Error('Windows path changed');
  if (!checks.size) setImmediate(() => checks.clear()).unref();
  checks.set(path, identity(after));
}

export function ensurePrivateDirectory(path) {
  verify(path, true);
}
export function checkPrivatePath(path) {
  verify(path, false);
}
