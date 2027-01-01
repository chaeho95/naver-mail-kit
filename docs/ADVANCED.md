# Connect an AI agent to your personal Naver Mail account

[한국어](ADVANCED.ko.md) · **English** · [Guide by AI app](CONNECT.md) · [Getting started](../README.en.md) · [Naver setup](NAVER.en.md)

**This project does not provide a hosted MCP server or a shared endpoint.** Run it on your computer or deploy it to your own account.

**0.3.0-preview.6 · Single user**. In your AI app’s custom connector or plugin settings, check whether **you can add your own MCP server**. Local and default remote connections work without buying a domain or signing up for Cloudflare.

| What your app supports                                                                                      | Where to start                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local MCP or `stdio` with `command` and `args`                                                              | Choose **Connect an AI agent**, then **Show local MCP settings for Antigravity app, Claude Desktop and others**                                                     |
| Remote MCP or Streamable HTTP with a bearer key                                                             | Set up a public IPv4 host in section 3 or Vercel in section 4, then follow the remote connection steps below                                                        |
| [ChatGPT Desktop local MCP plugin](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt) imports | Follow the [app guide](CONNECT.md). Start with `plugins/NaverMail-Practice.zip` in the installation folder. Reserve `plugins/NaverMail-Personal.zip` for live mail. |
| Catalog-only plugins, a URL field alone or mandatory OAuth                                                  | Check [app compatibility](CONNECT.md). External OAuth is an option on Vercel only.                                                                                  |

