# Connect Naver Mail to an AI app on Windows

**English** · [한국어](WINDOWS.ko.md) · [Home](../README.en.md) · [AI connection options](CONNECT.md) · [Install and practice](START.md)

**Install Node.js once, then double-click the launcher.** Run directly on Windows. Start with sample mail to connect your AI without a Naver account.

Your mail server runs on your own computer. **This project does not provide a hosted MCP server or a shared endpoint.** If you use AI in a browser, check [web connections](CONNECT.md#gemini-web) first.

## 1. Install Node.js

1. Open the [official Node.js download page](https://nodejs.org/en/download). Select **Node.js 26 LTS**. The installer includes npm.
2. Scroll down to **Or get a prebuilt Node.js**. Select **Windows** and **x64**, then click **Windows Installer (.msi)**.
3. Double-click the downloaded `.msi` file. Keep the default settings and follow the prompts through **Next**, **Install** and **Finish**.

## 2. Get the mail program

1. Click [Download the Windows starter ZIP](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip). If you already have it, continue below.
2. In File Explorer, open **Downloads**, right-click the ZIP and choose **Extract All**. Keep all extracted files together.

## 3. Open the launcher

1. In the extracted **NaverMail-Start** folder, **double-click `start.cmd`**. On first use, stay online and keep the window open until installation finishes.
2. The window that opens is the **mail program window**. If asked for a language, type the number beside **English** and press Enter. Use the same method to select each menu item.
3. In **Naver Mail MCP • Main menu (Home)**, choose **Test the local MCP server**. Once you see **seven tools and the practice inbox**, installation is complete. Now connect your AI app.

Double-click the same `start.cmd` the next time you use the program. If you only have a `.tgz` file, see [Open with npm.cmd on Windows](NPM.md).

## 4. Connect the practice mailbox

Keep the mail app open for approvals. This project’s ChatGPT Desktop local plugin is unsupported on Windows. Use the steps for your app below.

### Antigravity app or Claude Desktop on Windows

1. On the **mail program’s Home screen**, choose **Connect an AI agent**, then **Try sample mail**. If you already opened the practice mailbox, choose **Connect an AI agent** inside it.
2. Check for **Practice • Nothing will be sent** and choose **Show local MCP settings for Antigravity app, Claude Desktop and others**.
3. Copy the settings (JSON) from the first `{` through the last `}`. The `command` field points to `node.exe` on Windows. Keep the paths and backslashes in `args` as printed. Never paste these settings into chat or a server URL field.
4. In the **Antigravity app**, select **Plugins → Installed → MCP Servers → Copy Config File Path** and open that file in Notepad. [Antigravity instructions](CONNECT.md#antigravity-app) · In **Claude Desktop**, choose **Settings → Developer → Edit Config**. [Claude instructions](CONNECT.md#claude-desktop)
5. Back up the original file. If it is empty, paste the whole configuration. If it already has `mcpServers`, add or replace only the `naver-mail` entry inside it. Save, fully quit the AI app and reopen it.

## 5. Verify the connection and switch to your own mail

1. In a new AI chat, ask “Use the Naver Mail tools to list folders and tell me only the mode and folder count.” When you see **`demo`**, try [organizing practice mail](START.md). By default, moves and sends require manual approval. In the mail program’s practice mailbox, choose **Review requests and undo**. Select the request, then **Review details** and type the four digits shown to confirm.
2. Follow [Naver setup](NAVER.en.md) to create an app password. On the mail program’s Home screen, choose **Connect Naver Mail**. When you see **Press 1 when ready**, type `1` and press Enter, then enter your ID and app password when prompted. The program encrypts your app password and pending requests in `%USERPROFILE%\.nmail-ip` and stores the key in `%USERPROFILE%\.nmail-keys`. Keep passwords out of AI settings and chat.
3. On Home, choose **Open my Naver Mail**, check your address, then choose **Connect an AI agent** in the mailbox. Choose **Show local MCP settings for Antigravity app, Claude Desktop and others**, replace the `naver-mail` entry with the new one containing `--naver`, then restart the app.
4. Ask for the folder count again and check for **`naver`**. Reading needs no separate approval and may share mail content with the AI service. If the application or Node.js path changes later, create fresh settings under **Connect an AI agent** inside the mailbox.

**Optional** · On Home, choose [Set AI auto-approval rules](ADVANCED.md#review). Choose **Practice** or **Live Naver account** and save a rule to allow matching AI requests with `autoApprove: true` to run automatically. Practice and live rules are separate. An `auto_executed` action has already run. Review `pending_owner_approval` manually. Vercel always requires code import and manual approval.

**Troubleshooting and optional installation methods**

- **Node.js version error** — Repeat step 1, then reopen the mail program. Supported versions are 26.15.1 or later in 26.x and 24.24.0 or later in 24.x. To check your installation, open **Command Prompt** from Start and run `node --version` and `npm.cmd --version`.
- **Installer mismatch** — Open **Settings → System → About → System type** to check whether your PC is x64-based.
- **Folder permission error** — Use your own Windows account on a local NTFS drive. The permission check uses the built-in Windows PowerShell 5.1. Keep security protections enabled.
- **Already using WSL?** Windows does not automatically import your Ubuntu credentials, pending requests or keys. Handle previous requests in Ubuntu. If the mail program stays in WSL and only the AI app runs on Windows, choose **Connect an AI agent** in the mailbox, then **Connect a Windows app to WSL**.

[Verification scope](../VERIFICATION.md)
