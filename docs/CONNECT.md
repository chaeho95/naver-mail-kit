# Choose how to connect Naver Mail to your AI

**English** · [한국어](CONNECT.ko.md) · [Home](../README.en.md) · [Installation](START.md) · [Naver account setup](NAVER.en.md)

**Run the MCP server on your PC, then work in your AI chat.** Use the numbered menu for setup and approvals. This project does not provide a hosted MCP server or a shared endpoint. If a web app asks for a URL, [choose a hosting option](HOSTING.md).

**0.3.0-preview.6 · Personal use**. You can start without buying a domain or signing up for Cloudflare. **Gemini web** takes a server URL in your browser. **Antigravity CLI** runs in a terminal with `agy`.

| Your app                                                                            | What you need                                                |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| [Antigravity CLI](#antigravity-cli)                                                 | A dedicated folder on your computer                          |
| [Claude Desktop](#claude-desktop) or [Antigravity app](#antigravity-app)            | Local settings copied from the mail program                  |
| [ChatGPT Desktop](#chatgpt-desktop)                                                 | Permission to import a local MCP plugin ZIP (except Windows) |
| [Gemini web](#gemini-web), [ChatGPT web](#chatgpt-web) or [Claude web](#claude-web) | [Your HTTPS server](#web) and compatible authentication      |

## Start with sample mail

1. Extract the [starter ZIP](START.md). Double-click `start.cmd` on [Windows](WINDOWS.md) or `start.command` on Mac. On Linux run `bash start.sh`. After a global installation you can run `nmail-mcp.cmd start --lang en` in Windows Command Prompt or `nmail-mcp start --lang en` on Mac and Linux.
2. Choose **Home 7** to test the local server, seven tools and practice inbox. Connect your AI separately in the next step.
3. Choose **Home 6 → 1**. Press Enter after each number. If you already opened the practice mailbox, choose **5** for the same menu.

4. Select **1** for Antigravity CLI, **2** for a local Antigravity app or Claude Desktop connection, **3** for the ChatGPT Desktop plugin (except Windows), or **4** for web connections.

Follow the section for your app, then send this prompt in **AI chat**.

> Call `list_folders` on the connected Naver Mail server. Show only the returned mode and folder names.

Look for **`demo` and `INBOX`** before [trying a move](#practice). App menus vary by account and region. See the [verification record](../VERIFICATION.md) for the scope of sign-in and connection tests.

## Antigravity CLI

1. [Install Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli). Choose **Home 6 → 1 → 1** to create a practice folder and its configuration. This local setup needs no server URL, Client ID or mail password.

2. Open a new window and run the command for your operating system. Check that this is your practice folder before following the sign-in and workspace trust prompts.

**Windows Command Prompt**

```cmd
cd /d "%USERPROFILE%\NaverMailPractice" && agy
```

**Mac · Linux**

```sh
cd "$HOME/NaverMailPractice" && agy
```

3. Enter `/mcp` and press Enter to open the [MCP Manager](https://antigravity.google/docs/mcp/?tab=cli). Check for `naver-mail` and seven tools. Press Esc and check for `demo` and `INBOX` with `list_folders`. Keep `agy` open while using the tools.

For live mail, choose **Home 3 → mailbox 5 → 1** and replace `NaverMailPractice` with `NaverMailPersonal` in the command above.

## Claude Desktop

1. Copy the settings (JSON) from **Home 6 → 1 → 2** or **practice mailbox 5 → 2**. Windows uses the same options.
2. Open **Settings → Developer → Edit Config** as described in the [Claude Desktop setup guide](https://modelcontextprotocol.io/docs/develop/connect-local-servers). Back up the original file.
3. Paste the full JSON into an empty file. For an existing configuration add or replace only `naver-mail` under `mcpServers`. Leave out URLs and passwords.
4. Save, quit the app completely and reopen it. Find the `naver-mail` tools under **+** in a new chat and check for `demo` and `INBOX` with `list_folders`. Restore your backup if the configuration fails.

## Antigravity App

1. In [Antigravity settings](https://antigravity.google/docs/mcp/), open **Plugins → Installed → MCP Servers**. If hidden, check **Settings → General → Interface Layout → Software Engineering**.

2. **For a local connection**, including Windows, copy the JSON from **Home 6 → 1 → 2** or **practice mailbox 5 → 2**. Use **Copy Config File Path** to open the settings file. Back it up and merge `mcpServers.naver-mail` as [described for Claude Desktop](#claude-desktop). Save, choose **⋮ → Restart** beside the server and go to step 4.

3. **For a remote connection**, open **Add MCP Server (+) → + Custom**. Enter [your full endpoint](#web) in **Server URL** and choose **Continue**. Keep local JSON out of this field. Use the method you configured on the server.

   - **Static key**. Choose **+ Add extra header**. Enter `Authorization` as the name. For the value type `Bearer`, a space, then the raw key.
   - **OAuth**. Save `https://antigravity.google/oauth-callback` in the Antigravity application's **Allowed Callback URLs** in [Auth0](#oauth). In Antigravity choose **OAuth client → Your own OAuth client** and enter that application's **Client ID** and **Client secret** in the matching fields.

   Select **Add**, then **Authenticate** if prompted.

4. In a new chat, ask for `list_folders`. Check for `demo` and `INBOX`.

## ChatGPT Desktop

Check the [OpenAI plugin requirements](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt) for local MCP and ZIP import support. This project does not support the plugin on ChatGPT Desktop for Windows.

1. Check the file name under **mailbox 5 → 3**. Find the dedicated plugin `plugins/NaverMail-Practice.zip` in the installation folder. Leave this ZIP intact. If it is missing, try [another local connection](#claude-desktop). Never upload the entire installation folder.

2. In [ChatGPT Plugins on the web](https://chatgpt.com/plugins), choose **Add ZIP file** and import only the practice plugin. Keep the source archive, account files and passwords private.
3. Open **ChatGPT Desktop** on the same computer with the same account and workspace. Install or enable `naver-mail-practice`, select it in a new chat and check for `demo` and `INBOX` with `list_folders`. Local tools do not run on web or mobile.
4. After an update, reimport the matching plugin. For live mail disable the practice plugin and repeat with `plugins/NaverMail-Personal.zip`.

## Web

**Mailbox 5 → 4** shows connection instructions. [Deploy the server in your account](HOSTING.md#vercel) before linking it. GitHub Pages serves documentation only. On Vercel, open **your project → Production → Domains**. Copy only the default domain assigned to your project. Avoid Preview and unique deployment URLs.

| Server                                   | MCP server URL for the AI app                                                 | Authentication                                               |
| ---------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Vercel                                   | Your Production HTTPS address with `/api/agent-mcp` appended once             | [Auth0 sign-in](#oauth) or [a static key](HOSTING.md#vercel) |
| [Self-hosted public IPv4](HOSTING.md#ip) | The HTTPS URL printed by `nmail-mcp up`, with your public IP and `/agent-mcp` | Static key only. The app must accept numeric addresses.      |

If you copied only the domain, put `https://` before it. Remove any trailing slash before appending the path once. If you already have the full URL, use it as shown. Keep keys and passwords out of URLs and chats. Never share a personal mail connection across a workspace.

### Gemini Web

1. In [Gemini web](https://gemini.google.com/), open **Customize → Connectors → + Custom**. [Google's eligibility guide](https://support.google.com/gemini/answer/17209137?hl=en) currently lists English, US availability, age 18+, and a personal account with History on. Seeing the form in Korean does not guarantee access.

2. In **MCP server URL**, enter [your Production HTTPS address with `/api/agent-mcp` appended once](#web). Expand **Additional settings → Show more**.

3. Copy the [exact Redirect URI Google provides for this connection](https://developers.google.com/connected-apps/mcp/oauth) to the Gemini application’s **Allowed Callback URLs** in [Auth0](#oauth). Stop if you cannot verify the address. You can practice locally with [Antigravity CLI](#antigravity-cli).
4. Copy **Client ID** from that Auth0 application to Gemini's **Client ID**. Copy **Client Secret** to **Client secret**. Never enter a Naver app password here.
5. Finish [Vercel setup](#oauth), select **Next**, sign in as the Auth0 owner and review permissions. Select the app with `@` in a new chat and check for `demo` and `INBOX` with `list_folders`.

If the screen differs, look under [Connected Apps](https://gemini.google.com/apps) for **Custom apps → Add a custom app → Advanced features → Show more**. [Developer mode](https://developers.google.com/connected-apps/mcp/dev-mode/usage) is a separate testing interface.

### ChatGPT Web

1. In [ChatGPT Plugins](https://chatgpt.com/plugins), choose **+ → Add custom MCP server**. Enter a name, then paste [your full Vercel MCP URL](#web) under **Connection**. If the menu is missing, check [availability and permissions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt).
2. In **OAuth**, use the ChatGPT application's [Auth0](#oauth) **Client ID** and **Client secret** only if the form accepts a preregistered client. This setup will not work if you only see dynamic registration (DCR) or client metadata (CIMD). Do not paste a static key.
3. Follow [OpenAI's sign-in screens and callback instructions](https://developers.openai.com/plugins/build/auth). Save the **Redirect URI from this connection's management page** in Auth0's **Allowed Callback URLs** before sign-in. You might see `https://chatgpt.com/connector_platform_oauth_redirect` or a URL starting with `https://chatgpt.com/connector/oauth/`. Copy the full value shown for your connection.
4. Review the warning and permissions. If you agree, choose **Create as a plugin**. Follow the [official connection steps](https://developers.openai.com/plugins/deploy/connect-chatgpt) to sign in, review the tools and install. Select it with `@` in a new chat and check for `demo` and `INBOX` with `list_folders`.

### Claude Web

1. Choose **Add or manage plugins → Connectors → Add → Add custom connector**. [Open Connectors](https://claude.ai/customize/connectors)

   If the option is disabled, check [Claude’s plan and organization requirements](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) before continuing.

2. In **Remote MCP server URL**, enter [your full MCP endpoint](#web). Choose **Continue**.
3. Choose one **Sign-in method**. For a personal static key, choose **API key → Send as → Authorization: Bearer** and enter the raw key alone. Claude adds the prefix.
4. For OAuth save `https://claude.ai/api/mcp/auth_callback` in the Claude application's **Allowed Callback URLs** in [Auth0](#oauth). Enter its **Client ID** and **Client secret** under **OAuth → Your own OAuth client**.
5. Choose **Add** and **Connect** if prompted. Enable the connector under **+ → Connectors** in a new chat and check for `demo` and `INBOX` with `list_folders`.

## OAuth

Use this section only for **Auth0 sign-in on Vercel**. Auth0 verifies the owner and the AI client. Link Naver Mail separately.

### 1. Find your Vercel URL

1. Follow [command-line installation](ADVANCED.md), run `nmail-mcp check`, then [deploy the full source to Vercel](HOSTING.md#vercel) in your account. If `package.json` is in the repository root, keep **Root Directory** at `./`, select **Other** under **Application Preset** and choose **Deploy**. In Windows Command Prompt, use `nmail-mcp.cmd` for `nmail-mcp`.

2. In your Vercel project, open **Production → Domains** and copy your [default domain](https://vercel.com/docs/deployments/generated-urls).

   - **`NMAIL_HOST`** takes only that lowercase hostname. Omit `https://` and any path.
   - **MCP server URL** takes your Production HTTPS address with `/api/agent-mcp` appended once. Omit the trailing slash.
   - **Auth0 API Identifier** takes an exact copy of that full MCP server URL.

### 2. Register the owner and clients in Auth0

1. Use a dedicated tenant in the [Auth0 Dashboard](https://manage.auth0.com/). Open **Applications → APIs → Create API**. Use the endpoint above as Identifier and choose **RS256**. Under [API settings](https://auth0.com/docs/get-started/apis/api-settings) add `mail:read` and `mail:prepare` in **Permissions**. Read-only needs just the first scope.
2. In tenant **Settings → Advanced → Settings**, enable [Resource Parameter Compatibility Profile](https://support.auth0.com/center/s/article/mcp-audience-error-with-auth0). This lets Auth0 treat the MCP `resource` as the API audience (`aud`).
3. Under **User Management → Users**, create or choose the owner who will sign in. Copy the complete **User ID**. An email address or Naver ID will not work. If role-based access control (RBAC) is enabled, [grant the owner the required permissions](https://auth0.com/docs/manage-users/access-control/configure-core-rbac/rbac-users/assign-permissions-to-users).
4. Under **Applications → Applications → Create Application**, register a separate app per AI service. Use **Regular Web Applications** for a web client accepting a secret. Use **Authorization Code** with PKCE (S256) and match the client’s token authentication method. If [API access policies](https://auth0.com/docs/get-started/applications/application-access-to-apis-client-grants) require a grant, allow only the necessary user-delegated scopes for that app. Machine-to-machine grants are unsupported.
5. Under [Settings → Allowed Callback URLs](https://auth0.com/docs/get-started/applications/application-settings), save **the exact return address** for that app. Stop if you cannot confirm it. Never use wildcards (`*`), placeholder URLs or the MCP endpoint. In **Settings → Basic Information**, copy the **Client ID** and **Client Secret** to that AI application's OAuth fields. Vercel only needs the Client ID. For callback details, see [Gemini](#gemini-web), [ChatGPT](#chatgpt-web), [Claude](#claude-web) or [Antigravity app](#antigravity-app).

### 3. Configure Vercel and test

Generate practice settings in a private terminal on the review computer.

```sh
nmail-mcp cloud-key --oauth --write
```

In Vercel **Settings → Environment Variables**, save these values for **Production only**. Use the part before the equals sign for **Key** and the rest for **Value**. **Remove** any `NMAIL_KEY_SHA256` entry entirely, even a blank one.

Use **Add More** for each entry in the table. Turn on **Sensitive** for secrets, save and redeploy as described below.

| Name                                   | Value                                                                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `NMAIL_AUTH`, `NMAIL_MODE`             | `oauth` and `demo`, respectively                                                                                          |
| `NMAIL_EXPIRES`, `NMAIL_REVIEW_SECRET` | Full expiry and review secret from the same run. Mark the secret Sensitive                                                |
| `NMAIL_HOST`                           | Only the default hostname from **Production → Domains** in your Vercel project                                            |
| `NMAIL_OAUTH_ISSUER`                   | In Auth0 copy **Applications → Applications → your app → Settings → Domain**. Add `https://` before it and `/` at the end |
| `NMAIL_OAUTH_SUBJECT`                  | Full Auth0 User ID of the owner                                                                                           |
| `NMAIL_OAUTH_CLIENT_ID`                | Registered Client ID. Separate multiple IDs with commas                                                                   |

1. Choose **Deployments → Redeploy**. Append `/.well-known/oauth-protected-resource/api/agent-mcp` to your Production HTTPS address and open it in a browser. Check that `resource` is the exact MCP URL and `authorization_servers` lists your Auth0 issuer. An unauthenticated visit to the MCP URL itself should return 401.
2. Return to the AI client and sign in as the registered Auth0 user. Verify `demo` through `list_folders`. Persistent 401 errors suggest checking the issuer, owner, Client ID, API URL and token expiry. For 403 check the request origin and scopes. For 503 check Production settings and expiry.
3. Seven-tool access requires both `mail:read` and `mail:prepare`. For read-only access generate settings with `nmail-mcp cloud-key --oauth`, delete `NMAIL_REVIEW_SECRET` and redeploy. This exposes only folders and recent subjects with `mail:read`.
4. Proceed only if you accept storing a dedicated app password on Vercel. Link the [local account](NAVER.en.md) and replace all four printed values using `nmail-mcp cloud-key --oauth --write --naver`. Store `NMAIL_LOGIN` (before `@naver.com`) and `NMAIL_APP_PASSWORD` (the same app password) as Sensitive. Redeploy, reconnect and check for `naver`.
5. Server settings last up to 30 days. Rerun the same command, replace the printed values together and redeploy. Generating a new review secret invalidates previous review codes. To disconnect, remove the AI connection, remove its Client ID or disable the configuration in Vercel, then redeploy. Restrict old deployments and revoke the app’s Auth0 access.

## Practice

**In practice mode only**, send these prompts one at a time. Leave out `autoApprove` for the first exercise to try manual approval.

> Group the latest 10 inbox messages by subject only. Do not move anything yet.

> Prepare a move of “오전 회의 일정” (Morning meeting) to the existing “업무” (Work) folder. I’ll review it.

`preview_only` means you have a suggested list. After requesting the move, check the result.

- **Automatic execution**. `auto_executed` means the action ran. Check the result without submitting it again.
- **Local or public IP server**. `pending_owner_approval` means the request is waiting on the server computer.
- **Vercel**. For `requires_local_import`, run `nmail-mcp receive --lang en` on the computer that generated the settings. For live mail use `nmail-mcp receive --naver --lang en`. At the prompt paste only the response’s `code`. Keep this single-use code private. A request ID means it is now waiting for your review.

For pending and imported requests, open **Home 1** for practice or **Home 3** for live mail. Choose **mailbox 3 → request → 1** and read the details. Enter the four digits yourself to approve or **0** to discard. The AI has no approval tool.

**You have 15 minutes total from creation to approval.** For Vercel the clock starts when the code is issued. Pending requests survive a restart until the original deadline. Neither `receive` nor a restart resets the timer.

**Optional preapproval** requires both a [saved rule under Home 8](ADVANCED.md#review) and `autoApprove: true`. Select an exact source and destination pair for `prepare_move`, a folder for both read and unread changes with `prepare_read`, or one exact recipient for `prepare_send`. Practice and live rules are separate. A rule covers all write-enabled local and self-hosted public IP sessions for that account. Vercel requires manual approval. The duplicate check covers 15 minutes. For `duplicate_blocked` or `result_unknown`, check the mailbox without retrying.

For real mail, complete [Naver setup](NAVER.en.md) before connecting. The AI may receive messages and drafts. This app cannot recall a sent message. [Practice sending and disconnect](START.md)
