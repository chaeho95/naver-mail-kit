**English** | [한국어](./README.md) | [Guide](https://chaeho95.github.io/naver-mail-mcp/#en/overview) | [Install](https://chaeho95.github.io/naver-mail-mcp/#en/install) | [Help](https://chaeho95.github.io/naver-mail-mcp/#en/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/blob/main/package.json)
[![Node.js ≥24.24.0 < 25](https://img.shields.io/badge/Node.js-%3E%3D24.24.0%20%3C25-397643)](https://chaeho95.github.io/naver-mail-mcp/#en/install)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

**Connect Naver Mail to the AI you use.** Group a backlog, read or move selected messages, change read status and send new mail from your AI chat.

> Group the last 30 emails by subject into work, deliveries and promotions. Show uncertain ones separately. Don’t move anything yet.

## 1. [Choose your AI](https://chaeho95.github.io/naver-mail-mcp/#en/connect)

| AI          | On your computer                                                                                                                             | On the web                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ChatGPT     | [Desktop plugin (except Windows)](https://chaeho95.github.io/naver-mail-mcp/#en/chatgpt-desktop)                                             | [Web plugin](https://chaeho95.github.io/naver-mail-mcp/#en/chatgpt-web)      |
| Claude      | [Desktop setup](https://chaeho95.github.io/naver-mail-mcp/#en/claude-desktop)                                                                | [Custom connector](https://chaeho95.github.io/naver-mail-mcp/#en/claude-web) |
| Gemini      | —                                                                                                                                            | [Custom connector](https://chaeho95.github.io/naver-mail-mcp/#en/gemini-web) |
| Antigravity | [App](https://chaeho95.github.io/naver-mail-mcp/#en/antigravity-app) or [CLI](https://chaeho95.github.io/naver-mail-mcp/#en/antigravity-cli) | —                                                                            |

This project **does not provide a hosted MCP server** or a shared URL. Run the server on your computer for local apps. [Web connections](https://chaeho95.github.io/naver-mail-mcp/#en/web) need your own [Vercel URL](https://chaeho95.github.io/naver-mail-mcp/#en/vercel) or [public IP with HTTPS](https://chaeho95.github.io/naver-mail-mcp/#en/ip). GitHub Pages hosts the guide.

## 2. Make your first connection

1. [Get the starter](https://chaeho95.github.io/naver-mail-mcp/#en/install) and follow [Windows](https://chaeho95.github.io/naver-mail-mcp/#en/windows), [Mac](https://chaeho95.github.io/naver-mail-mcp/#en/mac), [Linux](https://chaeho95.github.io/naver-mail-mcp/#en/linux) or [npm](https://chaeho95.github.io/naver-mail-mcp/#en/npm). The package is unpublished on npm. Use the included `installer.tgz`.
2. For local apps, connect under **Home 6 → 1**. [Check the tool result in your AI chat](https://chaeho95.github.io/naver-mail-mcp/#en/verify). Look for `demo` and `INBOX` from `list_folders`.
3. [Group messages](https://chaeho95.github.io/naver-mail-mcp/#en/practice) and [practice moving and sending](https://chaeho95.github.io/naver-mail-mcp/#en/approve). Then [add Naver under Home 2](https://chaeho95.github.io/naver-mail-mcp/#en/naver) and reconnect to the real mailbox under **Home 3 → mailbox 5**.

## 3. Set limits for your AI

By default, **review each change in mailbox 3 within 15 minutes**. In [Home 8](https://chaeho95.github.io/naver-mail-mcp/#en/review), you can allow specific moves between folders, read status changes in a folder or sends to an exact address. A matching request with `autoApprove: true` runs immediately. Vercel always requires your review.

[Installation](docs/START.md) · [Encryption and restart](https://chaeho95.github.io/naver-mail-mcp/#en/local-storage) · [Permissions and hosting](docs/ADVANCED.md) · [Verification](VERIFICATION.md)
