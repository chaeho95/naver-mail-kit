**English** | [한국어](./README.md) | [Web guide](https://chaeho95.github.io/naver-mail-mcp/#en/overview) | [Help](https://chaeho95.github.io/naver-mail-mcp/#en/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

**Organize Naver Mail with ChatGPT, Claude or Gemini on the web.**

> Group my recent emails by subject into work, deliveries and promotions. List uncertain ones separately. Don’t move anything yet.

## Which AI do you use?

| Web service                                                          | Connection                                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-mcp/#en/chatgpt-web) | Add your MCP server in Plugins                                   |
| [Claude](https://chaeho95.github.io/naver-mail-mcp/#en/claude-web)   | Choose an API key or OAuth for your custom connector             |
| [Gemini](https://chaeho95.github.io/naver-mail-mcp/#en/gemini-web)   | Add your server address and OAuth settings in a custom connector |

**This project does not provide a hosted MCP server.** [Deploy in your Vercel account](https://chaeho95.github.io/naver-mail-mcp/#en/vercel) to get your own HTTPS address. No domain purchase or Cloudflare account is required. GitHub Pages hosts the guide only.

## First connection

1. Choose your AI above and check whether your account has the required menu.
2. [Deploy your server](https://chaeho95.github.io/naver-mail-mcp/#en/vercel), connect it to your AI and [try sample mail](https://chaeho95.github.io/naver-mail-mcp/#en/practice).
3. Once the tool returns `demo` and `INBOX`, [connect your Naver account](https://chaeho95.github.io/naver-mail-mcp/#en/naver).

**Vercel requires [manual approval on your computer](https://chaeho95.github.io/naver-mail-mcp/#en/approval) for moves, read status changes and sending.** Review each request within 15 minutes. For real mail, you store a Naver app password in your Vercel project. Your AI service may receive the mail information it retrieves.

[Web documentation](docs/README.md) | [Verification](VERIFICATION.md) | [MIT license](LICENSE)
