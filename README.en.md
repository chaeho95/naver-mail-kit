**English** | [한국어](./README.md) | [Web guide](https://chaeho95.github.io/naver-mail-mcp/#en/overview) | [Help](https://chaeho95.github.io/naver-mail-mcp/#en/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.3.0-preview.6](https://img.shields.io/badge/version-0.3.0--preview.6-116b59)](https://github.com/chaeho95/naver-mail-mcp/releases/tag/v0.3.0-preview.6)
[![Verify](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-mcp/#en/overview)

**Organize Naver Mail with ChatGPT, Claude or Gemini on the web.**

> Sort the last ten subjects in my inbox into work, deliveries and promotions. Set aside anything you’re unsure about. Don’t move anything yet.

Deploy in your own Vercel account to get the HTTPS address you’ll give your AI. This project does not provide a hosted MCP server. GitHub Pages hosts the guide only.

## 1. Choose your AI

Click the name of your AI for instructions. Before setting up your server, check that your account has the menu below.

| Guide                                                                | Where to look                                                          |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-mcp/#en/chatgpt-web) | In Plugins, click `+` and look for “Add custom MCP server”.            |
| [Claude](https://chaeho95.github.io/naver-mail-mcp/#en/claude-web)   | In Connectors, click “+ Add” and look for “Add custom connector”.      |
| [Gemini](https://chaeho95.github.io/naver-mail-mcp/#en/gemini-web)   | Look for “Custom apps” in Connected Apps. Regional restrictions apply. |

## 2. Connect Naver Mail

1. [Deploy your server on Vercel](https://chaeho95.github.io/naver-mail-mcp/#en/vercel). Select the Free plan of Upstash for Redis to store your settings.
2. [Create a Naver app password and connect your mailbox](https://chaeho95.github.io/naver-mail-mcp/#en/naver). Once you verify your email and register a passkey, your server sends an installation confirmation.
3. On “My AI connections”, click “Copy MCP URL”. Paste the address into your AI and [choose permissions](https://chaeho95.github.io/naver-mail-mcp/#en/oauth).

## 3. Start with your folder list

Ask your AI to [check your folders](https://chaeho95.github.io/naver-mail-mcp/#en/practice). Look for `naver` and `INBOX` in the result.

Your AI receives the subjects or text it reads. Moving mail, changing read status and sending require request permission. By default, [review and approve each request within 15 minutes](https://chaeho95.github.io/naver-mail-mcp/#en/approval). Your server alerts your Naver address about repeated sign-in failures and reused OAuth credentials.

## 4. Work through older mail

> Group the latest 100 messages without opening bodies. Show me the groups first. Leave unclear messages for me.

[Continue through your inbox](https://chaeho95.github.io/naver-mail-mcp/#en/practice) up to 100 messages at a time. To resume within seven days, ask the same AI connection to reopen your last page. Optional automatic approval is off by default. Set exact folders or recipients, a duration and an action limit for each connection. Leave recipients blank to keep sending under manual review.

## What does it cost?

For personal, non-commercial use, Vercel Hobby includes one million function invocations and Upstash Redis Free includes 500,000 commands per month. Moving 10,100 simulated messages to one folder with manual approval took about 1.1% of that Redis allowance. The number of groups, other usage, provider limits and AI fees vary.

[Free limits and alerts](https://chaeho95.github.io/naver-mail-mcp/#en/security) | [Disconnect or recover](https://chaeho95.github.io/naver-mail-mcp/#en/help) | [Verification](VERIFICATION.md)

These steps cover the latest web version on GitHub. Earlier releases lack built-in sign-in.
