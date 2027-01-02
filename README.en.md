**English** | [한국어](./README.md) | [Setup guide](https://chaeho95.github.io/naver-mail-kit/#en/overview) | [Help](https://chaeho95.github.io/naver-mail-kit/#en/help)

[![Naver Mail Kit](docs/assets/mail.svg)](https://chaeho95.github.io/naver-mail-kit/#en/overview)

[![MIT](https://img.shields.io/badge/license-MIT-116b59)](LICENSE)
[![Version 0.4.5](https://img.shields.io/badge/version-0.4.5-116b59)](https://github.com/chaeho95/naver-mail-kit/releases/tag/v0.4.5)
[![npm](https://img.shields.io/badge/npm-naver--mail--kit-CB3837)](https://www.npmjs.com/package/naver-mail-kit)
[![Verify](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chaeho95/naver-mail-kit/actions/workflows/ci.yml)
[![Pages](https://img.shields.io/badge/guide-GitHub%20Pages-116b59)](https://chaeho95.github.io/naver-mail-kit/#en/overview)

**Organize Naver Mail with ChatGPT, Claude or Gemini.**

> Plan a move of delivery notices from my inbox to my existing Delivery folder. Leave other folders alone and wait for my approval.

This is a single-user server that connects Naver Mail to your AI. Ask your AI to find or group messages. By default, it moves or sends mail only after you approve. The connection uses MCP, a standard that lets an AI use other services.

Try [handing over your daily mail check](https://chaeho95.github.io/naver-mail-kit/#en/automate) to a dot in ChatGPT, Claude Duet or a task in Gemini. It checks your mail at a time you set and tells you which messages need a reply.

You create the server in your own account. This project does not provide a hosted MCP server or a shared address.

> **[Check costs and limits](https://chaeho95.github.io/naver-mail-kit/#en/security) before deploying.** The code is free. You may be billed separately for hosting, the database and your AI, depending on the plans you choose and how much you use.

## Where will you use it?

| Environment                                          | How to start                                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ChatGPT, Claude or Gemini                            | Create a server in your own Vercel account. Follow [Connect your AI](#connect-your-ai).   |
| An AI program that runs MCP servers on your computer | Install it with npm. Go to [Use it on your computer only](#use-it-on-your-computer-only). |

## Connect your AI

### 1. Check that your AI supports it

Before you create a server, see whether your account has the connection menu. Click the name of your AI for instructions. You add the server once, in a computer browser. After that, you can use it on the web and in the apps signed in to the same account.

| Guide                                                                | Menu to look for                                                     |
| -------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [ChatGPT](https://chaeho95.github.io/naver-mail-kit/#en/chatgpt-web) | "Add custom MCP server" after clicking "Add" in Plugins              |
| [Claude](https://chaeho95.github.io/naver-mail-kit/#en/claude-web)   | "Add custom connector" after clicking "Add" in Connectors or Plugins |
| [Gemini](https://chaeho95.github.io/naver-mail-kit/#en/gemini-web)   | "+ Custom" under "Connectors" in Customize                           |

We checked the menu names on January 2, 2027, on the Korean screens, in each company's help pages and in a [guide from Korea's Ministry of Government Legislation](https://open.law.go.kr/LSO/mcp/mcpConnectGuide.do).

### 2. Get these ready

- A GitHub account and a Vercel account. They store and run the server program.
- A smartphone with the Naver app signed in to your own ID. Naver's two-step verification needs it.
- An app that stores passwords in encrypted form. You'll keep the encryption key and recovery code there.

### 3. Create your server and connect Naver Mail

1. [Create your server on Vercel](https://chaeho95.github.io/naver-mail-kit/#en/vercel). Vercel makes a **private repository** in your GitHub account. Then connect a free database (Upstash Redis) that keeps your sign-in details encrypted.
2. On your server, choose "I am setting it up for the first time", follow the steps and click "Generate setup values". Save the encryption key and setup code in a password manager within 10 minutes. Save both as environment variables in Vercel and redeploy.
3. [Create a Naver app password and connect your mailbox](https://chaeho95.github.io/naver-mail-kit/#en/naver). Verify your email, register a passkey and save the recovery code. Then delete only the setup code (`NMAIL_SETUP_CODE`) from Vercel and redeploy. Keep the encryption key unchanged.
4. On your server's "My AI connections" page, click "Copy MCP URL". Paste only that address into your AI's connection settings and [choose permissions](https://chaeho95.github.io/naver-mail-kit/#en/oauth). Keep keys and passwords out of AI chats.

### 4. Ask what mail has arrived

[Send your AI](https://chaeho95.github.io/naver-mail-kit/#en/practice) "Check my Naver mailbox and tell me what mail has arrived." You're connected if you see your own folders and recent mail.

To move mail, change read status or send, select "Request moves, read status changes and sends" when you connect. Each request runs only after you [approve it on your server within 15 minutes](https://chaeho95.github.io/naver-mail-kit/#en/approval). **Leave automatic approval off while you try it out.**

### 5. Try sorting one small folder

1. Use the prompt at the top with your own folder names. If your inbox is large, name a folder with less mail. If you leave out the source folder, the plan can include folders you've already sorted.
2. Under "Background mail sorting" on your server, check the message count, "Source folders" and "Where mail will move". If you see folders you didn't ask for, click "Reject sorting plan".
3. If the plan is right, click "Approve and start" before the deadline shown. Once you see "Running", you can close the chat. To stop, click "Stop sorting" on your server.

Your server sorts by subject and any sender rules you specify. It doesn't move messages whose subject contains a code or a private topic such as a sign-in, a payment or health. The same applies if the subject has 120 characters or more or matches several categories. **It doesn't check message bodies for sensitive content.** You can't undo completed moves on this screen.

### 6. Automate your daily mail check

Dots in ChatGPT, Claude Duet and tasks in Gemini start work on their own at a time you set. First ask what mail has arrived to check that the feature can use your server. Then send a prompt like this.

> Every morning at 8, check the last 30 messages in my Naver Mail inbox using only their subjects. Tell me which unread ones seem to need a reply. Don't move or send anything.

- Checking mail and reporting back runs without approval on your server.
- Moving or sending mail needs your approval within 15 minutes, even when scheduled. With automatic approval on, it runs right away within the limits you set, but only for up to 24 hours at a time.
- A dot or Claude Duet can look through connected apps without being asked. Don't use them if you don't want your mail to reach that company.

See [Automate your mail](https://chaeho95.github.io/naver-mail-kit/#en/automate) for the steps in each AI and what to watch for.

## Use it on your computer only

Install the LTS version of [Node.js](https://nodejs.org/en/download). You need 24.24.0 or later in 24.x, or 26.15.1 or later in 26.x. If Node.js is already installed, check it with `node --version`. Open Command Prompt on Windows or Terminal on a Mac, then run these two lines one at a time.

```sh
npm install --global naver-mail-kit
nmail-mcp start --lang en
```

Run "Test the local MCP server". If it passes, choose "Connect an AI agent" and then "Try sample mail" to try it without an account. For a real mailbox, choose "Connect Naver Mail".

This server runs only on your computer. Background sorting that continues after you close the chat needs a server on Vercel. If you get a permission error (`EACCES`) during installation, follow [npm's instructions](https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally).

## What does it cost?

Vercel Hobby and Upstash Redis Free are free plans. If you use only these two and haven't added a payment method, going over a limit stops the server or rejects requests instead of creating a bill. You can be charged if you choose a paid plan or add-on or add a payment method. AI subscriptions are separate.

| Estimated monthly use | Sorting 5,000 messages | Sorting 20,000 messages | Free allowance |
| --------------------- | ---------------------: | ----------------------: | -------------: |
| Vercel CPU time       |        About 9 minutes |        About 34 minutes |        4 hours |
| Redis commands        |           About 13,000 |            About 50,000 |        500,000 |

These examples come from simulations with a margin added. We did not measure real bills. Results depend on the number of folders, retries and other projects in the same account. Free operation and completion are not guaranteed. We checked prices and limits on January 2, 2027.

- Vercel Hobby is only for personal or non-commercial use.
- Upstash deletes free databases that get no requests for about 30 days. Sign in to your server at least once a month.
- "Monthly Redis usage" on your server warns you from 80%, but it doesn't limit your actual bill.

**You are generally responsible for third-party charges, even if you selected a paid plan or add-on by mistake.** See [how we calculated this and when charges apply](https://chaeho95.github.io/naver-mail-kit/#en/security).

## Where does my mail go?

If you allow mail access, your AI can repeatedly request folder names, message counts, subjects, read status and message excerpts without your approval. What it reads goes to that AI company. The server has no feature that sends data to the developer of this project.

Your server encrypts the app password and connection details and stores them in your own database. It doesn't store the bodies or attachments of incoming mail. Don't ask an AI to read verification emails or financial details.

Signing out leaves the AI connection and approved sorting active. To stop access too, [disconnect the AI](https://chaeho95.github.io/naver-mail-kit/#en/help). When a new AI connects or sign-in checks fail repeatedly, the server tries to alert your Naver address.

[Costs and security in detail](https://chaeho95.github.io/naver-mail-kit/#en/security) | [Disconnect or recover](https://chaeho95.github.io/naver-mail-kit/#en/help) | [Code layout and verification](VERIFICATION.md)

This community project is independent of Naver. The code uses the [MIT license](LICENSE).
