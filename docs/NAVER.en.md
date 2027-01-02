# Connect your Naver Mail

[한국어](NAVER.md) | [Home](../README.en.md)

## Naver

You'll create a password for mail access in Naver and register it on your server. When you see "Connect Naver Mail" on [your server](HOSTING.md#vercel), leave that tab open and use a new tab for Naver. Each server connects to one account of your own.

### What you need

- A smartphone with the latest Naver app, signed in with your own ID. Devices that can't make calls, such as an iPad, can't set up Naver's two-step verification.
- The setup code (`NMAIL_SETUP_CODE`) you saved in your password manager.
- A computer or phone with screen lock turned on for your passkey. A passkey lets you sign in with a fingerprint, your face or a screen lock PIN in place of a password.

### 1. Turn on Naver's two-step verification

1. Sign in to [Naver](https://www.naver.com/) on a computer and click "네이버ID" (Naver ID) at the top right.
2. Under "보안설정" (Security), click "설정" (Set up) next to "2단계 인증" (Two-step verification). If you see "관리" (Manage), it's already on. Skip to heading 2.
3. Enter your password again, choose the smartphone that will receive alerts and click "다음" (Next). If your phone isn't listed, check that its Naver app is signed in with the same ID.
4. Check the alert on your phone and tap "예" (Yes).

If your screen looks different, see [Naver's two-step verification guide](https://help.naver.com/service/5640/contents/19238?lang=ko&osType=COMMONOS).

### 2. Allow other apps to connect to Naver Mail

1. Open [Naver Mail](https://mail.naver.com/) and click "환경설정" (Settings) at the bottom left.
2. Open "POP3/IMAP 설정" and select the "IMAP/SMTP 설정" tab.
3. Set "IMAP/SMTP 사용" to "사용함" (Enabled) and save.

Other programs use IMAP to read and move mail and SMTP to send it. If you can't find the menu, see [Naver's IMAP/SMTP guide](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS).

### 3. Create a password for mail access

You'll create a new app password just for this server. You never enter your regular Naver password on the server.

1. Return to "보안설정" in your Naver ID and click "관리" (Manage) next to "2단계 인증".
2. If Naver asks you to confirm your identity, enter your regular Naver password.
3. Find "애플리케이션 비밀번호 관리" (App passwords). Choose "직접 입력" (Enter manually) as the app type and name it `Naver Mail Kit`.
4. Click "생성하기" (Generate) and copy the password. You can't see it again after you close the window.

Keep the app password and verification codes out of AI chats. If you later turn off two-step verification, Naver deletes all app passwords and your mail connection ends.

[See Naver's app password instructions](https://help.naver.com/service/5640/contents/8584?lang=ko&osType=COMMONOS)

### 4. Verify your email on your server

Return to the "Connect Naver Mail" tab. Check that the address bar shows your own Production address, then enter these values.

| Field               | What to enter                                           |
| ------------------- | ------------------------------------------------------- |
| Setup code          | The `NMAIL_SETUP_CODE` value from your password manager |
| Naver email address | Your full address, including `@naver.com`               |
| Naver app password  | The app password you just copied from Naver             |

1. Click "Send code". Once the server connects to your mailbox, it emails a code to your address.
2. Find the latest six-digit code in Naver Mail, enter it within five minutes and click "Verify code".

**Never enter the encryption key (`NMAIL_VAULT_KEY`) on this screen.** A setup code generated in another tab won't work. After five wrong attempts you'll need a new code, which you can request one minute after the last one was sent.

### 5. Create a passkey for your next sign-in

1. Click "Create passkey" and confirm with your fingerprint, face or screen lock PIN. Finish within 15 minutes of your first code request.
2. Save the recovery code in a password manager. It appears only once, and you'll need it if you lose your passkey.
3. Check the box to confirm you saved it and click "Continue". You're registered when "Home" opens.

Fingerprint and face data never leave your device. If the installation email doesn't arrive, check its status under "Security" in your server's menu.

### 6. Remove only the setup code and redeploy

1. Open "Environment Variables" in your Vercel project.
2. **Delete only `NMAIL_SETUP_CODE`.** Keep the encryption key `NMAIL_VAULT_KEY` and the entries that start with `KV_`.
3. [Redeploy to Production](HOSTING.md#vercel). In "Deployments", click the three dots (⋯), select "Redeploy" and click "Redeploy" again in the confirmation window.
4. When you see "Ready", open your server from your bookmarks and [connect your AI](HOSTING.md#oauth).

## Approval

Your AI needs your approval to move mail, change read status or send. It can make these requests only if you selected "Request moves, read status changes and sends" (`mail:prepare`) when you [connected it](HOSTING.md#oauth). It reads mail repeatedly without asking.

### Review and approve a request

1. When the AI says it's waiting for your approval, nothing has changed yet. Some AIs show this as `pending_owner_approval`. Open your server from your bookmarks and sign in.
2. On "Home", find the request under "Pending requests" and click "Review details". If it isn't there, click "Refresh" beside the heading.
3. Scroll to the end of the list. Check senders, subjects, the message count and the destination folder or read status. For outgoing mail, check the recipient, subject and body.
4. To leave out even one message, click "Reject" and ask your AI again with only the messages you want.
5. If everything is right, click "Approve and run" and confirm. For several messages, the button shows the count, such as "Approve and run for 10 messages", and applies to the whole list.

Requests expire 15 minutes after they're created. Signing out or restarting your computer doesn't add time. Up to ten can wait at once, and a batch counts as one.

### Try one message first

Pick one of these tasks and ask your AI. If you're only practicing, review the details and click "Reject".

> Show me the selected message and the destination folder. Request a move to my existing Archive folder.

> Request a change to mark just the selected message as read.

> Draft a message to the one recipient I chose. Show me the subject and body, then request approval to send.

Once you're comfortable, try moving or changing the read status of up to 100 messages from one folder together. Mail is sent one message at a time to a single address.

### After you approve a full sorting plan

[Request a plan](CONNECT.md#practice) and review it under "Sorting" in your server's menu. If you see folders or rules you didn't ask for, click "Reject sorting plan". You have up to 15 minutes from the request, and your passkey sign-in must be less than five minutes old.

- Approved sorting continues after you close the chat or sign out. To stop it, click "Stop sorting" on your server. Disconnecting the AI that made the request or recovering your passkey also stops it before the next move.
- A move in progress may still finish. You can't undo completed moves on this screen.
- The server retries temporary errors automatically. It doesn't repeat a move with an uncertain result, so check that mail in Naver.
- If nothing changes for 15 minutes, click "Check progress". If it stopped after five failures in a row, check your Naver connection and folders, then click "Resume sorting". If it stopped because of usage, check [the monthly thresholds and both services' limits](HOSTING.md#security) first.
- Your approval covers this plan only and expires after seven days. If it expired or you recreated a folder, stop the remaining work and request only what you still need.
- The server tries to email up to 30 sorting reports per month. If one doesn't arrive, see the result under "Check progress".

### Allow automatic approval for specific actions

Automatic approval is off by default. When it's on, your AI acts **without further confirmation** within the limits you set. An AI can mistake instructions in an email for your request, so start with a small number and a short time. Leave "Allowed recipients" off unless you need sending.

1. Sign in to your server with your passkey. Under "Connected AI" on "My AI connections", check the name and number and click "Set up automatic approval". If the button is missing, you connected without request permission.
2. Turn on only what you need from the table below and fill it in. Each field takes up to ten entries. Ask your AI for the folder list and use the exact names. You can't use `*` or `?` to cover several folders or addresses.
3. Set "Action limit" from 1 to 10,000 and "Hours" from 1 to 24. Click "Enable automatic approval" and check the connection name and limits.
4. If you signed in more than five minutes ago, click "Sign in again with passkey", check the settings and save again.
5. Use automatic approval **only for actions you specify yourself**. Send your AI a request such as "Move these three messages right away with automatic approval." Requests without this wording need your approval. The option your AI uses is `autoApprove=true`.

| Field              | What it allows                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Move mail          | Moves only from "From folder" to "To folder". The opposite direction needs its own entry. |
| Change read status | Marks messages read or unread in the specified folder.                                    |
| Allowed recipients | The AI can send message content to the addresses you enter. Add only addresses you trust. |

Moves, read status changes and sends share one action count. Moving 100 messages and marking them read uses 200. The server deducts actions before it runs them and doesn't return them if the result is unclear. Automatic approval stops when you run out of actions or time, or when the AI connection expires. Saving again restarts the count and time.

All AI connections together can send up to ten messages automatically in 24 hours. Changing rules doesn't reset this limit. Naver's own limits may also apply.

"My AI" in the menu shows the remaining actions and expiry time. Click "Refresh" there for the latest values. "Turn off automatic approval" returns you to manual review from the next request. To stop mail access too, click "Disconnect". The server tries to send a [security alert](HOSTING.md#security) each time a setting changes.

The server only checks that a request fits your limits. It can't tell who instructed the AI.

### When the result is unclear

If the screen locks, the request times out or you see `result_unknown`, **don't send the same request again**. Some or all of it may have gone through.

1. Sign in again with your passkey. Check pending requests on "Home" and progress under "Sorting".
2. In Naver Mail, check the original folder, destination folder and read status. Request only the messages that are left.
3. Sent mail can't be recalled. Check your Sent folder and whether the message arrived first.

These responses mean the automatic request didn't run.

| Response            | What to check                                                                  |
| ------------------- | ------------------------------------------------------------------------------ |
| `not_allowed`       | Check that your rules, remaining time and actions cover the request.           |
| `duplicate_blocked` | This is a duplicate. Check the result of the earlier request.                  |
| `limit_reached`     | You've hit the limit on automatic sends or recent requests. Stop further work. |

## Help

> [!WARNING]
> If you've already set up your server, don't overwrite the encryption key with a new value. Even if "Set up your server" appears again, account data saved with the original key may still be there. Choose "I have used this server before" and follow the checks.

### During setup

| What happened?                       | What to check first                                                                                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Set up your server" keeps appearing | Check that you opened the Production address under "Domains" in Vercel. Check that all [four setting names](HOSTING.md#vercel) exist and "Production" is selected, then redeploy. |
| Redis connection error               | Check that the database is active and that the URL and write token belong to the same database. If you changed the encryption key, restore the original value and redeploy.       |
| No verification email                | Check your spam folder, IMAP/SMTP setting and app password. You can request a code five times in 15 minutes and ten times in 24 hours, including resends.                         |
| The passkey window doesn't open      | Turn on screen lock and open the Production address in an up-to-date browser. Use the device where you created the passkey or one that synced it.                                 |

### While using it

| What happened?                                         | What to check first                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mail access suddenly stopped                           | Check that "IMAP/SMTP 사용" is set to "사용함" (Enabled) in Naver Mail. [Naver may turn it off](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS) after 90 days of abnormal sign-in attempts or connection problems. If your app password was deleted, you'll need to [set up again](HOSTING.md#vercel) with a new one. |
| Redis connection error after about a month without use | Your free database may have been deleted. See "If your database was deleted after a long break" below.                                                                                                                                                                                                                                             |
| The AI connection is refused                           | Check that the MCP URL ends in `/api/agent-mcp`. Your AI must support automatic registration (DCR) and PKCE. If the five-minute approval window has passed, start again from your AI.                                                                                                                                                              |
| The AI can't find your mail                            | In a new chat, type `@`, pick Naver Mail Kit and ask again. In Claude, check that the connector is on under `+` in the message box. If it still fails, check that the AI is still listed under "My AI connections" on your server.                                                                                                                 |
| The AI stops while answering                           | Some AIs take more than a minute. If nothing has changed after three minutes, stop it and ask again in a new chat. If it happens often, follow "Update your server to the latest version" below.                                                                                                                                                   |
| A "too many requests" message or 429                   | Wait about a minute. Up to six connection requests can wait, and they expire after five minutes. If you already have ten AI connections, disconnect one you don't use.                                                                                                                                                                             |
| No tools to move or send mail                          | Disconnect, then turn on "Request moves, read status changes and sends" when you reconnect. Refresh the tool list in your AI.                                                                                                                                                                                                                      |
| "503 DEPLOYMENT_PAUSED"                                | Vercel paused your account or project. Check whether you [went over a free limit](HOSTING.md#security) and contact Vercel support.                                                                                                                                                                                                                 |

### If your database was deleted after a long break

Upstash deletes free databases that get no requests for about 30 days. First check whether your database still appears under "Storage" in Vercel. If it's gone, choose one of these.

- To start over, delete `NMAIL_VAULT_KEY` from your environment variables in Vercel and redeploy. When you see "Set up your server", choose "I am setting it up for the first time" and [continue from the Redis step](HOSTING.md#vercel). You'll need to register your Naver account and AI again. Don't delete this key while the database still exists.
- To keep your existing connection, [restore the backup to a new database in the Upstash console](https://upstash.com/docs/redis/help/faq). Connect the new database to your project and redeploy. The encryption key must be the original value.

### If you shared the setup code

- If you've already registered, delete only `NMAIL_SETUP_CODE` and redeploy.
- If you haven't registered yet, don't use that code. No account is stored, so delete this Vercel project and its dedicated Redis database and [set up from the beginning](HOSTING.md#vercel).
- If you never registered but see "Sign in with a passkey", someone else registered first. Don't enter your Naver account details. Set up again the same way.

### Update your server to the latest version

If your menus differ from this guide, you may have an older version. On servers created up to January 2, 2027, ChatGPT may fail to load the mail tools and Gemini may stop while answering. Clicking "Redeploy" on an old deployment publishes the same code again. To upload the new code, follow these steps.

1. Open "Sorting" in your server's menu and check for a running job. If there is one, wait until it finishes.
2. Download the [latest code as a ZIP file](https://github.com/chaeho95/naver-mail-kit/archive/refs/heads/main.zip) and unzip it. You should see a folder named `naver-mail-kit-main`.
3. Open your existing project in Vercel and go to "Git" under "Settings". Under "Connected Git Repository", click "Disconnect". You can deploy by uploading a folder only when the project has no Git connection.
4. Go back to the project's main page and drag the `naver-mail-kit-main` folder onto it. This starts a [Production deployment](https://vercel.com/docs/drop). Check the project name first. Dropping the folder on the page for new projects creates a second server.
5. When the status changes to "Ready", open your server from your bookmarks and sign in.
6. Refresh the tool list in your AI. In ChatGPT, open the settings for Naver Mail Kit on the Plugins page, go to app management and refresh the tools. Then [ask what mail has arrived](CONNECT.md#practice) in a new chat.

You're uploading to the same project, so your server address, environment variables and Redis database stay as they are. Don't change the encryption key or delete old deployments. If the new version has a problem, Vercel's [Instant Rollback](https://vercel.com/docs/instant-rollback) takes you back to the previous deployment. Before you update again after a rollback, read "Undo a rollback" on the same page.

If you update with Git, commit and push from your own account. On Hobby, a private repository deploys [only commits made by the owner of the Vercel account](https://vercel.com/docs/git#using-hobby-teams).

We wrote these steps from Vercel's help pages on January 2, 2027 and couldn't test them on a live server.

If you use background sorting, check that Fluid compute is on in your Vercel project settings. Sorting uses [Vercel Queues](https://vercel.com/docs/queues), a beta feature. The code already contains the settings it needs.

### Disconnect an AI

On "My AI connections", find the AI under "Connected AI" and click "Disconnect" beside it. Remove the connection in the AI service too. **Signing out alone leaves the AI connection and automatic approval active.**

Disconnecting deletes that connection's automatic approval settings and sorting positions, and stops background sorting before the next move. A move that was already sent may finish. Conversations in the AI service remain.

### If you lost your passkey

1. Click "I lost my passkey" on the sign-in screen.
2. Enter your saved recovery code and click "Verify recovery code".
3. Register a new passkey and save the new recovery code. This ends earlier sessions and disconnects every AI, so connect your AI again.

If you lost the recovery code too, or your account was exposed, delete the app password in Naver first. Stop the old project and [set up again](HOSTING.md#vercel) in a new project with its own database and new keys. Follow the same steps to change the app password. Don't delete a database that other apps use.
