# Deploy a personal server

[한국어](HOSTING.ko.md) | [Home](../README.en.md)

## Vercel

First, [check that your AI lets you add a connection](CONNECT.md). You’ll need GitHub and Vercel accounts. Vercel gives you an HTTPS address, and the server handles sign-in. You can skip buying a domain and setting up Cloudflare.

### 1. Create your server on Vercel

1. Open [Deploy to Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fchaeho95%2Fnaver-mail-mcp). Check that the source is `chaeho95/naver-mail-mcp`.
2. Connect GitHub and create a copy of the repository in your account. Choose Private if available.
3. Keep the default build settings and click Deploy. When the deployment finishes, click Continue to Dashboard.
4. Under Domains, open the production address in a new tab. Switch to English. When you see “Set up your server”, bookmark this address. You can’t sign in at a Preview address.

Keep both tabs open. You’ll use Vercel for project settings and your new site to finish setup.

### 2. Connect free storage

1. Open Storage in your Vercel project and click Create Database.
2. Select Upstash for Redis. If you can’t find it, click Install in [Upstash’s integration guide](https://upstash.com/docs/redis/howto/vercelintegration).
3. Choose the Free plan. Create a database just for this server in one nearby region. If Free is missing, [review costs](#security) before paying.
4. Click Connect Project and select the project you just created. Connect only to Production and leave the variable names without an extra prefix.
5. Open Environment Variables in the project’s Settings. Look for `KV_REST_API_URL` and `KV_REST_API_TOKEN`. You don’t need to reveal or copy the values.

### 3. Save the encryption key and setup code

1. On your new site, click Generate setup values. Your browser creates both values locally.
2. Save them in a password manager. They disappear when you reload the page or after 10 minutes. Keep them out of GitHub, AI chats and URLs.
3. In Vercel, click Add under Environment Variables. Add each name below with its matching value from your site. For both entries, select only Production and enable Secret or Sensitive.

| Name               | Purpose                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `NMAIL_VAULT_KEY`  | Encrypts your account and sign-in details. If you lose or change it, you lose access to the existing data.  |
| `NMAIL_SETUP_CODE` | Confirms that you control the deployment. Enter only this value in the Setup code field on the next screen. |

### 4. Apply your settings

1. In Vercel, open Deployments and click the three dots (⋯) next to the Production deployment.
2. Select Redeploy and wait for the status to change to Ready.
3. Open your bookmarked site. When you see “Connect Naver Mail”, [register your Naver account](NAVER.en.md#naver).

If you previously used Auth0 or a fixed key, start with a separate project and a fresh database. Leftover authentication variables can block sign-in.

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

Automatic approval stays off when you allow requests. To enable it, [set rules for that connection](NAVER.en.md#approval), including exact folders or recipients, an action limit and a duration.

Finish approval in the same browser where you started the connection. Keep approval links private. The server emails you when you grant access. The connection stays active even if the email fails.

Your sign-in on the management page lasts 15 minutes. AI access tokens also last up to 15 minutes. If your AI supports automatic renewal, it can stay connected for up to 30 days from your first approval. Reconnect in your AI after expiry.

## Security

### What’s included for free?

For personal, non-commercial use, you can start on the two free plans below. You don’t need to leave a computer running or poll your mailbox.

| Service                                                 | Main free allowances                                                                                                  |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby)     | 1 million function invocations, 4 hours of active CPU, 100 GB of Fast Data Transfer and 10 GB of Fast Origin Transfer |
| [Upstash Redis Free](https://upstash.com/pricing/redis) | 1 database, 250 MB of storage, 500,000 commands per month and 10 GB of monthly bandwidth                              |

### Check your allowance before a large job

1. On “My AI connections”, click **Refresh** beside “Pending requests” and find “Monthly storage usage”. The 500,000 allowance counts Redis commands. Sign-in and permission checks can take several commands.
2. This estimate covers commands counted by your server since you deployed the update that added the meter. A new month starts at midnight UTC on the first day. Earlier versions, other apps and bandwidth are excluded.
3. A warning appears at 80% of the free command allowance. Check actual usage in your Upstash database dashboard and under Usage in your Vercel project. Reaching a limit can interrupt mail actions and security alerts.

Check both plans to keep costs down. If you signed up directly with Upstash, adding a payment method can move other databases in your account to paid plans too. Paid databases don’t include the free command allowance. Check [Upstash billing](https://upstash.com/docs/redis/overall/billing) first.

Your Naver account sends verification codes and alerts through SMTP. You don’t need a separate email service. AI subscription costs and access to custom connections depend on your account.

### How much of the allowance does a backlog use?

Moving 10,100 simulated messages to one folder in 101 groups of 100 used 5,460 Redis commands with manual review for every group. Approving 10,000 automatically and the last 100 manually used 2,857. That is about 1.09% or 0.57% of the monthly free commands.

The test used real Redis and simulated mail and AI. Splitting groups by destination, refreshing and other traffic increase usage. Check [the test conditions](https://github.com/chaeho95/naver-mail-mcp/blob/main/VERIFICATION.md) before planning a large job.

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
