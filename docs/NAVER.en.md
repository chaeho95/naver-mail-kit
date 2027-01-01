# Connect your Naver Mail

[한국어](NAVER.md) | [Home](../README.en.md)

## Naver

When you see “Connect Naver Mail” on [your Vercel site](HOSTING.md#vercel), leave that tab open. Use a second tab for Naver. You can connect one personal account to each server.

### 1. Allow your server to access Naver Mail

1. Sign in to [Naver](https://www.naver.com/) on a computer. Open your Naver ID settings and select **보안설정** (Security).
2. Under 기본보안설정, turn on **2단계 인증** (two-step verification) and approve it on your phone. Skip this step if it’s already on.
3. Open [Naver Mail](https://mail.naver.com/) and click **환경설정** (Settings) at the bottom left.
4. Open POP3/IMAP 설정 and select the **IMAP/SMTP 설정** tab.
5. Set IMAP/SMTP 사용 to **사용함** (Enabled) and save.

If you can’t find the setting, see [Naver’s IMAP/SMTP instructions](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS).

### 2. Create an app password

1. Return to your Naver ID security settings. Click **관리** (Manage) next to 2단계 인증.
2. If Naver asks you to confirm your identity, enter your regular password on Naver’s own site.
3. Find 애플리케이션 비밀번호 관리 (App passwords). Choose **직접 입력** (Enter manually) and name the app `Naver Mail MCP`.
4. Click **생성하기** (Generate). Copy the password before you close the window. Naver won’t show it again.

You’ll use this app password on your own server in the next step. Keep passwords and verification codes out of AI chats.

[See Naver’s app password instructions](https://help.naver.com/service/5640/contents/8584?lang=ko&osType=COMMONOS)

### 3. Verify your email on your server

Return to the “Connect Naver Mail” tab. Check that the address bar shows your own Vercel production URL.

Someone with the setup code could register first, so keep it private. Use the original code from your password manager. A fresh value generated in another tab won’t work. **Never enter the encryption key (`NMAIL_VAULT_KEY`) on this screen.**

| Field               | What to enter                             |
| ------------------- | ----------------------------------------- |
| Setup code          | The original value of `NMAIL_SETUP_CODE`  |
| Naver email address | Your full address, including `@naver.com` |
| Naver app password  | The password you just copied from Naver   |

1. Click **Send code**. Your server checks that it can access the mailbox and sends you an email.
2. Enter the latest six-digit code within five minutes and click **Verify code**.

Five wrong attempts invalidate the code. You can request another code after one minute.

### 4. Create a passkey for future sign-ins

1. Click **Create passkey** and follow your device’s fingerprint, face or screen lock PIN prompt. Finish within 15 minutes of your first code request.
2. You’ll only see your recovery code once. Save it in a password manager outside your mailbox. Check the box to confirm and click **Continue**.
3. Use your passkey next time you sign in. Biometric data stays on your device. If the installation email doesn’t arrive, check “Security alerts” under “My AI connections” for its delivery status.

### 5. Remove the setup code and redeploy

1. After registering your passkey and saving the recovery code, open Settings in your Vercel project and select Environment Variables.
2. **Remove only `NMAIL_SETUP_CODE`.** Keep your encryption key (`NMAIL_VAULT_KEY`) and storage settings unchanged.
3. [Redeploy to Production](HOSTING.md#vercel). When you see “Ready”, open your bookmarked production URL and [connect your AI](HOSTING.md#oauth).

## Approval

With read access alone, your AI can repeatedly retrieve subjects and message excerpts and suggest categories without your approval for each read. To move messages, change read status or send mail, select **Request moves, read status changes and sends** (`mail:prepare`) when you [connect your AI](HOSTING.md#oauth). Initially, each request waits for your approval.

### One-time background approval

[Request a plan](CONNECT.md#practice) and review “Background mail sorting” on your server. If you see unexpected folders or rules, click “Reject sorting plan”. You have up to 15 minutes from the request to approve. Your passkey sign-in must be less than five minutes old. This approval covers one plan. The separate automatic approval settings below do not start a background run.

- **Reject sorting plan** discards an unapproved plan. **Stop sorting** prevents further operations. A move in progress may finish. Completed moves cannot be undone here.
- Temporary read and delivery failures are retried automatically. If the server cannot confirm a move, it checks the original IDs and skips a repeat. Inspect uncertain results in Naver.
- If five consecutive mail attempts fail, check your Naver connection and folders. If the queue appears stalled for 15 minutes, refresh. Click “Resume sorting” only after checking the reason. For a budget pause, check [the app’s monthly limits and both providers](HOSTING.md#security). After seven days from approval, request a new plan for the remaining mail.
- Closing the chat, signing out or letting the access token expire leaves this owner-approved job running. To stop it, use “Stop sorting” on the server. Disconnecting the issuing AI there or recovering your passkey also stops future moves.
- If the folder was recreated or the plan expired, stop any remaining job, inspect the mailbox and request a fresh plan for the remaining work.
- Your server attempts up to 30 report emails per month. It skips automatic retries if delivery is uncertain. If the report doesn’t arrive, click “Check progress” before making a new request.

### Try one message first

Choose one of these prompts.

> Show me the selected message and the destination folder. Request a move to my existing Archive folder.

> Request a change to mark just the selected message as read.

> Draft a message to the one recipient I chose. Show me the subject and body, then request approval to send.

### Review up to 100 messages together

Ask your AI to group only the messages you’ve checked. Each batch covers one folder and one action. Move up to 100 messages to one destination or mark them all read or unread. Send mail one message at a time to a single address.

1. If the AI returns `pending_owner_approval`, nothing has run yet. Open your bookmarked site and sign in.
2. On “My AI connections”, click **Refresh** next to “Pending requests”. Expand the request and click **Review details**.
3. Scroll through the whole list. Check senders, subjects, message count and the destination or read status. For outgoing mail, check the recipient, subject and body.
4. For a practice run or to leave out any messages, click **Reject**. Ask your AI for a new request with just the messages you want.
5. To proceed, click **Approve and run** and confirm. For a batch the button includes the count, such as “Approve and run for 10 messages”. Approval applies to the entire list.

Up to ten requests can wait at once. A batch takes one slot. Each request expires 15 minutes after creation, even if you sign out or restart your computer.

### Allow automatic approval for specific actions

Automatic approval is off by default for every connection. Within the rules you set, your AI can act **without further confirmation**. Messages can mislead an AI into acting on instructions you didn’t give. Start with a small limit and a short duration. Leave recipients blank unless you need automatic sending.

1. Sign in to your site with your passkey. Under “Connected AI” on “My AI connections”, check the name and number. Click **Set up automatic approval** for that connection. If the button is missing, check its request permission.
2. Fill in only the permissions you need from the table below. Each allows up to ten entries. Ask your AI to list existing folders and use their exact names. Wildcards such as `*` and `?` aren’t allowed.
3. Set **Action limit** to 1–10,000 and **Hours** to 1–24. Click **Enable automatic approval** and check the connection and permissions.
4. If you signed in five or more minutes ago, click **Sign in again with passkey**, review your settings and save again.
5. Tell your AI to use `autoApprove=true` **only for actions you explicitly requested**. Omitting it sends the request for manual review. Your server checks the rules but can’t verify who instructed the AI.

| Field              | What it allows                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| Move mail          | Move from the exact “From folder” to the specified “To folder”. The reverse direction requires a separate rule. |
| Change read status | Mark messages read or unread in the specified folder.                                                           |
| Allowed recipients | Send message content to the exact email addresses you enter. Add only trusted recipients.                       |

Moves, read status changes and sends share one action limit. Moving 100 messages uses 100 actions. Marking those messages as read uses another 100. Automatic approval stops when you run out of actions, time or access. Saving again replaces the rules and starts a new time and action allowance.

All AI connections together can send up to ten messages automatically in any 24 hours. This app limit only applies to automatic sends. Manually approved mail, verification codes and security alerts are separate. Naver’s own limits may also apply. Changing rules leaves this limit in place. The server deducts actions before attempting them, even if the outcome is uncertain.

Click **Refresh** beside “Pending requests” to check remaining actions and expiry. Click **Turn off automatic approval** to return to manual review, or **Disconnect** to stop read access too. Your server tries to send a [security alert](HOSTING.md#security) whenever you enable, edit or disable a rule.

### If the result is unclear

Your screen locks when the session ends, even while a request is in progress. Sign in with your passkey again and check pending requests and sorting progress under **My AI connections**.

If your session ends before you see the result, the request times out, or you see `result_unknown`, **don’t repeat the request**. Some or all of the changes may have gone through. Check both folders and the read status in Naver before reviewing any remaining messages. Sent mail cannot be recalled. If delivery is uncertain, check your Sent folder and confirm receipt before considering another send.

The following responses mean the automatic request didn’t run. Don’t retry automatically.

| Response            | What to check                                                             |
| ------------------- | ------------------------------------------------------------------------- |
| `not_allowed`       | Check that the rules, time and remaining actions cover the request.       |
| `duplicate_blocked` | This was a duplicate. Check the previous request’s result.                |
| `limit_reached`     | Pause the task. You’ve hit a limit on automatic sends or recent requests. |

## Help

**If you already set up your server, don’t replace your encryption key.** The “Set up your server” screen can reappear while your account data is still encrypted with the original key.

| Problem                  | What to check                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup keeps appearing    | Check the production URL under Domains, the names in Environment Variables and the Redis connection. Redeploy to Production.                                                  |
| Storage error            | Check that Redis is active and that the URL and write token belong to the same database. Restore the original encryption key if it changed.                                   |
| No verification email    | Check your spam folder, IMAP/SMTP and the app password. Including resends, you can request five codes per 15 minutes and ten per 24 hours.                                    |
| No passkey prompt        | Enable screen lock. Open your production URL directly in a current browser on the device that created your passkey or one that synced it.                                     |
| Connection refused       | Check that your URL ends in `/api/agent-mcp` and that your AI supports DCR and PKCE. Finish within five minutes. If the request expired, start a new connection from your AI. |
| Too many requests or 429 | Wait before retrying. Up to six connection requests can wait for five minutes. If you already have ten connections, disconnect an unused one first.                           |
| No tools to move or send | Disconnect, reconnect with requests enabled and refresh the AI’s tools.                                                                                                       |

### If you shared the setup code

Someone with the code could try to register first. Stop and check for unfamiliar registrations or changes to your deployment. Restrict access to deployments that still have the exposed code. If your server is still unregistered, use a new setup code in a fresh Production deployment. If you registered your own account, remove only the setup code and redeploy. If someone else has already registered, keep your Naver credentials off that server.

### Upgrading an existing server

Update your own project to the latest repository code and deploy it to Production. Redeploying the old commit keeps the old tools. Keep your current production URL, Redis database and encryption key. Make sure Fluid compute is enabled for the worker. The included configuration sets up [Vercel Queues](https://vercel.com/docs/queues) for background work. It needs no separate queue key or scheduler. The service is in beta.

Refresh the tool list in your AI. With request permission, look for `prepare_sort`. Verify that “Background mail sorting” appears on your server. Start with a small folder and [check the outcome](CONNECT.md#practice). Keep the original deployment until the run finishes.

### Disconnect an AI

On “My AI connections”, find the app under “Connected AI” and click **Disconnect** beside its name. Remove it in the AI service too. Signing out alone leaves access and automatic approval active. Disconnecting clears this connection’s rules and saved progress. Disconnecting stops future moves in a background run. A move already submitted may finish. Existing chats are retained.

### Replace a lost passkey

On the sign-in screen, click **I lost my passkey**. Enter your saved recovery code and click **Verify recovery code**. Registering a new passkey signs you out of previous sessions and disconnects all AIs. Save your new recovery code.

If you also lost the recovery code or suspect exposure, revoke the app password at Naver first. Stop using the old project. [Set up again](HOSTING.md#vercel) with a new project, dedicated storage and new keys. Follow the same steps to replace an app password. Keep any database used by other apps intact.
