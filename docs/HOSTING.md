# Connect your AI to a web server you own

**English** | [Home](../README.en.md) | [Guides](README.md) | [Choose your AI](CONNECT.md)

**This project does not provide a hosted MCP server or a shared endpoint.** Deploy to your Vercel account to get an HTTPS address. GitHub Pages hosts the guide only.

## Vercel

### 1. Create a server in your account

**With OAuth, you can check practice folders and recent subjects in your browser.** No software installation or domain purchase is required. First check whether [ChatGPT](CONNECT.md#chatgpt-web), [Claude](CONNECT.md#claude-web) or [Gemini](CONNECT.md#gemini-web) lets you add a custom connection.

1. Open [Deploy to my Vercel account](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fchaeho95%2Fnaver-mail-mcp) and sign in. Connect GitHub and create a copy of the repository in your account. Choose **Private** if available.
2. Name your project, keep the default build settings and choose **Deploy**. Leave passwords and keys out of this step.
3. When the deployment is **Ready**, go to **Production → Domains** in your project. Open your default domain ending in `.vercel.app`. Avoid Preview and individual deployment URLs.

[Vercel Hobby](https://vercel.com/docs/plans/hobby) is free for personal, noncommercial use and has usage limits. Your AI app and [Auth0](https://auth0.com/pricing) may charge for some features.

### 2. Copy your server address

Open the **Vercel** guide on the site you just deployed and copy the MCP URL. If the copy button is missing, build it as follows.

| Where to enter it                                 | What to use                                                                                          |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `NMAIL_HOST` in Vercel                            | Your lowercase default domain only. Omit `https://` and the path.                                    |
| MCP server URL in your AI and Identifier in Auth0 | Put `https://` before your default domain and append `/api/agent-mcp` once. Omit the trailing slash. |

**Next, set up authentication.** The server rejects requests until you configure it. Choose one option.

- [Sign in with OAuth](#oauth) — For ChatGPT, Claude or Gemini. Requires an Auth0 account.
- [Use a fixed key with Claude](#bearer) — If Claude offers **API key**, you can skip Auth0.

### Optional helper for issuing keys or reviewing changes

**Skip this step if you only want to check folders and recent subjects with OAuth.** You need the helper to issue a Claude key, open message bodies or request moves, read status changes and sends. [Review changes yourself](NAVER.en.md#approval) within 15 minutes.

Install [Node.js LTS](https://nodejs.org/en/download) on a personal computer. Run the command below once in **Command Prompt** on Windows or **Terminal** on Mac or Linux. Skip installation if you already have `nmail-mcp`.

```sh
npm install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/naver-mail-mcp.tgz
```

## OAuth

### 1. Register your server and account in Auth0

Have your [Vercel MCP server URL](#vercel) ready. Checking practice folders and recent subjects requires no Naver account or software installation.

1. In the [Auth0 Dashboard](https://manage.auth0.com/), create or select a personal workspace called a tenant. Go to **Applications → APIs → Create API**. Name your API, paste the full MCP server URL into **Identifier** and choose **RS256**.
2. In the API’s **Permissions**, add `mail:read`.
3. In the tenant’s **Settings → Advanced → Settings**, enable both [Resource Parameter Compatibility Profile and Include Issuer in Authorization Responses](https://auth0.com/ai/docs/mcp/guides/resource-param-compatibility-profile).
4. In **User Management → Users**, create or select the account you will use to sign in. Copy the full **User ID**. Do not substitute an email address or Naver ID. If role-based access control is enabled, grant your user the permission above.

### 2. Allow your AI to sign in

1. In **Applications → Applications → Create Application**, create one **Regular Web Applications** client per AI service. Use **Authorization Code** and **PKCE (S256)**.
2. Copy **Client ID** and **Client Secret** from the application’s **Settings** into the corresponding AI’s OAuth fields. **Keep the Client Secret out of Vercel and chat.**
3. Follow the [ChatGPT](CONNECT.md#chatgpt-web), [Claude](CONNECT.md#claude-web) or [Gemini](CONNECT.md#gemini-web) instructions to find the **Redirect URI** used after sign-in. Save only that exact address in Auth0’s **Allowed Callback URLs** for this client. Stop if you cannot confirm it. Never use a guessed address, a wildcard or the MCP server URL.

### 3. Save the sign-in settings in Vercel

Open **Settings → Environment Variables** in your project. Select **Production only**. Add one row per setting below. Delete any previous `NMAIL_KEY_SHA256` and `NMAIL_REVIEW_SECRET` entries entirely.

| Key                     | Value                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `NMAIL_MODE`            | `demo`                                                                                         |
| `NMAIL_AUTH`            | `oauth`                                                                                        |
| `NMAIL_HOST`            | Your default domain only                                                                       |
| `NMAIL_EXPIRES`         | The complete UTC timestamp 29 days from now, copied from the OAuth guide on your deployed site |
| `NMAIL_OAUTH_ISSUER`    | Your Auth0 application’s **Settings → Domain** with `https://` before it and `/` at the end    |
| `NMAIL_OAUTH_SUBJECT`   | Your complete Auth0 **User ID**                                                                |
| `NMAIL_OAUTH_CLIENT_ID` | Your Auth0 application’s **Client ID**. Separate multiple IDs with commas.                     |

Save, then open **Deployments → …** beside your production deployment and select **Redeploy**. When it is **Ready**, return to your AI and sign in with your own Auth0 account. Start a new chat and ask “Call `list_folders` and show the mode and folder names.” Look for **`demo` and `INBOX`**. [Troubleshooting](NAVER.en.md#help)

### Optional access to practice message bodies and change requests

Install the [helper](#vercel) and run the following command on the computer where you will review changes. Add `mail:prepare` to your Auth0 API and grant your account both `mail:read` and `mail:prepare`.

```sh
nmail-mcp cloud-key --oauth --write
```

Apply all four printed settings together in the same Vercel project’s **Production** environment. Save `NMAIL_REVIEW_SECRET` as a **Secret** (formerly **Sensitive**). **Use the expiry printed by this same command.** Replacing it with the guide’s 29-day timestamp breaks approval. Redeploy and sign in again.

Settings last up to 30 days. Generating a new review secret invalidates earlier transfer codes. [Review changes](NAVER.en.md#approval) | [Connect real Naver Mail](NAVER.en.md#naver)

## Bearer

### 1. Generate a key for your mail server

Use the helper to create a key for your own server. You do not need an Anthropic API key.

Set up [your server and helper](#vercel) first. Use this method only if Claude offers **API key**. Run just one command.

- To check folders and recent subjects, run `nmail-mcp cloud-key`.
- To also open messages and request moves, read status changes and sends, run `nmail-mcp cloud-key --write`.

The last line shows your **original Bearer key once**. Enter it **only in Claude’s API key field**. Finish setup before closing your terminal. Keep the key out of chats, URLs, repositories and Vercel. Never share this connection.

### 2. Save the verification value in Vercel

1. In your project, go to **Settings → Environment Variables** and select **Production only**. If switching from OAuth, delete `NMAIL_AUTH` and all entries beginning with `NMAIL_OAUTH_`.
2. Enter only your default domain in `NMAIL_HOST`. Save `NMAIL_MODE`, `NMAIL_KEY_SHA256` and `NMAIL_EXPIRES` from the same command. Use the text before the equals sign as **Key** and the text after it as **Value**.
3. If you used `--write`, also save `NMAIL_REVIEW_SECRET` from that run as a **Secret** (formerly **Sensitive**). Delete this entry for folder and subject access only.
4. Open **Deployments → …** beside your production deployment. Choose **Redeploy** and wait for **Ready**.

### 3. Check the connection in Claude

Paste your MCP server URL into the [Claude connector](CONNECT.md#claude-web). Choose **API key → Send as → Authorization: Bearer** and paste the original key alone. Claude adds the prefix. In a new chat, ask “Call `list_folders` and show the mode and folder names.” Check for **`demo` and `INBOX`**.

Keys last up to 30 days. To renew or replace a lost key, generate fresh settings, replace the full set, redeploy and update Claude’s key. [Review changes](NAVER.en.md#approval) | [Connect real Naver Mail](NAVER.en.md#naver) | [Troubleshooting](NAVER.en.md#help)
