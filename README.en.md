**English** | [한국어](./README.md) | [Web guide](https://chaeho95.github.io/naver-mail-mcp/#en/overview) | [Help](https://chaeho95.github.io/naver-mail-mcp/#en/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

**Organize your Naver Mail with ChatGPT, Claude or Gemini on the web.**

> Group the last ten inbox subjects into work, deliveries and promotions. Flag anything uncertain. Do not move anything yet.

This project **does not provide a hosted MCP server**. Deploy in your own Vercel account to get a personal HTTPS URL. GitHub Pages hosts the guide only.

## 1. Check your AI first

| Your AI                                                              | Look for                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-mcp/#en/chatgpt-web) | Plugins → Add custom MCP server                            |
| [Claude](https://chaeho95.github.io/naver-mail-mcp/#en/claude-web)   | Connectors → Add custom connector                          |
| [Gemini](https://chaeho95.github.io/naver-mail-mcp/#en/gemini-web)   | Connected Apps → Custom apps. Regional restrictions apply. |

## 2. Set up your server

1. [Deploy on Vercel](https://chaeho95.github.io/naver-mail-mcp/#en/vercel) and connect the Free plan of Upstash for Redis.
2. [Connect Naver Mail](https://chaeho95.github.io/naver-mail-mcp/#en/naver), verify your email and create a passkey.
3. In **My AI connections**, select **Copy MCP URL**. Choose your AI in the table above, paste the URL and [review permissions](https://chaeho95.github.io/naver-mail-mcp/#en/oauth).

## 3. Verify and organize

Start with a [folder check](https://chaeho95.github.io/naver-mail-mcp/#en/practice). Your AI can receive real mailbox data. To move mail, change read status or send a message, enable requests and **[approve on your own site within 15 minutes](https://chaeho95.github.io/naver-mail-mcp/#en/approval)**.

Your verified Naver address receives installation confirmation and alerts for repeated authentication failures or OAuth credential reuse.

[Cost and security](https://chaeho95.github.io/naver-mail-mcp/#en/security) | [Disconnect or recover](https://chaeho95.github.io/naver-mail-mcp/#en/help) | [Verification](VERIFICATION.md)

Personal, non-commercial use can start within free quotas. AI plans are separate. These steps refer to the latest web version on GitHub. Earlier releases lack built-in sign-in.
