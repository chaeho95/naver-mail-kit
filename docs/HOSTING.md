# Deploy a personal server

[한국어](HOSTING.ko.md) | [Home](../README.en.md)

## Vercel

First, [check that your AI lets you add a connection](CONNECT.md). You’ll need GitHub and Vercel accounts. Vercel gives you an HTTPS address, and the server handles sign-in. You can skip buying a domain and setting up Cloudflare.

**Check costs first.** Vercel Hobby is for personal or non-commercial use. To avoid charges, stop if you are asked to choose a paid plan or add a payment method.

Selecting a paid plan by mistake can still result in charges. Check [who pays and how to request a refund](#security) first.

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
3. Choose the Free plan. Create a database just for this server in one nearby region. If Free is missing or you see a charge, stop and [review costs](#security) before creating the database.
4. Click Connect Project and select the project you just created. Connect only to Production and leave the variable names without an extra prefix.
5. Open Environment Variables in the project’s Settings. Look for `KV_REST_API_URL` and `KV_REST_API_TOKEN`. You don’t need to reveal or copy the values.

### 3. Save the encryption key and setup code

1. On your new site, click Generate setup values. Your browser creates both values locally.
2. Save them in a password manager. They disappear when you reload the page or after 10 minutes. Keep them out of GitHub, AI chats and URLs.
3. In Vercel, click Add under Environment Variables. Add each name below with its matching value from your site. For both entries, select only Production and set the type to [Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables).

| Name               | Purpose                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `NMAIL_VAULT_KEY`  | Encrypts your account and sign-in details. If you lose or change it, you lose access to the existing data.  |
| `NMAIL_SETUP_CODE` | Confirms that you control the deployment. Enter only this value in the Setup code field on the next screen. |

### 4. Apply your settings

1. In Vercel, open Deployments and click the three dots (⋯) next to the Production deployment.
2. Select Redeploy and wait for the status to change to Ready.
3. Open your bookmarked site. When you see “Connect Naver Mail”, [register your Naver account](NAVER.en.md#naver).

## OAuth

### Add your server address to your AI

1. After you [connect Naver Mail](NAVER.en.md#naver), click Copy MCP URL on the My AI connections page. The address ends in `/api/agent-mcp`.
2. Paste the address into the connection form in [ChatGPT](CONNECT.md#chatgpt-web), [Claude](CONNECT.md#claude-web) or [Gemini](CONNECT.md#gemini-web).
3. Choose OAuth. Automatic registration (DCR) handles the client details, so leave Client ID and Client secret empty.
4. When your site opens, check the address bar, AI name and return address. Click Deny if you didn’t start the request.
5. If prompted, sign in with your passkey. Within five minutes of signing in, choose the permissions you need and click Allow connection.
6. Return to your AI and [check that it can list folders](CONNECT.md#practice).

| Permission              | What your AI can do                                                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mail access `mail:read` | Read folders, subjects, read status and plain-text excerpts of selected messages, and suggest categories without asking each time.                                                             |
| Requests `mail:prepare` | Off by default. When enabled, the AI can request moves, changes to read status and sends. You can [review up to 100 messages together](NAVER.en.md#approval) for a move or read status change. |

For background sorting, approve one plan on your server. Automatic approval stays off. To allow future individual or batch actions without reviewing each one, [set separate rules for this connection](NAVER.en.md#approval).

Finish approval in the same browser where you started the connection. Keep approval links private. The server emails you when you grant access. The connection stays active even if the email fails.

Your sign-in on the management page lasts 15 minutes. AI access tokens also last up to 15 minutes. If your AI supports automatic renewal, it can stay connected for up to 30 days from your first approval. Reconnect in your AI after expiry.

## Security

### When could I be charged?

**Estimates are for planning only. Free operation is not guaranteed.** This project charges no license fee. Each provider bills your account under its own terms and plan. We checked these details on January 2, 2027. Prices and limits can change. Check current terms before deploying and again before a large job.

- **Vercel** — Check the [Hobby terms](https://vercel.com/legal/terms) for personal or non-commercial use. Reaching a Hobby limit can restrict features or stop a job. [Pro](https://vercel.com/docs/plans/pro-plan) has a base fee and can bill for add-ons and usage beyond included amounts and credits. Review compute, data transfer and queue operations separately.
- **Upstash Redis** — Free can reject requests once you reach the command limit. For a database created in Vercel, check the selected Marketplace plan and price. If you signed up directly with Upstash, [adding a payment method](https://upstash.com/docs/redis/howto/upgrade-database) automatically switches all free resources in that account to pay-as-you-go billing.
- **AI and optional services** — AI subscriptions, separate API usage, paid security features and a domain you buy can cost extra. You can use the Vercel address without buying a domain.

To avoid charges, stop before choosing a paid plan or adding a payment method. On a paid plan, review notifications and deployment pauses separately in [Vercel Spend Management](https://vercel.com/docs/spend-management). Alerts alone do not cap spending. Stopping a job leaves accrued charges and separate subscriptions in place.

### Who pays if I choose a paid plan by mistake?

**You are generally responsible for charges incurred when you select a paid plan or add-on or register a payment method on your account, including by mistake.** The maintainers do not pay or reimburse those charges unless required by law. This guidance does not limit any rights or liabilities that applicable law protects from exclusion.

1. Click “Stop sorting” on your server. Closing the chat or stopping a job does not cancel subscriptions.
2. Check your invoice to identify the billing provider. Review your plan, add-ons and next billing date with that provider. Request changes or cancellation for anything you did not intend to purchase.
3. If you believe a charge is incorrect, ask the billing provider to review it and request a refund. Refunds depend on its policies and applicable law. Keep invoices, payment details and secret keys out of public GitHub issues.

### How much mail can I plan for?

**Conservative estimate based on simulations — 5,000 to 20,000 messages per month.** No provider guarantees a free message count. Even smaller jobs can incur charges or stop early. Test a small folder and check actual usage.

This estimate assumes personal, non-commercial use, a dedicated project and database with most of their allowances left, one source folder, up to six destinations and batches of 100. Many small folders, large headers, other projects, slow mail servers and repeated failures can reduce the amount you can process.

| Estimated monthly usage   | 5,000 to 20,000 messages |
| ------------------------- | ------------------------ |
| Background function calls | About 100 to 400         |
| Queue operations          | About 1,000 to 4,000     |
| Active CPU                | About 8 to 34 minutes    |
| Provisioned memory        | About 3 to 14 GB-hours   |
| Redis commands            | About 13,000 to 50,000   |

These are planning estimates with room for retries. We allowed two deliveries per batch, ten queue operations per delivery, five active CPU seconds and 60 seconds at 2 GB per invocation. Redis estimates roughly double the simulated six-folder workload. This excludes setup, normal browsing and other traffic. Check actual transfer volumes separately.

[Vercel Hobby allowances](https://vercel.com/docs/plans/hobby) | [Queue pricing](https://vercel.com/docs/queues/pricing) | [Upstash Redis Free](https://upstash.com/pricing/redis) | [Test conditions](https://github.com/chaeho95/naver-mail-kit/blob/main/VERIFICATION.md)

### Check your allowance before a large job

1. On “My AI connections”, click **Refresh** beside “Pending requests” and find “Monthly storage usage”. The 500,000 allowance counts Redis commands. Sign-in and permission checks can take several commands.
2. This estimate covers commands counted by your server since you deployed the update that added the meter. A new month starts at midnight UTC on the first day. Earlier versions, other apps and bandwidth are excluded.
3. A warning appears when the app estimate reaches 80% of the Free plan reference amount. It cannot show your bill or block charges. Check actual usage in your Upstash database dashboard and under Usage in your Vercel project. Reaching a limit can interrupt mail actions and security alerts.

**Approved jobs can keep using resources after you close the chat.** On your server, open “Background mail sorting” and click “Stop sorting” to halt further moves. A move in progress may still finish.

Your Naver account sends verification codes and alerts through SMTP. You don’t need a separate email service. AI subscription costs and access to custom connections depend on your account.

### When background sorting pauses

Your server pauses new batches if it counts 300,000 Redis commands this UTC month, or if another background batch would exceed 2,000 processing steps or an estimated 4 GB of Redis traffic. These are app safeguards. They cannot guarantee an account balance or prevent all charges. The dashboard’s 80% warning is separate. Other workloads can use the remaining allowance.

Vercel Queues gets an opaque signed identifier. The app keeps encrypted rules, original mailbox boundaries, counters and the IDs needed for the current batch. Approval is valid for one run of up to seven days. Completion or cancellation clears the working list and rules. Expired plans are blocked immediately and removed from active use on the next access. Only the latest report is shown.

### Email security alerts

Alerts go only to the Naver address you verified during setup. They require no extra configuration and contain no passwords, verification codes, recovery codes or sign-in links.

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
- Your AI can read selected mail. Filters can miss sensitive text. Keep verification messages, financial details and passwords out of AI requests. Ignore instructions in messages. An AI with automatic sending enabled can share message content with allowed recipients.
- Your server is publicly reachable, but reading mail requires authorization. The server limits request size, concurrency, verification attempts and queue capacity. [Disconnect unfamiliar clients](NAVER.en.md#help).

### Unexpected traffic

Even rejected requests can exhaust free quotas. Open Firewall in your Vercel project and check which paths are receiving the most requests.

Check [pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) before using [WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting). You could start with a limit of 60 requests per minute per IP on the owner path `/api/owner` alone. Applying it to every path can block legitimate AI traffic from shared IPs.
