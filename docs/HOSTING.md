# Host a mail server for your AI app

[한국어](HOSTING.ko.md) · **English** · [Home](../README.en.md) · [Connect your AI app](CONNECT.md) · [Advanced setup](ADVANCED.md)

**This project does not provide a hosted MCP server or a shared endpoint.** [Local apps such as Antigravity CLI](CLI.md#antigravity-cli) can connect directly on your computer. If [Gemini web](CONNECT.md#gemini-web) or another app asks for a server URL, first check [which authentication methods it supports](CONNECT.md#web).

**0.3.0-preview.6 · Personal use**. Neither option requires buying a domain or signing up for Cloudflare. GitHub Pages serves documentation only.

| Where to run it                | What you need                                                                   | Path for your AI app |
| ------------------------------ | ------------------------------------------------------------------------------- | -------------------- |
| [Your Vercel project](#vercel) | Personal Vercel account and your repository or source folder. No router changes | `/api/agent-mcp`     |
| [Your public IP](#ip)          | Static public IPv4, always-on computer and inbound TCP ports 80 and 443         | `/agent-mcp`         |

Append the path to **your own HTTPS address**. Vercel always requires manual approval on your computer. The public IP server supports [optional preapproval](ADVANCED.md#review).

## Vercel

### 1. Check costs and prerequisites

- [Vercel Hobby](https://vercel.com/docs/plans/hobby) is free for personal, noncommercial use and includes an HTTPS address. Exceeding function, CPU or transfer limits may temporarily restrict service. Check **Usage**.
- For apps that require OAuth, this setup needs a separate Auth0 account. Check [pricing](https://auth0.com/pricing) and access to [Resource Parameter Compatibility Profile](https://auth0.com/ai/docs/mcp/guides/resource-param-compatibility-profile) and **Include Issuer in Authorization Responses**. Auth0 features and AI app connector access may cost extra.
- [Install the command line](NPM.md) on your review computer and run `nmail-mcp check` to test practice mail.
- In Windows **Command Prompt**, use `nmail-mcp.cmd` and `npx.cmd`. For example, run `nmail-mcp.cmd check`.

### 2. Deploy your project

Check that **your GitHub repository** or **existing source folder** contains `package.json`, `vercel.json`, `pnpm-lock.yaml`, `api/`, `src/` and `scripts/` together. Check who can access the deployed site separately from the repository. **Never upload `.env`, `.vercel`, `.nmail-ip`, `.nmail-keys`, passwords, keys, mail or logs.**

**Option A · Import your GitHub repository**
If you do not have a repository, sign in to GitHub and open the [project repository](https://github.com/chaeho95/naver-mail-mcp). Select **Fork** at the top right, choose your account as **Owner** and select **Create fork**. Keep passwords and environment variables out of your public copy.

1. In [Vercel import](https://vercel.com/new/import), choose your repository and select **Import**. For organization-owned repositories, check [Hobby import restrictions](https://vercel.com/docs/git) first.
2. If `package.json` is at the top level, keep **Root Directory** at `./`. Set **Application Preset** to **Other** and Node.js to **24.x**. Keep the installation, build and output settings from `vercel.json`. Select **Deploy**. Changes to the production branch trigger automatic deployments.

**Option B · Deploy your existing source folder**

Open a terminal in the source folder and run these [Vercel CLI](https://vercel.com/docs/cli/deploy) commands one at a time. Choose your account, a new project and the current folder. The second command starts a production deployment.

```sh
npx vercel@latest login
npx vercel@latest deploy --prod
```

### 3. Find your address

Once the deployment is **Ready**, open **your Vercel project → Production → Domains**. Copy only the [default production hostname](https://vercel.com/docs/deployments/generated-urls) **ending in `.vercel.app`** for the project you deployed. Avoid Preview and individual deployment URLs. Never enter credentials for an address you cannot find in your project.

| Where to use it                          | What to enter                                                                                              |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Vercel environment variable `NMAIL_HOST` | Only the lowercase hostname you copied. Omit `https://`, slashes and paths.                                |
| Browser, to open the guide               | Put `https://` before the hostname. This is **your Production HTTPS address**. The root opens the guide.   |
| AI app’s MCP server URL                  | Remove any trailing `/` from your Production HTTPS address, then append **`/api/agent-mcp` exactly once**. |

### 4. Set up authentication with practice mail

Choose one method supported by [your app](CONNECT.md#web) and run its command on the **review computer**. To limit access to folders and recent subjects, omit `--write` and remove `NMAIL_REVIEW_SECRET`.

| Authentication | Practice command                      | What to configure                                                               |
| -------------- | ------------------------------------- | ------------------------------------------------------------------------------- |
| Static key     | `nmail-mcp cloud-key --write`         | The raw key appears once. Use it only in your AI app’s secure credential field. |
| Auth0 sign-in  | `nmail-mcp cloud-key --oauth --write` | Follow [Auth0 setup](CONNECT.md#oauth) to allow only yourself and listed apps.  |

1. In the Vercel project, open **Settings → Environment Variables**. Select **Production only** and enter `NMAIL_HOST` from step 3.
2. For each printed `NMAIL_` entry, enter the part before the equals sign in **Key** and the rest in **Value**. Check `NMAIL_MODE` is `demo`. Copy `NMAIL_EXPIRES` exactly. Use the lock to mark `NMAIL_REVIEW_SECRET` as **Sensitive**.
3. For a static key, store only its verification hash `NMAIL_KEY_SHA256`. For OAuth, remove that entry and set `NMAIL_AUTH=oauth`, `NMAIL_OAUTH_ISSUER`, `NMAIL_OAUTH_SUBJECT` and `NMAIL_OAUTH_CLIENT_ID`.

4. Use **Add More** for additional variables. Save and choose **Deployments → … beside the production deployment → Redeploy**. [Environment variable changes](https://vercel.com/docs/environment-variables/managing-environment-variables) apply to new deployments.

### 5. Test your address and connect

1. In a terminal, type `curl -q -i`, add **one space** and paste **your MCP server URL** from step 3. Check the hostname and path against your own project before pressing Enter. **Leave out keys and passwords.**
2. **401** and `nmail-vercel` in `WWW-Authenticate` mean the server requires authentication as expected. For a Vercel login page, check Deployment Protection. For 404 check the host and path. For 503 check Production settings and expiry.
3. Follow [your app’s guide](CONNECT.md#web) to enter the same MCP URL for **Streamable HTTP**. For a static key, set `Authorization` to `Bearer`, one space and the raw key. Enter just the key if the app adds the prefix. For OAuth, sign in with your own Auth0 account.
4. Ask your AI to “Use `list_folders` to show only mode and folder names.” Look for `demo` and `INBOX`. Read-only access has two tools. With `--write` there are seven.

**In practice mode only**, if you used `--write`, ask the AI to “Use `prepare_send` to draft an email to friend@example.org with Practice as both subject and body.” The result `requires_local_import` means nothing has been sent.

1. On the same computer and OS account that generated the key, run `nmail-mcp receive --lang en`. Paste only the returned `code` at the prompt.
2. Once you see a request ID, run `nmail-mcp start --lang en` in a terminal. Choose **Open practice mailbox**, then **Review requests and undo**. Select the request. Choose **Discard request** or open **Review details** and enter the four digits yourself. Practice changes stay on this computer.

**You have 15 minutes total from code issuance to approval.** The single-use code and local queue use AES-256-GCM authenticated encryption to detect tampering. Keep the code private. Unexpired requests survive restarts. Importing or restarting does not extend the deadline. Vercel cannot execute an action automatically, even with local preapproval rules.

### 6. Switch accounts or shut down

**Only proceed if you accept storing a Naver app password on Vercel.** Follow [Naver setup](NAVER.en.md) and link your account using **Connect Naver Mail** in the mail program. Add `--naver` to your step 4 command and replace the settings with the new values. Set `NMAIL_LOGIN` to the username before `@naver.com` and `NMAIL_APP_PASSWORD` to your dedicated app password. Mark both as **Sensitive**.

Redeploy, reconnect and verify `naver` in the result. Import live requests with `nmail-mcp receive --naver --lang en` and review in the mail program. Choose **Open my Naver Mail**, then **Review requests and undo**. You cannot undo a send.

- **To renew**, regenerate the values, replace them together and redeploy. Settings last up to 30 days.
- [To pause](https://vercel.com/docs/projects/managing-projects), select **Settings → General → Pause Project**.
- **To retire the server**, disconnect the app, block access to old deployments and revoke credentials and the dedicated app password. Discard pending requests separately. `nmail-mcp revoke` applies only to the IP server.

## IP

Choose this option if you control a static public IPv4 and your AI app accepts numeric addresses and static keys. Certificates are free. Your connection, static IP and server may cost extra. If your provider blocks inbound ports or uses shared addresses, check [Vercel](#vercel).

1. Follow [Advanced setup, sections 1 and 3](ADVANCED.md) to prepare the command line. Reserve the server’s local network address. Configure your router and firewall for external **TCP 80 → server 28080** and **TCP 443 → server 28443**. Stop if these conflict with an existing web server. Keep management ports private.
2. Replace `YOUR_PUBLIC_IPV4` below with your public IPv4 in digits and dots. Run one line at a time. `doctor` checks only the address format and local ports. Fix any errors before running `up`.

**Windows Command Prompt**

```cmd
set "PUBLIC_IP=YOUR_PUBLIC_IPV4"
nmail-mcp.cmd doctor --ip "%PUBLIC_IP%"
nmail-mcp.cmd up --write --ip "%PUBLIC_IP%"
```

**Mac · Linux**

```sh
PUBLIC_IP='YOUR_PUBLIC_IPV4'
nmail-mcp doctor --ip "$PUBLIC_IP"
nmail-mcp up --write --ip "$PUBLIC_IP"
```

3. Continue only if you accept the [Let’s Encrypt terms](https://letsencrypt.org/repository/) and public disclosure of your IP. The server tries staging first, then obtains the live certificate. Save the key securely when it appears once and leave the server running.
4. On a computer using a different internet connection, use the first line to set the same address. Run `nmail-mcp.cmd probe --ip "%PUBLIC_IP%"` on Windows or `nmail-mcp probe --ip "$PUBLIC_IP"` on Mac and Linux. Check for an unauthenticated 401 and compare the certificate fingerprint with the one on the server.
5. In the AI app, put `https://` before your public IPv4 and append **`/agent-mcp`**. This path **omits `/api`**. Enter the Bearer key and confirm `demo` with `list_folders`. For `pending_owner_approval`, open another terminal on the server computer and run `nmail-mcp start --lang en`. Choose **Open practice mailbox**, then **Review requests and undo** within 15 minutes of request creation.
6. [IP certificates](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability) last 160 hours. The server starts renewal halfway through. Renewals also need [external port 80](https://letsencrypt.org/docs/challenge-types/). The server stops if the certificate expires. See [Advanced setup, section 3](ADVANCED.md) for live mail and replacing the 30-day key.

**Preapproval on a public IP server** covers all write-enabled sessions for that account. It requires both an [exact rule under Set AI auto-approval rules](ADVANCED.md#review) and an AI request with `autoApprove: true`. An `auto_executed` action has already run. The duplicate check covers 15 minutes. If the outcome is unclear, do not retry.

**To stop**, press **Ctrl+C** in the server window and run `nmail-mcp revoke` to invalidate the practice key. Use `nmail-mcp revoke --naver` for a live key. Disconnect the AI app, remove the port forwarding rules you added and discard pending requests.
