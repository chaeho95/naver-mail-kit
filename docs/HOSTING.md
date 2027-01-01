# Deploy a personal server

[한국어](HOSTING.ko.md) | [Home](../README.en.md)

## Vercel

You need your own GitHub and Vercel accounts. Vercel supplies HTTPS. You can skip domain purchases, Cloudflare and a separate sign-in provider. First [check your AI's connector menu](CONNECT.md). Keep this guide open.

### 1. Deploy

1. Open [Deploy to Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fchaeho95%2Fnaver-mail-mcp). Check the source is `chaeho95/naver-mail-mcp` and connect GitHub.
2. Choose your own account and make a copy of the repository. Select **Private** if available. Keep the build settings and click **Deploy**.
3. Select **Continue to Dashboard**. Open the production address under **Domains** in a new tab. Switch to English and look for **Set up your server**. Bookmark this address. Preview URLs cannot sign you in.

### 2. Connect free storage

1. In your Vercel project, open **Storage → Create Database** and find **Upstash for Redis**. If missing, follow the **Install** link in [Upstash's guide](https://upstash.com/docs/redis/howto/vercelintegration).
2. Select **Free** explicitly. Create one dedicated database in a nearby region. If no free option appears, [check costs](#security) before proceeding.
3. Use **Connect Project** to select this project and **Production** only. Check for `KV_REST_API_URL` and `KV_REST_API_TOKEN` under **Settings → Environment Variables**. Leave out any extra prefix. You can leave the values hidden.

### 3. Save two setup values

1. In your server tab click **Generate setup values**. Your browser creates both values locally. Save them in a password manager before reloading or the ten-minute display timeout.
2. In Vercel open **Settings → Environment Variables → Add**. Add each value under its exact name below. Select only **Production** and enable **Secret** or **Sensitive**. Keep these values out of GitHub, AI chats and URLs.

| Name               | Purpose                                                                               |
| ------------------ | ------------------------------------------------------------------------------------- |
| `NMAIL_VAULT_KEY`  | Protects stored settings. Losing or changing it makes the existing data inaccessible. |
| `NMAIL_SETUP_CODE` | Proves you control the deployment. Use this value in the **Setup code** field.        |

3. Under **Deployments**, select **⋯ → Redeploy** next to Production. Wait for **Ready**, reopen your bookmark and [connect Naver](NAVER.en.md#naver).

If migrating from Auth0 or a fixed key, use a separate project and fresh database. Mixing old variables with the new configuration blocks authentication.

## OAuth

### Copy your MCP URL into the AI

1. [Connect Naver](NAVER.en.md#naver), then choose **My AI connections → Copy MCP URL**. The URL ends in `/api/agent-mcp`.
2. Paste it in [ChatGPT](CONNECT.md#chatgpt-web), [Claude](CONNECT.md#claude-web) or [Gemini](CONNECT.md#gemini-web). Select **OAuth**. Automatic registration (DCR) handles the Client ID and Client secret if needed. Leave manual fields empty.
3. Verify your production address, AI name and return address. **Deny** unexpected requests. Use your passkey if prompted. New connections require a sign-in within the past five minutes.
4. Select the permissions you need, click **Allow connection** and [check your folders](CONNECT.md#practice).

| Permission              | Access                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Mail access `mail:read` | Lists folders, subjects and read status, and reads plain-text excerpts of selected messages. You will not be asked for each read. |
| Requests `mail:prepare` | Off by default. Queues moves, read status changes and sends. You [approve each action](NAVER.en.md#approval).                     |

The server attempts to email you a security alert when you grant access. Delivery failure does not cancel approval. Complete consent in the same browser. Keep consent links private. The owner session lasts 15 minutes. AI access tokens last up to 15 minutes. Clients requesting refresh can stay connected up to 30 days from approval. Reconnect in your AI after expiry.

## Security

### Stay within free plans

| Service                                                 | Check                                                                                                                                                       |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby)     | Personal, non-commercial use. Check **Usage** for monthly limits including one million function invocations, CPU and data transfer.                         |
| [Upstash Redis Free](https://upstash.com/pricing/redis) | One free database, 500,000 commands a month. A single sign-in or mail request can use multiple commands. Paid databases do not include this free allowance. |
| Naver and AI                                            | Naver SMTP sends your verification email. No separate sending service is needed. AI subscription and connector availability depend on your account.         |

Keep both services on their free plans. Quotas can interrupt service. Check pricing again before upgrading. This project needs no continuously running server or background mailbox polling.

### Email security alerts

No setup or separate address is required. Notifications go only to your verified Naver address. They contain no passwords, verification or recovery codes, or sign-in links.

| Event                 | Meaning                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation complete | Both email verification and initial passkey registration succeeded. Deployment alone sends nothing.                                                     |
| Passkey replaced      | Registration of a replacement revoked prior browser sessions and AI connections.                                                                        |
| AI access granted     | The notice identifies the AI and whether you enabled requests.                                                                                          |
| Repeated failures     | Five rejected setup codes, passkey verifications, recovery codes or MCP credentials within five minutes. This does not establish that anyone signed in. |
| Reused credentials    | A used authorization code or refresh token was presented again. The server revoked that connection. Retries can also cause this.                        |

The server attempts delivery during the request that detects the event. Failure alerts have a 30-minute cooldown and replay alerts a one-minute cooldown. Each is capped at five emails per 24 hours. Access checks and revocation still run when email is limited. No security alerts go to unverified addresses.

Select **My AI connections → Pending requests → Refresh** and open **Security alerts** to see the latest eight notices from the past 24 hours. **Accepted by mail server** confirms SMTP acceptance. Spam filters, outages, storage errors and quotas can delay or prevent detection or delivery.

If activity is unfamiliar, open your bookmark and [disconnect or recover](NAVER.en.md#help). Avoid sign-in links in email.

### Protect your mail and credentials

- The app encrypts the app password, passkey public key and authorization state with AES-256-GCM before storage. Vercel holds the encryption key. Trust only your own deployment and administrators. Enable two-factor authentication on GitHub and Vercel. Keep production secrets away from previews and untrusted code.
- The app database does not archive incoming message bodies or attachments. Pending changes include message identifiers. Outgoing drafts include the address and content. Each encrypted request expires within 15 minutes. Your mail provider and AI have their own retention policies for sent mail and conversations.
- Your AI can read selected mail. Sensitive text filters are imperfect. Keep verification messages, financial details and passwords out of AI requests.
- Your server is publicly reachable. Reading mail requires authorization. Request size, concurrency, verification attempts and queue capacity are limited. Unwanted traffic can still exhaust free quotas. Monitor Vercel **Firewall** and **Usage**. [Disconnect suspicious clients](NAVER.en.md#help).

### Unexpected traffic

Inspect the affected paths in **Firewall** in your Vercel project. If using [WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), consider starting with the owner path `/api/owner` only, for example 60 requests per minute per IP. Applying this to every API can block legitimate AI traffic from shared IPs. Check [pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) first.
