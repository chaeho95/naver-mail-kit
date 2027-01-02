# Deploy a personal server

[한국어](HOSTING.ko.md) | [Home](../README.en.md)

## Vercel

Vercel runs programs on the internet for you. The server you create here connects Naver Mail to your AI. You don't need to write any code. You'll choose menu items and copy and paste a few values.

> [!IMPORTANT]
> Vercel Hobby, the free plan, is for personal or non-commercial use. You can be charged for a paid plan even if you select it by mistake, so stop if a screen asks for a paid plan or a payment method. See [costs and limits](#security) for details.

### What you need

- An AI account that lets you add a connection. Without that menu you can't use the server, so [check your AI first](CONNECT.md).
- A GitHub account. If you don't have one, [sign up for free](https://github.com/signup). You'll use it to sign in to Vercel.
- An app that stores passwords in encrypted form. The Passwords app on iPhone and Mac or Google Password Manager will do.
- A smartphone with the Naver app signed in to your own account. Naver's two-step verification needs it in the next part.

Vercel provides the web address, and sign-in is built into the server. You can skip buying a domain and setting up Cloudflare.

### 1. Create a private repository under your GitHub account

A GitHub repository stores the server's program files. Vercel creates a **new private repository in your own account**. You don't need to create one on GitHub or click Fork.

1. Open the link below. If asked to sign in, choose "Continue with GitHub" and use your own GitHub account.

   [Create a new project on Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fchaeho95%2Fnaver-mail-kit&repository-name=my-naver-mail&project-name=my-naver-mail)

2. Leave "cloning from GitHub" unchanged and check these three fields.

   | Field                   | What to choose                                                                                                                                                                                                                                                              |
   | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Git Scope               | Select your personal GitHub account. If the list is empty, click "Add GitHub Scope" to link your GitHub account. You'll need this if you signed up for Vercel with Google or email. Hobby can't deploy private repositories that belong to a company or group organization. |
   | Private Repository Name | `my-naver-mail` is filled in. If the field is empty, enter it yourself. If you already use that name, enter another. Leave out the account name and slash.                                                                                                                  |
   | Vercel Team             | Select your own workspace marked "Hobby".                                                                                                                                                                                                                                   |

3. If you see a visibility switch beside the repository name, set it to "Private".
4. Leave the other settings alone and click "Create". Deployment starts right away. Deploying means putting the program on the server and starting it. If a separate "Deploy" button appears, click that too.
5. Deployment is finished when you see "Deployed to Production". Click "Continue to Project" to open your project.
6. Open the new repository on GitHub. You should see **Private** beside its name. If it says Public, [make it private](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) before entering any secrets.
7. Return to your Vercel project. Under "Domains", open the Production address in a new tab. This is your server address. It can differ from the repository name, so use the exact address shown.
8. Switch to English. When you see "Set up your server", bookmark the page. Leave the Vercel and server tabs open.

Sign-in is disabled on Preview deployments. Anyone can open the Production address, but reading mail requires authentication. Keep passwords, keys, tokens and populated `.env` files out of GitHub, even in a private repository.

### 2. Connect a Redis database

Redis is the database where your server keeps encrypted sign-in details and progress. You'll connect the free plan from a company called Upstash inside Vercel.

1. Open "Storage" in your Vercel project and click "Create Database". The button may say "Create Storage".
2. Under "Upstash", select "Upstash for Redis" and click "Continue". Skip "Redis (Official Redis for Vercel)", which is another company's product. If Upstash isn't listed, click "Install" in [Upstash's integration guide](https://upstash.com/docs/redis/howto/vercelintegration).
3. If asked about an account, choose "Create New Upstash Account". You can't create a free database in an existing Upstash account that has a payment method.
4. Change "Primary Region" to "Tokyo, Japan (Northeast)", which is close to Korea. Washington, D.C. is selected at first. Leave "Read Regions" empty and "Eviction" off.
5. Choose the "Free" plan. "Auto Upgrade" is **on at first, so be sure to turn it off.** If you see "Prod Pack" or paid backups, turn those off too.
6. Click "Continue". If the confirmation screen shows "Free", click "Create". If "Free" is missing or you're asked for a payment method, stop and [review costs and limits](#security).
7. When you see "Your Upstash database is ready to use", click "Continue" and choose the project you just created. Under "Environments", deselect "Preview" and "Development" to leave only "Production". Keep "Sensitive" on, leave the name field blank and click "Connect".
8. Open "Environment Variables" in the project. You're connected if `KV_REST_API_URL` and `KV_REST_API_TOKEN` are listed. You don't need to reveal or copy the values.

### 3. Save the encryption key and setup code

> [!WARNING]
> Already installed this server? Don't generate a new key. Changing the key locks you out of your stored account data. Check your Production address, environment variables and Redis connection first.

You'll create the two values below and save them as environment variables in Vercel. The server reads these settings when it starts.

| Name               | Purpose                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------- |
| `NMAIL_VAULT_KEY`  | The encryption key. Your server uses it to encrypt account and sign-in details, and needs it after setup too. |
| `NMAIL_SETUP_CODE` | The setup code. You enter it once to register your Naver account and remove it afterward.                     |

1. In your server tab, choose "I am setting it up for the first time". You've already done the Redis step, so click "Connected, next" there. Then click "Generate setup values" and your browser creates both values in this tab. Your server settings haven't changed yet.
2. Click "Copy" beside each name and save the two values separately in a password manager. Only the names appear on screen. You can no longer copy them here after 10 minutes, or once you reload the page or click "Clear values". Values copied to your clipboard aren't cleared automatically. Once you've saved them, click "Saved, next" for buttons that copy each name and value. Keep this tab open.
3. Go to your Vercel tab, open "Environment Variables" in the project's left menu and click "Add Environment Variable". If the menu isn't there, look inside "Settings".
4. Enter `NMAIL_VAULT_KEY` in the name field. In your server tab, copy the value with this name, then paste it into the value field in Vercel.
5. Click "Add new variable" for another row and fill in `NMAIL_SETUP_CODE` the same way.
6. Check that the type is [Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables) and that only "Production" is selected, then click "Save". If you see a "Sensitive" switch, turn it on.

**To add or change environment variables, sign in to Vercel with an account that can edit this project's settings.** Someone else can open your server address and generate values, but that leaves your project unchanged.

Keep both values out of GitHub and AI chats. If your setup code leaks before you register your Naver account, someone else could register first. In that case, stop and [check recovery steps](NAVER.en.md#help).

### 4. Apply your settings

[Environment variable changes](https://vercel.com/docs/environment-variables/managing-environment-variables) apply only to new deployments. Redeploy after you save the values.

1. Click "Redeploy" in the notice that appears after you save. If the notice is gone, open "Deployments", click the three dots (⋯) next to the "Production" deployment and select "Redeploy".
2. In the confirmation window, check that "Production" is selected and click "Redeploy" again. Vercel may ask for a code to verify it's you.
3. When the status changes to "Ready", open your server from your bookmarks. Avoid old deployments and Preview addresses.
4. Your server is ready when you see "Connect Naver Mail". Next, [register your Naver account](NAVER.en.md#naver).

If you still see "Set up your server", check the names of the four environment variables on this page and that "Production" is selected, then redeploy.

## OAuth

OAuth lets you grant chosen permissions to an AI without giving it your Naver password. When you add your server address to an AI, your server opens an approval page.

### 1. Add your server address to your AI

1. Once you've [connected Naver Mail](NAVER.en.md#naver), open "My AI" in your server's menu and click "Copy MCP URL". The address ends in `/api/agent-mcp`.
2. Open the guide for your AI, [ChatGPT](CONNECT.md#chatgpt), [Claude](CONNECT.md#claude) or [Gemini](CONNECT.md#gemini), and paste in the address.
3. Choose "OAuth" for authentication. The AI registers automatically (DCR), so leave "Client ID" and "Client secret" blank.

### 2. Choose permissions on the approval page

1. When your server opens, check the address bar, AI name and return address. Click "Deny" if you didn't start the request.
2. Use the table below to choose only the permissions you need. Mail access alone is enough to start.
3. Click "Allow connection". If you signed in more than five minutes ago, you'll need to use your passkey again. The connection request also expires after five minutes. If it does, start again from your AI.
4. Return to your AI and [ask what mail has arrived](CONNECT.md#practice).

| Permission              | What your AI can do                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mail access `mail:read` | The AI can repeatedly request folder names, message counts, subjects, read status and message excerpts. Your server doesn't ask you about each message. |
| Requests `mail:prepare` | Off by default. When enabled, the AI can request moves, read status changes and sends. They run [after you approve them](NAVER.en.md#approval).         |

Asking for subjects only still leaves the AI with permission to request excerpts. If you have a lot of sensitive mail, check [where your mail goes](#security) before allowing access. [Automatic approval](NAVER.en.md#approval), which skips the review, is a separate setting. Background sorting doesn't need it.

Finish approval in the browser where you started and keep approval links private. When you allow a new connection, the server tries to email your Naver address. The connection stays active even if the email doesn't arrive.

### How long does a connection last?

Your server sign-in lasts 15 minutes. AI connections are separate. An AI that renews access automatically can stay connected for up to 30 days from your approval. Without renewal, access ends after 15 minutes. Reconnect from your AI when it expires.

**Signing out does not revoke AI access.** To stop reads too, [disconnect the AI on your server](NAVER.en.md#help) and remove it in the AI service.

## Security

### When could I be charged?

**If you only use Vercel Hobby and Upstash Redis Free and haven't added a payment method, going over a limit stops the server or rejects requests instead of creating a bill.** Charges come from choosing a paid plan or add-on or from adding a payment method.

| Service                                                 | Free when                                                                    | If you exceed the free limit                                                      | When it costs money                            |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------- |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby)     | Personal or non-commercial use                                               | You usually can't use that feature for 30 days. Your whole account can also stop. | You switch to Pro or buy an add-on             |
| [Upstash Redis Free](https://upstash.com/pricing/redis) | 1 database, 500,000 commands and 10 GB of transfer per month, 250 MB of data | Commands are rejected. Sign-in and mail access stop too.                          | You choose a paid plan or add a payment method |
| GitHub                                                  | Private repository in a personal account                                     | This server doesn't use paid GitHub features.                                     | You turn on a paid feature yourself            |
| ChatGPT, Claude, Gemini                                 | Depends on your AI plan                                                      | Each service applies its own usage limits.                                        | Subscriptions and separate API usage           |

This project charges no license fee. You don't need to buy a domain if you use the Vercel address.

**Estimates are for planning only. Free operation is not guaranteed.** We checked these terms in each company's official documentation on January 2, 2027. Prices and limits can change, so check again before deploying and before a large job. If you're unsure whether your use is personal, read [Vercel's terms](https://vercel.com/legal/terms).

### When a free server stops

- If Vercel pauses your account, your other projects in that account stop too. It [doesn't restart automatically](https://vercel.com/docs/errors/deployment_paused) after 30 days, so you'll need to contact Vercel support.
- Upstash [deletes free databases that get no requests for about 30 days](https://upstash.com/docs/redis/help/faq). It sends two warning emails first. To keep your server, sign in to it at least once a month. If the database is already gone, follow [troubleshooting](NAVER.en.md#help).

### If you use a paid plan

- [Vercel Pro](https://vercel.com/docs/plans/pro-plan) costs $20 per month plus tax. It includes $20 of usage credit, and usage beyond that is billed.
- Setting an amount in [Vercel Spend Management](https://vercel.com/docs/spend-management) doesn't stop usage. Your server stops only if you turn on "Pause production deployments". Vercel checks every few minutes, so spending can go slightly over. Services bought through the Marketplace, such as Upstash, don't count toward this budget.
- A [Pro trial](https://vercel.com/docs/plans/pro-plan/trials) ends after 14 days or when you exceed its limits. Without a payment method, you return to Hobby at no charge. With one, billing starts right away.
- [Adding a payment method](https://upstash.com/docs/redis/howto/upgrade-database) to Upstash switches every free database in that account to pay-as-you-go. It costs $0.20 per 100,000 commands, and you can set a monthly budget for each database.
- Upstash's "Prod Pack" costs $200 per month for each database. This server doesn't need it.

Alerts alone do not cap spending. Stopping a job leaves accrued charges and separate subscriptions in place.

### How does mail volume affect usage?

**The two examples below model 5,000 and 20,000 messages per month.** They don't promise how many messages you can process for free. We assumed Vercel Hobby and Upstash Redis Free accounts used only for this server, sorting one folder.

| Estimated monthly resources for sorting |   5,000 messages |   20,000 messages | Free allowance |
| --------------------------------------- | ---------------: | ----------------: | -------------: |
| Background function calls               |              100 |               400 |      1,000,000 |
| Queue operation units                   |            1,000 |             4,000 |      1,000,000 |
| Active CPU                              |  About 9 minutes |  About 34 minutes |        4 hours |
| Provisioned memory                      | About 4 GB-hours | About 14 GB-hours |   360 GB-hours |
| Redis commands                          |     About 13,000 |      About 50,000 |        500,000 |

In the 20,000-message example, CPU uses the largest share of a free allowance at about 14%. Redis commands use about 10%.

The simulation read one folder in batches of 100 and moved mail to up to six destinations, and we added a margin. We assumed two function calls per 100 messages, with ten queue operations, five CPU seconds and 2 GB of memory for 60 seconds per call. CPU and memory are rounded up. Redis figures are about twice the simulated counts. We did not measure real bills.

**More source folders use more, even with the same 5,000 messages.** Comparing one folder with 100 folders of 50 messages each, simulated deliveries rose from 50 to 100 and the app's estimate of Redis commands rose from 6,142 to 12,248. These counts exclude the margin in the table.

### How much does everyday use take?

In simulations, each request from an AI used 4 to 5 Redis commands, and a request that groups a list used 16. Loading your server page once used 14, and moving between its menus used no more.

As a generous example, suppose you ask your AI 50 questions a day, each question sends five requests to the server and every request uses 16 commands. Adding ten visits a day to the management page gives about 125,000 commands per month, or 25% of the free limit. The real number of requests depends on your AI.

Neither estimate includes sign-in, other projects in the same account, data transfer, slow responses or retries. Naver may also limit access.

[Vercel Hobby allowances](https://vercel.com/docs/plans/hobby) | [Queue pricing](https://vercel.com/docs/queues/pricing) | [Upstash pricing](https://upstash.com/pricing/redis) | [Test conditions](https://github.com/chaeho95/naver-mail-kit/blob/main/VERIFICATION.md)

### Check your allowance before a large job

1. Sort one small folder first.
2. Before and after, open "Usage" in your Vercel project and compare CPU, memory, function calls, queues and transfer. In Upstash, check the commands and bandwidth for your database.
3. Open "Usage" in your server's menu, click "Refresh" and check "Monthly Redis usage". When any figure reaches 80% of its threshold below, a warning also appears on "Home".

| Monthly estimates for this server   | Early warning | Sorting pause threshold |
| ----------------------------------- | ------------: | ----------------------: |
| Redis commands                      |       240,000 |                 300,000 |
| Sorting steps                       |         1,600 |                   2,000 |
| Estimated Redis traffic for sorting |        3.2 GB |                    4 GB |

Steps count attempts to process a batch of mail, including retries. Counters start over on the first of each month at midnight UTC. They leave out other apps, so check your remaining allowance in Vercel and Upstash. At 400,000 Redis commands, a separate warning says you've used 80% of the free limit.

**Approved jobs keep running and using resources after you close the chat.** To stop one, open "Sorting" in your server's menu and click "Stop sorting". A move in progress may still finish.

### When background sorting pauses

Your server pauses background sorting when it reaches a threshold above, or when the next batch would take estimated traffic over 4 GB. The app sets these thresholds to stop before the free limits. They don't cap your bill. Check your usage, then follow the steps to [resume sorting](NAVER.en.md#approval).

### Who pays if I choose a paid plan by mistake?

**You are generally responsible for charges incurred when you select a paid plan or add-on or register a payment method on your account, including by mistake.** If you notice one, check these right away.

1. For Vercel, check your current plan under "Billing" in the team's "Settings". Clicking "Cancel Pro" [returns you to Hobby](https://vercel.com/docs/plans/pro-plan#downgrading-to-hobby). If you bought an add-on by mistake, contact [Vercel support](https://vercel.com/help) immediately.
2. For Upstash, check the database's plan under "Storage" in Vercel. If you signed up with Upstash directly, check billing in the Upstash console.
3. Each company decides on refunds under its own terms. This project can't cancel a payment or refund it for you.

### Email security alerts

Once you verify your email and register your first passkey, the server tries to send alerts only to your own Naver address. Your Naver account sends them, so you don't need a separate email service. Alerts contain no passwords, verification codes, recovery codes, sign-in links or attachments.

| When it arrives            | What it means                                                                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation complete      | You verified your email and registered your first passkey. Deploying on Vercel alone sends nothing.                                                                                             |
| Passkey recovered          | Registering a new passkey ended previous sessions and disconnected all AIs.                                                                                                                     |
| AI connection approved     | It names the AI and the permissions you granted.                                                                                                                                                |
| Automatic approval changed | Someone enabled, edited or turned off automatic approval. Disconnect the AI immediately if it wasn't you.                                                                                       |
| Repeated failures          | Setup code, passkey, recovery code or MCP checks failed five times in five minutes. It doesn't mean that anyone signed in.                                                                      |
| Reused credentials         | A used authorization code or refresh token was submitted again, so the server blocked that connection. A refresh token resent within 30 seconds of its use counts as a retry and isn't blocked. |

Repeated failure alerts are at least 30 minutes apart and reuse alerts at least one minute apart, with up to five emails of each type per 24 hours. Automatic approval changes send up to ten per 24 hours. The server keeps blocking suspicious access after it reaches an email limit.

If an email doesn't arrive, open "Security" in your server's menu. It lists the latest eight alerts from the past 24 hours. "Accepted by mail server" means Naver accepted the message for delivery. Spam filters, outages and limits can delay or drop alerts, so check this page as well.

If you don't recognize an event, open your server from your bookmarks and see how to [disconnect or recover](NAVER.en.md#help). If a similar email contains a link, this server didn't send it. Don't open the link.

### Where does my mail go?

| Place                         | What it receives or keeps                                                                                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The AI you connect            | Folder names, message counts, subjects, received times, read status and message excerpts that the AI requests. The AI company keeps conversations under its own policy.           |
| Your Vercel server            | It reads mail while handling a request. The encryption key is in its environment variables.                                                                                       |
| Your Redis database           | The app password, passkey public key, authorization state, automatic approval rules and sorting positions, encrypted with AES-256-GCM. Usage and request counts aren't encrypted. |
| Your GitHub repository        | Only the server program.                                                                                                                                                          |
| The developer of this project | Nothing. The server has no feature that sends data to the developer.                                                                                                              |

- Redis never stores the bodies or attachments of incoming mail. Requests waiting for approval are the only exception for message details. The server encrypts the IDs of messages to change, or the recipient and text of a new message, and keeps them for up to 15 minutes.
- If you use a dot in ChatGPT or Claude Duet, your mail can be read without a request from you. If you don't want that, see [what to check before automating](CONNECT.md#automate), then pause the feature or disconnect it.
- When the AI requests a message body, the server sends the first part of one message as text, up to 4,000 characters. It doesn't send attachments.
- Subjects and bodies are sent as they are so that your AI can tell what each message is. That includes payment amounts, hospital bookings and salary notices. Only verification codes, passwords, resident registration numbers, card and account numbers, your Naver ID and the details of links are replaced with "[민감 정보 보호]" (Sensitive information hidden). The filter works automatically and can miss some values.
- When you approve background sorting, the server encrypts and keeps the folder range, rules, progress and IDs of messages being processed. It deletes the working list and rules when the job finishes or you stop it. Vercel's queue only receives a signed job number.
- The server blocks repeated automatic requests by comparing hashes of their contents. Duplicate moves and read status changes are blocked for 15 minutes, and automatic sends for 24 hours.

### Check data settings at your AI company and Vercel

Whether your conversations are used to train AI depends on the company and your settings. Check these before you connect your mail. Setting names follow the official pages as of January 2, 2027.

| Service                                                                                                         | Setting to check                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ChatGPT](https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt)                                 | In "Settings", open "Data controls" and check "Improve the model for everyone". It's on by default for Free, Plus and Pro personal accounts.                                                                                                                                                                                              |
| [Claude](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings) | In "Settings", open "Privacy" and check "Help Improve our AI models".                                                                                                                                                                                                                                                                     |
| [Gemini](https://support.google.com/gemini/answer/13594961?hl=en)                                               | Custom apps require "Gemini History" to be on. People review some conversations, and Google keeps those for up to three years even if you delete your history.                                                                                                                                                                            |
| [Vercel](https://vercel.com/changelog/updates-to-terms-of-service-march-2026)                                   | By default, Hobby and Pro trials let Vercel train AI on your code, build records and traffic statistics, and share your code with AI companies. To stop this, open "Data Preferences" in the team's "Settings" and switch to "Opt-Out". Vercel says it anonymizes and redacts personal information, environment variables and keys first. |

Turning a setting off doesn't undo use that has already happened.

### Use your server safely

1. Turn on two-factor authentication for GitHub and Vercel. Anyone who can change your Vercel project can edit the server code and read the encryption key.
2. Keep the encryption key and recovery code only in a password manager. Never paste them into GitHub, email or an AI chat. Don't add the encryption key to Preview environments.
3. Start with mail access only and leave automatic approval off. With automatic sending allowed, the AI can send message content to the addresses you registered.
4. Don't ask an AI to read verification emails, financial details or messages with passwords.
5. Email can contain instructions written to trick an AI. If your AI tries to move or send something you didn't ask for, click "Reject".
6. [Disconnect](NAVER.en.md#help) any AI you don't recognize or no longer use.

Your server address is public, but reading mail requires authentication. The server limits request size, concurrent requests, sign-in attempts and the number of pending approvals.

### If traffic suddenly rises

Requests that fail authentication still use your free allowance. Open "Firewall" in your Vercel project to see which address gets the most requests. If it's the management address `/api/owner`, try adding a limit.

1. In "Firewall", click "Configure" and select "+ New Rule".
2. Set the condition to "Request Path" "Equals" `/api/owner`.
3. Choose "Rate Limit" as the action, with IP as the key, 60 seconds as the "Time Window" and 60 as the "Request Limit". If a pricing notice appears, read it and click "Continue".
4. Click "Save Rule" and "Review Changes", then "Publish" to apply it.

Hobby allows one [rate limiting rule](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) per project and includes 1,000,000 requests that pass the rule. Several people can reach an AI from the same IP, so a limit on every address can break normal connections. [Attack Mode](https://vercel.com/docs/vercel-firewall/attack-mode) asks visitors for a browser check, which can block your AI while it's on. It turns off after the time you choose, which is 1, 6 or 24 hours.
