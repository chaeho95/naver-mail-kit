# Connect Naver Mail to an AI app on Windows

**English** · [한국어](WINDOWS.ko.md) · [Home](../README.en.md) · [AI connection options](CONNECT.md) · [Install and practice](START.md)

**Run directly on Windows with Node.js and npm.** You can skip WSL and Ubuntu. With the starter ZIP, the easiest way to open the app is to **double-click `start.cmd`**. If you have only a `.tgz`, use the npm command in step 3. After setup, make mail requests in your AI chat.

**This project does not provide a hosted MCP server or a shared endpoint.** Local practice requires no Naver account, domain, public IP or Cloudflare account. If **Gemini Web** asks for a server address, see [web connections](CONNECT.md#gemini-web). This project's **ChatGPT Desktop local plugin is unsupported on Windows**. [Verification scope](../VERIFICATION.md)

## 1. Check your PC and user account

- Open **Settings → System → About → System type**. The installer below is for an x64-based PC running Windows.
- Sign in with your own Windows account. Use a **local NTFS drive** for your user profile and the app. In File Explorer, open **This PC**, right-click the drive and check **Properties → File system**. Avoid shared drives and synced folders.
- Permission checks require the built-in [Windows PowerShell 5.1](https://learn.microsoft.com/en-us/powershell/scripting/what-is-windows-powershell?view=powershell-5.1). For the commands in this guide, search for `cmd` in Start and open **Command Prompt**. Run the mail app as a regular user.

**Already using WSL?** Windows starts with a fresh setup. Your account settings, pending approvals and keys stay in Ubuntu. Handle old requests there and link your Naver account again in step 5. To keep using your existing installation, run `bash start.sh` in the starter folder in Ubuntu. Use **mailbox 5 → 5** for the `wsl.exe` configuration only when the mail app runs in WSL and the AI app runs on Windows.

## 2. Install Node.js 24 and npm on Windows

1. Open the [official Node.js 24 downloads](https://nodejs.org/dist/latest-v24.x/) and press Ctrl+F to find `-x64.msi`. Choose **24.24.0 or later in the 24.x series**. For example, the [Node.js 24.24.0 release page](https://nodejs.org/en/blog/release/v24.24.0) lists `node-v24.24.0-x64.msi` under **Windows 64-bit Installer**. This preview requires a version below 25.
2. Open the installer and include **npm package manager** and **Add to PATH**. When it finishes, close any existing Command Prompt window and open a new one.
3. Run each line below and press Enter. If Node.js is already installed, start with this check.

```cmd
node -p "process.platform + ' ' + process.arch + ' ' + process.version"
npm.cmd --version
```

Look for `win32 x64 v24.24.0` or a later 24.x on the first line and an npm version number on the second. If the version differs, use `where node` and `where npm.cmd` to see which installation is active.

## 3. Open the mail program

**With the starter ZIP**

1. If you need the file, [get the starter ZIP from GitHub Actions](START.md). Right-click the ZIP in File Explorer and choose **Extract All**.
2. Inside `NaverMail-Start`, **double-click `start.cmd`**. Keep all the files together and leave `installer.tgz` intact. Stay online while the app installs on first use.
3. If asked for a language, type **2** and press Enter. Use the same `start.cmd` next time.

**With npm** · Skip this if the app is already open. In File Explorer, open the folder containing `installer.tgz`. Type `cmd` in the address bar, press Enter and run this line in Command Prompt.

```cmd
npm.cmd exec --yes --package=./installer.tgz -- nmail-mcp start --lang en
```

To run the app from any folder, follow the [npm guide](NPM.md). Run the first line once. After that, use just the second line.

```cmd
npm.cmd install --global --ignore-scripts ./installer.tgz
nmail-mcp.cmd start --lang en
```

Choose **Home 7. Test the local MCP server**. Look for seven tools and the practice inbox. Check your AI connection separately in the next step.

## 4. Connect the practice mailbox

Keep the mail app open for approvals. Pick one of these options for your AI app.

### Antigravity app or Claude Desktop on Windows

1. Choose **Home 6 → 1 → 2**. If you are already in the practice mailbox, choose **mailbox 5 → 2**.
2. Copy the settings (JSON) from the first `{` through the last `}`. The `command` field points to `node.exe` on Windows. Keep the paths and backslashes in `args` as printed. Never paste these settings into chat or a server URL field.
3. In the **Antigravity app**, select **Plugins → Installed → MCP Servers → Copy Config File Path** and open that file in Notepad. [Antigravity instructions](CONNECT.md#antigravity-app) · In **Claude Desktop**, choose **Settings → Developer → Edit Config**. [Claude instructions](CONNECT.md#claude-desktop)
4. Back up the original file. If it is empty, paste the whole configuration. If it already has `mcpServers`, add or replace only the `naver-mail` entry inside it. Save, fully quit the AI app and reopen it.

### Antigravity CLI on Windows

Install [Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli) separately. Choose **Home 6 → 1 → 1** to create the practice folder. In a **new Command Prompt window**, run this line.

```cmd
cd /d "%USERPROFILE%\NaverMailPractice" && agy
```

Confirm this is the folder you created before trusting it. Enter `/mcp` in Antigravity to check for `naver-mail` and seven tools.

## 5. Verify the connection and switch to your own mail

1. In a new AI chat, ask “Use the Naver Mail tools to list folders and tell me only the mode and folder count.” When you see **`demo`**, try [organizing practice mail](START.md). By default, moves and sends require your review in **mailbox 3** and the four digits shown there.
2. Follow [Naver setup](NAVER.en.md) to create an app password and link your account under **Home 2 → 1**. The program encrypts your app password and pending requests in `%USERPROFILE%\.nmail-ip` and stores the key in `%USERPROFILE%\.nmail-keys`. Keep passwords out of AI settings and chat.
3. Confirm your address under **Home 3**. For a **desktop app**, choose **mailbox 5 → 2**, replace the `naver-mail` entry with the new one containing `--naver`, then restart the app. For the **CLI**, choose **mailbox 5 → 1** and run `cd /d "%USERPROFILE%\NaverMailPersonal" && agy` in a new Command Prompt window.
4. Ask for the folder count again and check for **`naver`**. Reading needs no separate approval and may share mail content with the AI service. If the application or Node.js path changes later, create fresh settings under **mailbox 5**.

**Optional** · [Save a rule under Home 8](ADVANCED.md#review) to allow matching AI requests with `autoApprove: true` to run automatically. Practice and live rules are separate. An `auto_executed` action has already run. Review `pending_owner_approval` manually. Vercel always requires code import and manual approval.
