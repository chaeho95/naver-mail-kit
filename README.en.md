**English** | [한국어](./README.md) | [Guide](https://chaeho95.github.io/naver-mail-mcp/#en/overview) | [Install](https://chaeho95.github.io/naver-mail-mcp/#en/install) | [Help](https://chaeho95.github.io/naver-mail-mcp/#en/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Node.js 24 and 26 LTS](https://img.shields.io/badge/Node.js-24%20%7C%2026%20LTS-397643)](https://nodejs.org/en/download)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

**Connect Naver Mail to the AI you already use.** Read and group your messages, move selected mail, change read status or send a new message from chat.

> “Group my last 30 emails by subject into work, deliveries and promotions. Show uncertain ones separately. Don’t move anything yet.”

## [Choose your AI](https://chaeho95.github.io/naver-mail-mcp/#en/connect)

| AI      | Desktop                                                                                          | Web                                                                       | [Terminal](https://chaeho95.github.io/naver-mail-mcp/#en/cli)                          |
| ------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ChatGPT | [Desktop plugin](https://chaeho95.github.io/naver-mail-mcp/#en/chatgpt-desktop) (except Windows) | [Web plugin](https://chaeho95.github.io/naver-mail-mcp/#en/chatgpt-web)   | [Codex CLI](https://chaeho95.github.io/naver-mail-mcp/#en/codex-cli)                   |
| Claude  | [Desktop](https://chaeho95.github.io/naver-mail-mcp/#en/claude-desktop)                          | [Web connector](https://chaeho95.github.io/naver-mail-mcp/#en/claude-web) | [Claude Code](https://chaeho95.github.io/naver-mail-mcp/#en/claude-code)               |
| Gemini  | [Antigravity app](https://chaeho95.github.io/naver-mail-mcp/#en/antigravity-app)                 | [Gemini web](https://chaeho95.github.io/naver-mail-mcp/#en/gemini-web)    | [Antigravity CLI (agy)](https://chaeho95.github.io/naver-mail-mcp/#en/antigravity-cli) |

This project **does not provide a hosted MCP server** or a shared URL. Local apps need no domain. [Web connections](https://chaeho95.github.io/naver-mail-mcp/#en/web) require your own [Vercel URL](https://chaeho95.github.io/naver-mail-mcp/#en/vercel) or [public IP with HTTPS](https://chaeho95.github.io/naver-mail-mcp/#en/ip). GitHub Pages hosts the guide.

## Install on your computer

- **[Mac with Homebrew](https://chaeho95.github.io/naver-mail-mcp/#en/mac)** — paste this line into Terminal and press Return. Next time, just run `nmail-mcp start --lang en`.

  ```sh
  brew tap chaeho95/naver-mail-mcp https://github.com/chaeho95/naver-mail-mcp.git && brew install chaeho95/naver-mail-mcp/naver-mail-mcp && nmail-mcp start --lang en
  ```

- **[Windows](https://chaeho95.github.io/naver-mail-mcp/#en/windows)** — install [Node.js LTS](https://nodejs.org/en/download), then run the [npm install command](https://chaeho95.github.io/naver-mail-mcp/#en/windows) in **Command Prompt**.
- **[Linux](https://chaeho95.github.io/naver-mail-mcp/#en/linux)** — install [Node.js LTS](https://nodejs.org/en/download), then run the [npm install command](https://chaeho95.github.io/naver-mail-mcp/#en/linux) in **Terminal**.

[Installation](docs/START.md) · [npm setup and troubleshooting](https://chaeho95.github.io/naver-mail-mcp/#en/npm) — npm installs this version from GitHub Releases. It is not published to the npm registry yet.

## Check the connection in your AI chat

For Codex CLI, Claude Code or agy, use the [terminal instructions](docs/CLI.md). For desktop apps, follow these steps.

1. In the **Naver Mail MCP window**, type the number next to **Connect an AI agent** and press Enter.
2. Choose **Try sample mail**. Select your app in the table above and complete its setup.
3. In **AI chat**, ask “Call `list_folders` for Naver Mail and show the mode and folder names.” [Look for `demo` and `INBOX` in the tool result.](https://chaeho95.github.io/naver-mail-mcp/#en/verify)

[Group messages](https://chaeho95.github.io/naver-mail-mcp/#en/practice) and [practice moving and sending](https://chaeho95.github.io/naver-mail-mcp/#en/approve) before you [link Naver](https://chaeho95.github.io/naver-mail-mcp/#en/naver).

**Review changes yourself by default.** Open the mailbox you are using and choose **Review requests and undo** within 15 minutes. [Set AI auto-approval rules](https://chaeho95.github.io/naver-mail-mcp/#en/review) for specific folder pairs, read status folders and recipients. Vercel requires manual review.

[Encryption and restart](https://chaeho95.github.io/naver-mail-mcp/#en/local-storage) · [Permissions and hosting](docs/ADVANCED.md) · [Verification](VERIFICATION.md) · [MIT license](LICENSE)
