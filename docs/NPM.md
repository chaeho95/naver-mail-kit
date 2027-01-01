# Install with npm on Windows and Linux

**English** · [한국어](NPM.ko.md) · [Home](../README.en.md) · [Installation guide](START.md) · [Connect your AI](CONNECT.md)

**On Mac, [install with Homebrew](START.md#mac).** Already installed? Start at step 3.

**This project does not provide a hosted MCP server or a shared endpoint.** The program runs on your computer. For a web connection, [set up your own HTTPS server](HOSTING.md).

## 1. Set up Node.js and npm

Select **26 LTS** on the [official Node.js download page](https://nodejs.org/en/download). It includes npm. Skip this step if you already have 26.15.1 or later in 26.x or 24.24.0 or later in 24.x.

- **Windows** — Follow the [Windows instructions](WINDOWS.md), then open the **Start** menu, search for **Command Prompt** and open it.
- **Linux** — Select Linux on the official page, follow its installation instructions and reopen the terminal.

## 2. Run the commands for your system

Run only the two lines for your system, one at a time. The first uses npm to install the project’s GitHub release. The second opens the program. **Next time, run only the second line.**

**Windows Command Prompt**

```cmd
npm.cmd install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

When installation finishes, run this in the same window.

```cmd
nmail-mcp.cmd start --lang en
```

**Linux terminal**

```sh
npm install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

When installation finishes, run this in the same window.

```sh
nmail-mcp start --lang en
```

This version is unpublished on npm. Keep the full URL in the install command.

## 3. Check the practice mailbox in your AI

1. In **Naver Mail MCP**, type the number next to **Test the local MCP server** and press Enter. Look for seven tools and the practice inbox.
2. Choose **Connect an AI agent**, then **Try sample mail**. Follow the [app guide](CONNECT.md) or [terminal guide](CLI.md) to register the connection in your AI.
3. In **AI chat**, ask “Call `list_folders` on Naver Mail and show only the mode and folder names.” Look for `demo` and `INBOX` before [practicing mail organization](CONNECT.md#practice). If you see `naver`, stop and check your connection. That is a live account.

**ChatGPT Desktop plugins** come with Homebrew on Mac and npm on Linux. Choose **How to install the ChatGPT Desktop plugin** and import only `NaverMail-Practice.zip` from the path shown. This plugin is unsupported on Windows.

## 4. Troubleshoot installation and startup

- **Command not found** — Reopen your terminal and check `node --version`. On Windows, run `npm.cmd --version` and `where nmail-mcp.cmd`. On Linux, run `npm --version` and `command -v nmail-mcp`.
- **EACCES during installation on Linux** — Run these two lines to install under your home directory without administrator access.

```sh
npm install --global --prefix "$HOME/.local" --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

When installation finishes, run this in the same window.

```sh
"$HOME/.local/bin/nmail-mcp" start --lang en
```

Use the second line again to reopen the program. If your AI app cannot find `nmail-mcp`, check that its search path includes `$HOME/.local/bin`. If [your app](CONNECT.md) accepts a custom command, use the absolute path shown by the mail program.

## 5. Disconnect and uninstall

Remove the connection in your AI app first. To remove your saved account, choose **Disconnect on this computer** in the mail program, review the items to remove and [revoke the Naver app password](NAVER.en.md). Close the program and run only the command matching your installation.

- **Windows** — `npm.cmd uninstall --global @chaeho95/naver-mail-mcp`
- **Linux** — `npm uninstall --global @chaeho95/naver-mail-mcp`
- **Linux with the step 4 installation** — `npm uninstall --global --prefix "$HOME/.local" @chaeho95/naver-mail-mcp`
- **Mac with Homebrew** — `brew uninstall chaeho95/naver-mail-mcp/naver-mail-mcp`

Uninstalling the program leaves [account data and encryption keys](ADVANCED.md#local-storage) on disk.
