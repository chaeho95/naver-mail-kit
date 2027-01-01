**English** | [한국어](./README.md) | [Web guide](https://chaeho95.github.io/naver-mail-kit/#en/overview) | [Help](https://chaeho95.github.io/naver-mail-kit/#en/help)

[![Naver Mail MCP](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-kit/#en/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.4.3](https://img.shields.io/badge/version-0.4.3-116b59)](https://github.com/chaeho95/naver-mail-kit/releases/tag/v0.4.3)
[![npm](https://img.shields.io/badge/npm-naver--mail--kit-CB3837)](https://www.npmjs.com/package/naver-mail-kit)
[![Verify](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml)
[![Pages](https://img.shields.io/badge/guide-GitHub%20Pages-116b59)](https://chaeho95.github.io/naver-mail-kit/#en/overview)

**Organize Naver Mail with ChatGPT, Claude or Gemini on the web.**

> Plan a move of delivery notices from INBOX to my existing Delivery folder. Leave other folders alone and wait for my approval.

Deploy in your own Vercel account to get the HTTPS address you’ll give your AI. This project does not provide a hosted MCP server. GitHub Pages hosts the guide only.

> **[Check costs and limits](https://chaeho95.github.io/naver-mail-kit/#en/security) before deploying.** The code is free to use under the MIT license. Your hosting, storage and AI providers may bill you separately based on your plan and usage.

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

1. [Deploy your server on Vercel](https://chaeho95.github.io/naver-mail-kit/#en/vercel). Check for the **Private** badge on your GitHub repository. Connect a dedicated Upstash Redis database in Vercel.
2. On your server, click “Generate setup values” only during the first installation. Save the encryption key and setup code from this tab in a password manager within 10 minutes. Sign in to Vercel with an account that can edit the project settings. Save both values as Secrets for Production only and redeploy. Generating values alone leaves the server unchanged.
3. [Create a Naver app password and connect your mailbox](https://chaeho95.github.io/naver-mail-kit/#en/naver). Verify your email, register your passkey and save the recovery code. Remove only `NMAIL_SETUP_CODE` from Vercel and redeploy. Keep the encryption key unchanged.
4. On “My AI connections”, click “Copy MCP URL”. Paste only that address into your AI’s connection settings and [choose permissions](https://chaeho95.github.io/naver-mail-kit/#en/oauth). Keep keys and passwords out of AI chats.

**With read access**, your AI can repeatedly request folder names, message counts, subjects, read status and excerpts from messages. Your server doesn’t ask you to approve each read. The AI service receives the information it retrieves.

## 3. Start with your folder list

Ask your AI to [check your folders](https://chaeho95.github.io/naver-mail-kit/#en/practice). Look for `naver` and `INBOX` in the result.

To allow changes, select “Request moves, read status changes and sends” when connecting. By default, you [review and approve each request within 15 minutes](https://chaeho95.github.io/naver-mail-kit/#en/approval) on your own server. **Leave automatic approval off while you try it out.**

## 4. Try sorting one small folder

1. Use the prompt above with your own folder names. If your inbox is large, choose one smaller folder as the source. Omitting the source can include folders you’ve already sorted.
2. Under “Background mail sorting”, check the message count, “Source folders” and “Where mail will move”. If you see unexpected folders, click “Reject sorting plan”.
3. If the plan looks right, click “Approve and start” before the deadline shown. Once you see “Running”, you can close the chat. Use [Check progress](https://chaeho95.github.io/naver-mail-kit/#en/practice) or “Stop sorting” on your server. You can’t undo moves here.

Your server uses subject lines and any sender rules you specify. It skips masked subjects and messages matching multiple categories. **It doesn’t check message bodies for sensitive content.**

Signing out leaves AI access and approved sorting active. [Disconnect the AI](https://chaeho95.github.io/naver-mail-kit/#en/help) to stop read access too.

Your server tries to send setup confirmations, security alerts and sorting reports to your Naver address. Limits and outages can prevent delivery. Check “Security alerts” and “Check progress” on your server.

## What could sorting cost?

Refresh “Monthly storage usage” on your server to see warnings at 80% of each sorting threshold. [Warnings and pauses](https://chaeho95.github.io/naver-mail-kit/#en/security) cannot cap your bill.

**The figures for 5,000 and 20,000 messages per month are two examples based on simulations.** Even a smaller job can incur charges or stop early. Free operation and completion are not guaranteed.

These examples assume personal, non-commercial use of dedicated Vercel Hobby and Upstash Redis Free resources with ample capacity, one source folder and batches of 100. Folder count, retries and other projects’ usage can affect the result. Check both providers’ usage before and after testing a small folder.

**You are generally responsible for third-party charges, even if you selected a paid plan or add-on by mistake.**

[Possible charges and security alerts](https://chaeho95.github.io/naver-mail-kit/#en/security) | [Disconnect or recover](https://chaeho95.github.io/naver-mail-kit/#en/help) | [Code layout and verification](VERIFICATION.md)

This community project is independent of Naver.