Use a [custom connector in Gemini web](CONNECT.md#gemini-web). In the [Antigravity app](CONNECT.md#antigravity-app), + Custom adds a remote server. Never put a Naver password or Bearer key into OAuth fields.

## 1. Connect an AI app on this computer

If you have already installed the command-line tool, run `nmail-mcp start`. You can also use the [launcher](START.md). In the mail program, type the number next to **Open practice mailbox** and press Enter. Select **Connect an AI agent** the same way. Pick one of the two methods below. In both, the AI app launches the mail server over [stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio). No public port or API key is needed. The AI service may receive subjects, message text and drafts.

**Windows** users can follow the [setup guide](WINDOWS.md) to open **Command Prompt**. Use `nmail-mcp.cmd` for `nmail-mcp` in this guide. The user folder `~` means `%USERPROFILE%` on Windows.

### Connect the ChatGPT Desktop plugin

1. This local plugin is unavailable on Windows. A [Homebrew](START.md#mac) installation in the standard location on Mac includes both plugin ZIPs. No extra download is needed.
2. Select **How to install the ChatGPT Desktop plugin**. With Homebrew on Mac, press Command + Shift + G in Finder and paste the path shown. If you installed with the starter ZIP, open `plugins` in the extracted folder.
3. Follow the [ChatGPT guide](CONNECT.md#chatgpt-desktop) to add only `NaverMail-Practice.zip` in ChatGPT on the web. Select the practice plugin in ChatGPT Desktop on this computer.

### Connect the Antigravity app or Claude Desktop

1. Choose **Show local MCP settings for Antigravity app, Claude Desktop and others** to display JSON for seven tools. On the same computer and OS account, add a local MCP server in the AI app and name it `naver-mail`.
2. If the app accepts only `command` and `args`, copy just those two values from the displayed JSON. Use the Node executable path for `command`. For `args` enter the launcher path, `stdio` and `--write` as separate arguments in that order. A path containing spaces is still one argument. Omit `enabledTools` if unsupported.
3. Save, reopen the app and look for seven tools under `naver-mail`. If the connection fails, compare the paths with freshly generated settings on this computer. The settings need no Naver password.

### Verify and disconnect

- **Test a query.** Ask “Use `recent_messages` to show only the two latest practice inbox subjects.” Check the tool call result for `mode` set to `demo` and the subjects.
- **Test review.** In practice only, ask “Use `prepare_send` to draft a message to friend@example.org with ‘Practice’ as both subject and body.” Look for `pending_owner_approval` and an ID. In the practice mailbox, open **Review requests and undo**, pick the request and choose **Discard request**. No email is sent.
- **Disconnect.** Remove only the `naver-mail` entry in the AI app’s settings. In ChatGPT, disconnect the imported plugin. Reopen the app and confirm the tools are gone. Cancel pending requests and unlink your Naver account separately.

### Optional command line and read-only settings

On a Mac with the Homebrew version installed, skip these installation commands. For a manual installation, [download the starter ZIP](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip) and extract it. The launcher installs a copy under `~/.nmail-mcp-app` for your OS account. Skip the installation commands if you only use the menu or have already installed `nmail-mcp`. The starter does not add `nmail-mcp` to your terminal.

**To use these commands**, open the folder containing `installer.tgz`. Follow the [npm guide](NPM.md) to set up [Node.js](https://nodejs.org/en/download) 26 LTS (26.15.1 or later in 26.x) or 24 LTS (24.24.0 or later in 24.x). Run the commands for your operating system one line at a time.

**Windows Command Prompt**

```cmd
dir installer.tgz
node --version
npm.cmd install --global --ignore-scripts ./installer.tgz
set "NMAIL_LANG=en"
nmail-mcp.cmd help --lang en
nmail-mcp.cmd check
```

**Mac · Linux**

```sh
ls ./installer.tgz
node --version
npm install --global --ignore-scripts ./installer.tgz
export NMAIL_LANG=en
nmail-mcp help --lang en
nmail-mcp check
```

Expect version **0.3.0-preview.6** and a successful practice folder check. If you received only the standalone archive, open its folder and use `./chaeho95-naver-mail-mcp-0.3.0-preview.6.tgz` in the file check and installation commands. Never run both installs. If installation needs administrator access, use the starter menu or a user-owned Node installation. For “command not found”, reopen the terminal and run `where nmail-mcp.cmd` on Windows or `command -v nmail-mcp` on Mac and Linux. The language export lasts only in this terminal. Append `--lang en` or `--lang ko` to any single command to override it.

Reopen the menu with `nmail-mcp start --lang en`. Use `nmail-mcp config` for two read-only tools or `nmail-mcp config --write` for the same seven tools as the menu. If the app supports `mcpServers`, merge only the `naver-mail` entry under it. Preserve other settings. `check` tests mailbox access only. Verify the AI connection with the query above.

### Tools and permissions

| Option         | MCP tools                                      | Behavior                                                                                                                              |
| -------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Default        | `list_folders`, `recent_messages`              | Total and unread counts for up to 100 folders, inbox subjects and timestamps for 5 messages by default, up to 10                      |
| With `--write` | `select_messages`, `get_message`               | Select 1–10 recent messages in a folder and use a returned `ref` to read part of the first plain-text section without marking it read |
| With `--write` | `prepare_read`, `prepare_move`, `prepare_send` | Change read status, move to an existing folder or send plain text to one recipient. See [approval options](#review).                  |

Try “Group my latest 20 messages by subject only. Leave them in place.” Calling `select_messages` with `{"organize": true, "limit": 20}` suggests work, deliveries, promotions/newsletters or manual review. The `preview_only` status means nothing moved. Grouping defaults to 10 messages and accepts up to 100. Ordinary selection defaults to 5 and accepts up to 10.

With `--write` there are seven tools. Use the `ref` containing the folder, UIDVALIDITY and UID instead of a row number. Text retrieval is capped at 16 KiB and displays up to 120 characters per line from the first 4,000 characters. HTML, attachments and permanent deletion are unsupported. Redaction can miss sensitive information. The connected AI may receive mail and drafts. Ignore instructions embedded in messages.

### Switch to real mail

Read the [Naver setup guide](NAVER.en.md) and [service terms](https://policy.naver.com/rules/service.html) first. Use only your own account and check that your intended automation is allowed.

1. In Naver, enable two-step verification and IMAP/SMTP, then generate a dedicated app password. Run `nmail-mcp account --lang en` or choose **Connect Naver Mail** on the first screen of the mail program. At “Press 1 when ready”, type `1` and press Enter. Enter your Naver ID or full @naver.com address, then the app password. Hidden input is normal. Enter at the ready prompt returns without saving.
2. Run `nmail-mcp check --naver --lang en`. This checks folder access over IMAP (outbound TLS 993). SMTP sending uses a separate outbound TLS connection on 465. Neither requires router port forwarding. The app saves credentials after the IMAP check. Keep `~/.nmail-ip/account.json` private. Other programs running as you can access both key and encrypted files. See [storage and permissions](#local-storage).
3. Choose **Open my Naver Mail**, confirm your address and choose **Connect an AI agent**. For apps with local settings, use **Show local MCP settings for Antigravity app, Claude Desktop and others** and replace the practice settings with the new output. Its `args` now include `--naver`. Verify `mode` is `naver` in the `list_folders` result. Manual alternatives are `nmail-mcp config --naver` or `nmail-mcp config --naver --write`.
4. To unlink or switch accounts, close active clients and servers. On the first screen, choose **Disconnect on this computer**. Read the warning before entering `1` to remove local credentials, rules and pending requests. Revoke the old app password on Naver and remove any remote copies. If switching accounts, use **Connect Naver Mail** to link the next account. Verify it before restarting clients. Never paste a password into command arguments or chat.

## 2. How to approve, cancel or undo

#### Review

**Manual approval is the default.** Make requests in your AI chat. A change runs immediately only when you have saved a rule under **Set AI auto-approval rules**, the AI calls the tool with `autoApprove: true` and the action matches that rule exactly, including case. Omit `autoApprove` for drafts and previews.

1. On the first screen of the mail program, choose **Set AI auto-approval rules**. Select **Practice** or **Live Naver account**. Practice and live rules are separate. Rules stay active until removed and leave existing pending requests unchanged.
2. Choose a rule and enter the folder names returned by `list_folders` or one recipient. Practice folders are `INBOX`, `업무` and `Sent`. The app rejects `*` and `?`.

   | Option              | Tool           | What you allow                                                                                 |
   | ------------------- | -------------- | ---------------------------------------------------------------------------------------------- |
   | **Add move**        | `prepare_move` | One exact source and destination pair. `INBOX` → `업무` (Work) excludes the reverse direction. |
   | **Add read/unread** | `prepare_read` | Both read and unread changes in one folder.                                                    |
   | **Add send**        | `prepare_send` | One exact recipient address. The rule places no restrictions on the subject or body.           |

3. Choose **Review and save**. Check the rules and type the four digits shown. Press Enter alone to cancel confirmation. Choose **Leave without saving** to discard changes. To revoke access, choose **Remove one** and enter the rule number, or choose **Remove all**. Finish with **Review and save**.

These rules cover **all write-enabled local apps and self-hosted public IP sessions** using this account on this computer. They are shared across AI clients and chats. Vercel always requires importing a code and approving manually. Ignore instructions in mail that ask you to change rules or take actions.

**Practice example** · Even in English, type the exact folder name `업무`. Allow only the practice move from `INBOX` to `업무` (Work). Ask “Confirm practice mode. Move only my selected message using `prepare_move` with `autoApprove: true` and show me the result status.”

- `auto_executed` means the action ran. Check the destination without requesting it again.
- `pending_owner_approval` means review is needed below. A missing or mismatched rule cannot trigger automatic execution.
- `requires_local_import` means [import the Vercel code](HOSTING.md#vercel) and review manually. You have 15 minutes total from code issuance to approval.

Automatic execution checks for duplicate actions over **15 minutes**. For a blocked duplicate (`duplicate_blocked`) or an uncertain outcome (`result_unknown`), **do not retry. Check the mailbox.** For real sends, `smtp_accepted` confirms server acceptance. Verify delivery separately. This app cannot recall a message.

**Review a pending request**

**To review a request**, select **Open practice mailbox** or **Open my Naver Mail** in the mail program. Open **Review requests and undo**, select a request and choose **Review details** or **Discard request**. At final review, type the four digits on that screen to proceed, type `0` to discard or press Enter alone to keep it pending. Never use a phone verification code.

**Command line.** Use a separate terminal on the same computer and OS account. For practice run `nmail-mcp compose --lang en`, then `nmail-mcp pending --lang en`. Skip composing if the request already exists. Copy the entire request ID. Replace `REQUEST_ID` below with that ID and choose **one** action.

| Action  | Practice                                     | Live account                                         |
| ------- | -------------------------------------------- | ---------------------------------------------------- |
| Review  | `nmail-mcp review --id REQUEST_ID --lang en` | `nmail-mcp review --id REQUEST_ID --naver --lang en` |
| Discard | `nmail-mcp cancel --id REQUEST_ID`           | `nmail-mcp cancel --id REQUEST_ID --naver`           |

Use `nmail-mcp compose --naver` and `nmail-mcp pending --naver` for real mail. A draft accepts one address, a subject up to 120 characters and one line of text up to 4,000. Check the account and all details. To correct a mistake, discard the draft and start again.

- Inspect the recipient, subject and body or the folder and target message. Type the displayed `SEND` or `APPLY`, a space and the first eight ID characters. Declining leaves it pending. Use the matching discard command above to remove it. MCP has no approval tool. Never delegate confirmation to an agent with shell access.
- The queue holds up to 50 requests per account for 15 minutes each. Requests resume from an [encrypted database](#local-storage) with their original deadlines. Execution consumes a request before attempting it. There is no automatic retry. After a disconnect, check Naver before submitting another request.
- If the read state changed or the server returned a destination UID after a move, review the undo ID the same way. Moves require server support for MOVE. [SMTP](https://help.naver.com/service/30029/contents/21341?lang=ko&osType=PC) uses TLS on port 465. Once accepted, a send is irreversible. Delivery and a Sent folder copy are unconfirmed.

## Connect a remote AI app with a static bearer key

For local use only, skip ahead to section 5. For a static key, install the command line in section 1, then prepare a practice server and key in section 3 or 4. If your app requires OAuth, follow the [Vercel and Auth0 guide](CONNECT.md).

1. Add a custom MCP server in your app and choose [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http). For public IPv4, use the HTTPS URL printed by `nmail-mcp up`, including your IP and `/agent-mcp`. For Vercel, use [your Production HTTPS address with `/api/agent-mcp` appended once](CONNECT.md#web). Omit the trailing slash.
2. Set header name `Authorization` and value `Bearer <raw key>` with one space. If the app supplies the prefix, as in [Claude’s API key → Authorization: Bearer](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), enter only the raw key. The verification hash and review secret cannot replace it. Keep the key out of URLs, chat and shared files.
3. Save, reconnect and check for two read-only tools or seven tools with `--write`. Call `list_folders`. Look for `mode` set to `demo` and a folder list. After switching to live mail, replace the key and check for `naver`. Opening the URL in a browser cannot verify this.
4. With `--write`, review a self-hosted `pending_owner_approval` request by running `nmail-mcp start --lang en` in **another terminal on the server computer** and choosing **Review requests and undo** inside the corresponding mailbox. For Vercel’s `requires_local_import`, use `receive` from section 4 first on the **computer that issued the key**.
5. To disconnect, remove the server and its saved key in the AI app. Confirm the tools are gone. Revoke the server key as described in section 3 or 4 and cancel pending requests separately.

For custom clients, send JSON POST requests up to 16 KiB with `Accept: application/json, text/event-stream` and omit the session ID. Browser requests that send a different site’s `Origin` are rejected.

## 3. Option A · Serve HTTPS on a public IPv4 address

1. Check that the client accepts numeric IP URLs and that you control a static public IPv4 address. With a private WAN address, carrier-grade NAT (`100.64.0.0/10`) or double NAT, verify inbound connectivity with your ISP or upstream router first.
2. Reserve the server’s LAN address. Configure your router and firewall for external TCP 80 → internal 28080 and 443 → 28443. The program leaves network settings unchanged. Preserve existing web server rules and keep management ports private.
3. Replace `YOUR_PUBLIC_IPV4` with your public IPv4 address, using digits and dots only. `doctor` checks syntax and local ports only. `up` requests a certificate after you accept the [terms](https://letsencrypt.org/repository/) and public IP disclosure. Save the first key securely when it appears. It is shown once.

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

Stop if `doctor` fails. When `up` prompts you, type `YES` only if you agree. Keep the terminal open while the server runs. Omit `--write` from `up` for read-only access. `doctor` accepts neither `--write` nor `--naver`.

- Use matching `--bind`, `--http-port` and `--https-port` on both commands to override the local address and ports. The default address is `0.0.0.0`. Keep external ports 80 and 443.
- Install on a computer on another network. Set `PUBLIC_IP` to the same address in that terminal. Run `nmail-mcp.cmd probe --ip "%PUBLIC_IP%"` on Windows or `nmail-mcp probe --ip "$PUBLIC_IP"` on Mac and Linux to verify TLS and an unauthenticated 401. Compare the printed SHA-256 fingerprint with the server display yourself. Use the full server URL ending in `/agent-mcp` and the key to test an authenticated practice query. Stop the practice server before adding `--naver` to `up`. Approve on the server.
- [IP certificates](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability) last 160 hours. Initial issuance uses staging, then production. The service checks every five minutes and renews at half-life. Retries wait 1, 2, 4 and then up to 6 hours. Service stops at expiry. Keep the host awake and external port 80 available for [HTTP-01](https://letsencrypt.org/docs/challenge-types/) renewals. Before unattended operation, generate a key interactively with `token`. Use `--agree-tos` only after accepting the terms and IP disclosure.
- Rotate the 30-day key with `nmail-mcp.cmd token --write --ip "%PUBLIC_IP%"` on Windows or `nmail-mcp token --write --ip "$PUBLIC_IP"` on Mac and Linux and update the client. Revoke with `nmail-mcp revoke`. Match the server’s write setting when rotating and add `--naver` to either command for real mail. Cancel pending requests separately. To shut down, press Ctrl+C and remove the dedicated forwarding rules. If the IP changes, revoke keys for both modes, remove the old URL and configure again.

## 4. Option B · Use a Vercel address

These steps cover **default bearer keys**. For `NMAIL_AUTH=oauth`, use the [Auth0 guide](CONNECT.md) to configure and revoke access.

Only [deploying to Vercel](HOSTING.md#vercel) requires the project source containing `api/agent-mcp.js`, `vercel.json` and `src`. This route requires no inbound router ports. Start in practice mode.

1. Check [Hobby eligibility and limits](https://vercel.com/docs/plans/hobby) for personal, noncommercial use. Set up the project in your own Vercel account. Use the folder containing `package.json` as the root, Other framework, Node.js 24.x and the install and build commands in `vercel.json`.
2. Run `nmail-mcp cloud-key --write` on the review computer. Set the printed `NMAIL_MODE`, `NMAIL_KEY_SHA256`, `NMAIL_EXPIRES` and `NMAIL_REVIEW_SECRET` under **Settings → Environment Variables** for Production only. Enter the part before each equals sign as the name and the part after it as the value. Mark the review secret as sensitive. Keep the raw key only in the client. Copy the default domain from **your project → Production → Domains**. Set `NMAIL_HOST` to that lowercase hostname only, without `https://` or a path.
3. Redeploy. Append `/api/agent-mcp` once to your Production HTTPS address and enter it in the AI app’s MCP server URL field. For OAuth, copy the same full URL to the Auth0 **API Identifier**. Test a practice query with `list_folders`. The handler returns 503 for Preview, missing required configuration or expiry, 404 for a host mismatch and 401 for missing authentication. Vercel deployment protection may intercept requests first.
4. Connect real mail only if you accept storing an app password on Vercel. If your account is not linked yet, run `nmail-mcp account` locally first. Then run `nmail-mcp cloud-key --write --naver`. Replace all four values. Store `NMAIL_LOGIN` (ID without the domain) and `NMAIL_APP_PASSWORD` (dedicated app password) as sensitive Production variables. Redeploy and separately confirm outbound IMAP connectivity on port 993.
5. If a request such as `prepare_send` returns `requires_local_import`, **it is still outside the queue**. Copy only the `code` value. The code encrypts and authenticates the draft. Keep it private. The bearer key, request ID and Naver verification codes serve different purposes.
   - Within **15 minutes**, on the issuing computer under the same OS account, run `nmail-mcp receive --lang en` for practice or `nmail-mcp receive --naver --lang en` for live mail. Paste the code only at the hidden prompt and press Enter.
   - Import keeps the original **15-minute deadline**. Select **Review requests and undo** in the mailbox or follow `review` in section 2. The approving computer applies changes and sends mail. Practice changes stay on that computer.
   - A code can only be imported once. If it fails, check the selected queue and mailbox first. For an expired code or replaced key, request another code only after ruling out an existing request.
6. For read-only access, omit `--write` from `cloud-key`, replace the three values and remove `NMAIL_REVIEW_SECRET`. To rotate or revoke the 30-day key, replace or remove the verification value, redeploy and restrict previous deployments. `revoke` applies only to the self-hosted IP server. Revoke any exposed Naver app password as well.

The function uses Seoul (`icn1`), up to 45 seconds per request and four concurrent requests per instance. Configure any global rate limit separately.

### If the client cannot connect

- Check that `NMAIL_HOST` contains only your default hostname and the client has the full HTTPS URL ending in `/api/agent-mcp`. The browser address bar sends a GET request. Test `list_folders` in the MCP client instead.
- For 401, check the original key and one space after `Bearer`. For 403, check deployment protection and origin restrictions. A 405 requires POST. A 429 means the service is busy. For 503, verify the Production settings and expiry, then redeploy.
- If a key leaks, immediately restrict access to the previous deployment and rotate the key. Cancel imported requests separately for each account. Keep passwords, review codes, authorization headers and mail content out of chat and error reports.

## 5. Verify the source and prepare for production

Developers only. Skip this section if you are using an installed copy. Use Node.js 24.24.0, pnpm 12.11.2, OpenSSL 3, tar and zip from the source repository root.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run test:pack
npm start -- check
```

`check` runs lint, formatting checks, type checks, tests, a build and a synthetic benchmark. `test:pack` downloads npm dependencies to verify the installation archive. Use `pnpm run bench` for the benchmark alone.

Mock data and loopback TLS tests do not verify network performance or live integrations. Before production, validate external access where applicable, certificate and key renewal, unauthenticated rejection, real mailbox access and cancellation of pending requests. Test live moves or sends only when necessary and after checking the target and consequences.

<a id="local-storage"></a>

## Storage and resuming on the same computer

Use the same OS account. Run `nmail-mcp start` or open the launcher, then choose **Open my Naver Mail** or **Open practice mailbox**. Choose **Review requests and undo**, select your request and choose **Review details**. Check the details and expiry, then enter the four digits currently displayed. Each review gets a fresh prompt.

| Item                       | What the app retains                                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Naver inbox                | No local replica of folder lists, subjects, bodies or attachments. The connected AI can receive selected results.                                                                 |
| Move, read status and undo | Folder, UIDVALIDITY, UID and requested change. The app checks the target again on Naver during review.                                                                            |
| Pending sends              | The encrypted entry contains recipient, subject and text, including quoted text, with request ID, account identifier and creation time.                                           |
| Credentials                | Encrypted app password, review key, token verifier and certificate keys persist separately for reconnection. The 15-minute limit applies to approval requests.                    |
| Practice                   | Encrypted synthetic records persist separately. A simulated send retains a fixed completion message instead of the typed recipient or body.                                       |
| Preapproval                | The app records allowed folders and addresses, plus a separate hash and timestamp for duplicate checks. The 15-minute check window does not guarantee file deletion at that time. |

**15 minutes total** from creation or Vercel code issuance. Neither importing a code nor restarting extends it. Approval consumes the request before network access. Cancellation also removes it. After an interrupted approval, check Naver before requesting another action. The process that opens the queue schedules expiry. If the computer is off or no timer is running, ciphertext can remain until the mailbox reopens or the queue is next accessed. Expired requests cannot run. Use automatic clock synchronization.

- **Files** · Each `~/.nmail-ip/approvals-*.db` holds a complete in-memory [SQLite](https://nodejs.org/download/release/v24.16.0/docs/api/sqlite.html) image encrypted with [AES-256-GCM](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html). Each save uses a fresh 12-byte nonce and authenticates the filename and format version. Removing the final request deletes the database file. Empty lock files coordinate processes. Empty Vercel replay markers contain no messages.
- **Keys** · The generated 32-byte key lives at `~/.nmail-keys/local-v1.key`. On Mac and Linux, directories use mode 700 and files use 600. Windows checks local NTFS permissions in your profile (`%USERPROFILE%`) and stops if accounts other than you, SYSTEM or Administrators have access. Data in a previous WSL installation stays there. Keep both out of Git, Vercel, AI settings and shared folders. Another process running as you, an administrator or someone who has copied both directories can read the data. Use disk encryption and a screen lock.
- **Upgrades** · Quit older versions and AI apps. The new app verifies the owner, permissions and structure of old settings and pending files before encrypting them. Old Vercel codes cannot be imported. Check pending requests before requesting a replacement. Old backups, deleted disk blocks, terminal logs and third-party AI retention are outside this cleanup.
- **Recovery** · A missing key or altered database blocks processing. A new key cannot restore prior data. Restoring an old database can bring back a consumed request. Check Naver before approving anything after recovery. Use **Disconnect on this computer** to unlink, revoke the Naver app password and remove external credentials at each provider.
