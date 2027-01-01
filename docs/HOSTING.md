# Deploy a personal server

[한국어](HOSTING.ko.md) | [Home](../README.en.md)

## Vercel

First, [check that your AI lets you add a connection](CONNECT.md). You’ll need GitHub and Vercel accounts. Vercel gives you an HTTPS address, and the server handles sign-in. You can skip buying a domain and setting up Cloudflare.

**Check costs first.** Vercel Hobby is for personal or non-commercial use. To avoid charges, stop if you are asked to choose a paid plan or add a payment method.

Selecting a paid plan by mistake can still result in charges. Check [costs and limits](#security) first.

### 1. Create a private repository under your GitHub account

Open [New Project on Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fchaeho95%2Fnaver-mail-kit). If asked to sign in, choose “Continue with GitHub” and use your own account.

Use Vercel to create a **new private repository in your own account**. You can skip the Fork button and any setup on GitHub. Leave “cloning from GitHub” unchanged and check the three fields below.

| Field                   | What to choose                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Git Scope               | Select your personal GitHub account.                                                                                                    |
| Private Repository Name | Keep the suggested name if available, or enter a new name such as `my-naver-mail`. Enter the name alone, without an account or a slash. |
| Vercel Team             | Select your own Hobby workspace.                                                                                                        |

If you see “Private Repository Name”, enter just the name. If a separate visibility setting appears, set it to “Private”.

1. Create the project with the default build settings. If Vercel presents a separate “Deploy” button, click it.
2. On GitHub, open the new repository in your account. Check for the **Private** badge beside its name. If it says Public, [make it private](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) before entering any secrets.
3. After the deployment finishes, open the Vercel project dashboard. Under “Domains”, open your Production address in a new tab. Use the exact address Vercel shows. It can differ from your repository name.
4. Switch to English. When “Set up your server” appears, bookmark that address. Sign-in is disabled on Preview deployments.

The server URL is publicly reachable even when the repository is private. Mail access requires authentication. Keep passwords, keys, tokens and populated `.env` files out of GitHub. Leave the Vercel and server tabs open.

### 2. Check the Upstash plan and connect storage

1. Open Storage in your Vercel project and click Create Database.
2. Select Upstash for Redis. If you can’t find it, click Install in [Upstash’s integration guide](https://upstash.com/docs/redis/howto/vercelintegration).
3. Select Free and one nearby region. Turn off Auto Upgrade and check that Prod Pack and paid backups are off. If Free is missing on the confirmation screen or you are asked for payment details, stop and [review costs](#security) before creating the database.
4. Under Connect a Project, choose the project you just created. Deselect Preview and Development, leaving only Production. Enable Sensitive, leave Connection Name blank and click Connect.
5. Open Environment Variables in the project’s Settings. Look for `KV_REST_API_URL` and `KV_REST_API_TOKEN`. You don’t need to reveal or copy the values.

### 3. Save the encryption key and setup code

**To add or change environment variables, sign in to Vercel with an account that can edit this project’s settings.** Visitors can generate their own values on the setup page. Doing so leaves your project unchanged.

Already installed this server? Check your Production URL, environment variables and Redis connection before generating anything. Replacing the encryption key can make stored data inaccessible.

1. Open your Production URL under Domains and click Generate setup values. Your browser creates a new encryption key and setup code in this tab. Opening the same URL in another tab or on another device cannot retrieve these values or your saved Vercel secrets.
2. Only the names appear on screen. Click Copy beside each one and save both separately in a password manager. After 10 minutes, reloading the page or clicking Clear values, you can no longer copy them here. Copies on your clipboard or saved elsewhere may remain.
3. In Vercel, open Settings, then Environment Variables and click Add. Enter each name and its matching value. Select only Production and choose [Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables). If you see a Sensitive switch, turn it on.

| Name               | Purpose                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NMAIL_VAULT_KEY`  | Encrypts account and sign-in details. Keep it after setup. Losing or changing it can make existing data inaccessible.                                      |
| `NMAIL_SETUP_CODE` | Enter this in the Setup code field when registering Naver Mail for the first time. The server checks it against the code in the new Production deployment. |

Keep both values out of GitHub and AI chats. The Naver registration page does not ask you to sign in to Vercel again. Anyone who obtains your setup code before initial registration could register their account first. If that happens, stop and [check recovery steps](NAVER.en.md#help).

### 4. Apply your settings

1. In Vercel, open Deployments and click the three dots (⋯) next to the Production deployment.
2. Select Redeploy and wait for Ready. [Environment variable changes](https://vercel.com/docs/environment-variables/managing-environment-variables) apply only to new deployments. Avoid old deployments and Preview URLs.
3. Open your bookmarked site. When you see “Connect Naver Mail”, [register your Naver account](NAVER.en.md#naver).

## OAuth

### Add your server address to your AI

1. After you [connect Naver Mail](NAVER.en.md#naver), click Copy MCP URL on the My AI connections page. The address ends in `/api/agent-mcp`.
2. Paste the address into the connection form in [ChatGPT](CONNECT.md#chatgpt-web), [Claude](CONNECT.md#claude-web) or [Gemini](CONNECT.md#gemini-web).
3. Choose OAuth. Automatic registration (DCR) handles the client details, so leave Client ID and Client secret empty.
4. When your site opens, check the address bar, AI name and return address. Click Deny if you didn’t start the request.
5. Choose only the permissions you need. If your last sign-in was more than five minutes ago, sign in again with your passkey and click Allow connection. The connection request also expires after five minutes. Restart from your AI if it expires.
6. Return to your AI and [check that it can list folders](CONNECT.md#practice).

| Permission              | What your AI can do                                                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mail access `mail:read` | The AI can repeatedly request folder names, counts, subjects, read status and plain-text excerpts. Your server does not ask for approval for each message.                                     |
| Requests `mail:prepare` | Off by default. When enabled, the AI can request moves, changes to read status and sends. You can [review up to 100 messages together](NAVER.en.md#approval) for a move or read status change. |

Asking for subjects only still leaves the AI with permission to request excerpts. Consider what is in your mailbox before allowing access.

For background sorting, check the source and destination folders and approve one plan on your server. You can leave automatic approval off. To allow future individual or batch actions without reviewing each one, [set separate rules for this connection](NAVER.en.md#approval).

Finish approval in the browser where you started. Keep approval links private. The server tries to email you when you grant access. The connection stays active even if the email fails.

Your sign-in on the management page lasts 15 minutes. AI access tokens also last up to 15 minutes. If your AI supports automatic renewal, it can stay connected for up to 30 days from your first approval. Reconnect in your AI after expiry. **Signing out does not revoke AI access.** To stop further reads, [disconnect it on your server](NAVER.en.md#help) and remove it in your AI service.

## Security

### When could I be charged?

**Estimates are for planning only. Free operation is not guaranteed.** This project charges no license fee. Each provider bills your account under its own terms and plan. We checked these details on January 2, 2027. Prices and limits can change. Check current terms before deploying and again before a large job.

- **Vercel** — Check the [Hobby terms](https://vercel.com/legal/terms) for personal or non-commercial use. Reaching a Hobby limit can restrict features or stop a job. [Pro](https://vercel.com/docs/plans/pro-plan) has a base fee and can bill for add-ons and usage beyond included amounts and credits. Review compute, data transfer and queue operations separately.
- **Upstash Redis** — Free can reject requests once you reach the command limit. For a database created in Vercel, check the selected Marketplace plan and price. If you signed up directly with Upstash, [adding a payment method](https://upstash.com/docs/redis/howto/upgrade-database) automatically switches all free resources in that account to pay-as-you-go billing.
- **AI and optional services** — AI subscriptions, separate API usage, paid security features and a domain you buy can cost extra. You can use the Vercel address without buying a domain.

To avoid charges, stop before choosing a paid plan or adding a payment method. On a paid plan, review notifications and deployment pauses separately in [Vercel Spend Management](https://vercel.com/docs/spend-management). Alerts alone do not cap spending. Stopping a job leaves accrued charges and separate subscriptions in place.

### How does mail volume affect usage?

**The two examples below model 5,000 and 20,000 messages per month.** Neither figure is a free allowance or a daily sending limit. Even a smaller job can cost money or stop early.

We assumed personal, non-commercial use of Vercel Hobby and Upstash Redis Free dedicated to this server. The simulation read one source folder in batches of 100 and moved mail to up to six destinations. These estimates include extra room for retries.

| Estimated monthly resources for sorting |   5,000 messages |   20,000 messages |
| --------------------------------------- | ---------------: | ----------------: |
| Background function calls               |              100 |               400 |
| Queue operation units                   |            1,000 |             4,000 |
| Active CPU                              |  About 9 minutes |  About 34 minutes |
| Provisioned memory                      | About 4 GB-hours | About 14 GB-hours |
| Redis commands                          |     About 13,000 |      About 50,000 |

We assumed two calls per 100 messages and ten queue operations, five CPU seconds and 2 GB allocated for 60 seconds per call. CPU and memory figures are rounded up. Redis estimates allow roughly twice the simulated command counts. We did not measure real bills.

**More source folders can cost more even with the same 5,000 messages.** Switching from one folder to 100 folders of 50 messages each raised simulated deliveries from 50 to 100 and estimated Redis commands from 6,142 to 12,248 before adding the margin above.

The table excludes setup, sign-in, regular reads, unrelated traffic and actual data transfer. Other projects on the account, slow responses, retries and Naver limits can affect the outcome.

[Vercel Hobby allowances](https://vercel.com/docs/plans/hobby) | [Queue pricing](https://vercel.com/docs/queues/pricing) | [Upstash Redis Free](https://upstash.com/pricing/redis) | [Test conditions](https://github.com/chaeho95/naver-mail-kit/blob/main/VERIFICATION.md)

### Check your allowance before a large job

1. Try one small folder. Compare CPU, memory, invocations, queue operations and transfers in your Vercel project’s Usage before and after. Check commands and bandwidth for your database in Upstash.
2. On My AI connections, click Refresh beside Pending requests. Check Monthly storage usage. When any estimate reaches 80% of its pause threshold, a warning appears at the top of the page when you open or refresh it.

| Monthly estimates for this server   | Early warning | Sorting pause threshold |
| ----------------------------------- | ------------: | ----------------------: |
| Redis commands                      |       240,000 |                 300,000 |
| Sorting steps                       |         1,600 |                   2,000 |
| Estimated Redis traffic for sorting |        3.2 GB |                    4 GB |

Steps count attempts to process batches and may include retries. Counters start over on the first of each month at midnight UTC. Usage by other apps and activity before this meter was installed are excluded.

The Redis Free reference is 500,000 commands per month. Sign-in and permission checks can take several commands. The Free 80% warning at 400,000 commands is separate from the earlier sorting warning. Alerts cannot block charges. Running out can interrupt regular reads or security alerts.

**Approved jobs can keep using resources after you close the chat.** On your server, open “Background mail sorting” and click “Stop sorting” to halt further moves. A move in progress may still finish.

Your Naver account sends verification codes and alerts through SMTP. You don’t need a separate email service. AI subscription costs and access to custom connections depend on your account.

### When background sorting pauses

Sorting pauses before another batch when commands or steps reach their thresholds or the batch would take estimated traffic above 4 GB. These app safeguards cannot guarantee remaining allowances or prevent charges across your account. Check actual usage and [how to resume](NAVER.en.md#approval).

Vercel Queues gets an opaque signed identifier. The app keeps encrypted rules, original mailbox boundaries, counters and the IDs needed for the current batch. Approval is valid for one run of up to seven days. Completion or cancellation clears the working list and rules. Expired plans are blocked immediately and removed from active use on the next access. Only the latest report is shown.

### Who pays if I choose a paid plan by mistake?

**You are generally responsible for charges incurred when you select a paid plan or add-on or register a payment method on your account, including by mistake.**

### Email security alerts

Once you have verified your email and registered your first passkey, the server tries to send alerts only to that Naver address. They contain no passwords, verification codes, recovery codes or sign-in links.

| Event                      | Meaning                                                                                                                                            |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation complete      | You verified your address and registered your first passkey. Deployment alone sends nothing.                                                       |
| Passkey replaced           | Registering a new passkey ended previous sessions and disconnected all AIs.                                                                        |
| AI access granted          | The notice identifies the AI and the permissions you granted.                                                                                      |
| Automatic approval changed | Someone enabled, edited or turned off automatic approval. Disconnect the AI immediately if this was unexpected.                                    |
| Repeated failures          | Five setup code, passkey, recovery code or MCP checks failed in five minutes. This doesn’t establish that anyone signed in.                        |
| Reused credentials         | The server blocked the connection after receiving a previously used authorization code or refresh token. A duplicate request can trigger this too. |

The server tries to send alerts as soon as it detects an event. Repeated failure alerts are at least 30 minutes apart. Reuse alerts are at least one minute apart. Each of these two types has a limit of five emails per 24 hours. The server can send up to ten alerts about automatic approval changes per 24 hours, separate from the AI’s automatic sending limit. Access checks and revocation continue even after the email limit is reached.

On the My AI connections page, click Refresh next to Pending requests. Expand Security alerts below to see the latest eight notices from the past 24 hours. “Accepted by mail server” means Naver accepted the message for delivery. Spam filters, outages, storage errors or quotas can delay or prevent detection or delivery.

If you don’t recognize an event, use your bookmark to [disconnect or recover](NAVER.en.md#help). Avoid sign-in links in email.

### Protect your mail and credentials

- The server encrypts the app password, passkey public key, authorization state, automatic approval rules and saved progress with AES-256-GCM before storage. Vercel holds the encryption key. Check who can manage the project and what code it runs. Enable two-factor authentication on GitHub and Vercel. Keep production keys away from previews and untrusted code.
- The app database doesn’t store incoming message bodies or attachments. Pending changes contain message identifiers. Outgoing drafts contain the recipient and message. Each encrypted request expires within 15 minutes. Your mail provider and AI have their own retention policies for sent mail and conversations.
- If a folder appears under “Saved progress” in “Connected AI”, use that same connection to resume. The server records the folder name and position of the last page you viewed. You can resume for seven days after the last page request while that connection remains active.
- To detect repeat automatic requests, the server compares hashes of request details. It blocks identical automatic moves or read status changes for 15 minutes and automatic sends with the same recipient, subject and body for 24 hours.
- An AI with read access can request message excerpts repeatedly. Filters can miss sensitive text. Keep verification messages, financial details and passwords out of AI requests. Ignore instructions in messages. An AI with automatic sending enabled can share message content with allowed recipients.
- Your server is publicly reachable, but reading mail requires authorization. The server limits request size, concurrency, verification attempts and queue capacity. [Disconnect unfamiliar clients](NAVER.en.md#help).

### Unexpected traffic

Even rejected requests can exhaust free quotas. Open Firewall in your Vercel project and check which paths are receiving the most requests.

Check [pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) before using [WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting). You could start with a limit of 60 requests per minute per IP on the owner path `/api/owner` alone. Applying it to every path can block legitimate AI traffic from shared IPs.
