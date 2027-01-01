**English** | [한국어](./README.md) | [Web guide](https://chaeho95.github.io/naver-mail-kit/#en/overview) | [Help](https://chaeho95.github.io/naver-mail-kit/#en/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-kit/#en/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.4.0](https://img.shields.io/badge/version-0.4.0-116b59)](https://github.com/chaeho95/naver-mail-kit/releases/tag/v0.4.0)
[![npm](https://img.shields.io/badge/npm-naver--mail--kit-CB3837)](https://www.npmjs.com/package/naver-mail-kit)
[![Verify](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml)
[![Pages](https://github.com/chaeho95/naver-mail-kit/actions/workflows/pages.yml/badge.svg?branch=main)](https://chaeho95.github.io/naver-mail-kit/#en/overview)

**Organize Naver Mail with ChatGPT, Claude or Gemini on the web.**

> Make one plan to sort all my existing mail. Move clear matches into my existing Work, Delivery and Promotions folders. Leave everything else in place. Wait for my approval.

Deploy in your own Vercel account to get the HTTPS address you’ll give your AI. This project does not provide a hosted MCP server. GitHub Pages hosts the guide only.

## Where will you use it?

| Environment                                  | Start here                                                                                                                   |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| ChatGPT, Claude or Gemini on the web         | Choose your AI below and deploy to your own Vercel account.                                                                  |
| An AI that runs MCP servers on your computer | Install [Node.js](https://nodejs.org/en/download) 24.24.0+ (24.x) or 26.15.1+ (26.x), then run these commands one at a time. |

```sh
npm install --global naver-mail-kit
nmail-mcp start --lang en
```

Choose “Test the local MCP server”, then “Connect an AI agent” and “Try sample mail”. For a real mailbox, choose “Connect Naver Mail”. The npm command runs locally. Use the web setup for background sorting after you close the chat.

## 1. Choose your AI

Click the name of your AI for instructions. Before setting up your server, check that your account has the menu below.

| Guide                                                                | Where to look                                                          |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-kit/#en/chatgpt-web) | In Plugins, click `+` and look for “Add custom MCP server”.            |
| [Claude](https://chaeho95.github.io/naver-mail-kit/#en/claude-web)   | In Connectors, click “+ Add” and look for “Add custom connector”.      |
| [Gemini](https://chaeho95.github.io/naver-mail-kit/#en/gemini-web)   | Look for “Custom apps” in Connected Apps. Regional restrictions apply. |

## 2. Connect Naver Mail

1. [Deploy your server on Vercel](https://chaeho95.github.io/naver-mail-kit/#en/vercel). Choose your own GitHub account in Git Scope. Vercel creates a copy for you. Choose Upstash for Redis Free for storage.
2. [Create a Naver app password and connect your mailbox](https://chaeho95.github.io/naver-mail-kit/#en/naver). Once you verify your email and register a passkey, your server sends an installation confirmation.
3. On “My AI connections”, click “Copy MCP URL”. Paste the address into your AI and [choose permissions](https://chaeho95.github.io/naver-mail-kit/#en/oauth).

## 3. Start with your folder list

Ask your AI to [check your folders](https://chaeho95.github.io/naver-mail-kit/#en/practice). Look for `naver` and `INBOX` in the result.

Your AI receives the subjects or text it reads. Moving mail, changing read status and sending require request permission. By default, [review and approve each request within 15 minutes](https://chaeho95.github.io/naver-mail-kit/#en/approval). Your server alerts your Naver address about repeated sign-in failures and reused OAuth credentials.

## 4. Approve once, then close the chat

1. Use the prompt above with the names of your existing folders. Enable requests for this AI.
2. On your own server, open “Background mail sorting”. Check the folders, rules and message count. Click “Approve and start” within 15 minutes.
3. Once you see “Running”, close the chat and browser. [Check progress](https://chaeho95.github.io/naver-mail-kit/#en/practice) on your server. It sends a report to your own Naver address after processing.

This one-time plan only moves existing messages. Automatic approval can stay off. New arrivals, sensitive or unclear matches and special folders such as Trash stay out of the run.

## How much can I plan for?

**Conservative estimate for one person using Vercel Hobby and Upstash Redis Free — 5,000 to 20,000 messages per month.** This assumes a dedicated project with most of its allowance unused, one source folder and batches of 100. Actual usage varies. This is an estimate with headroom, never a guaranteed free allowance. Your AI plan is separate.

[Free limits and alerts](https://chaeho95.github.io/naver-mail-kit/#en/security) | [Disconnect or recover](https://chaeho95.github.io/naver-mail-kit/#en/help) | [Verification](VERIFICATION.md)

This community project is independent of Naver.
