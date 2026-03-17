# Remotion Telegram Bot

Generate videos from your phone using Telegram + Remotion Lambda.

**No computer needed.** Everything below can be done from a phone browser.

---

## How it works

```
You (Telegram) → Bot Server (Railway) → Remotion (AWS Lambda)
                                      ← webhook with video URL
               ← Bot sends video back
```

Send a text message to your Telegram bot, get a video back in seconds.

---

## Setup (all from your phone)

### Step 1: Create the Telegram bot (2 min)

1. Open Telegram
2. Search for `@BotFather`
3. Send `/newbot`
4. Choose a name and username
5. Copy the **bot token** (looks like `123456:ABC-DEF...`)

### Step 2: Create an AWS account & IAM user (10 min)

1. Go to [aws.amazon.com](https://aws.amazon.com) in your phone browser
2. Create an account (or sign in)
3. Go to **IAM** → **Users** → **Create user**
4. Attach the policy from [Remotion Lambda docs](https://www.remotion.dev/docs/lambda/permissions)
5. Create an **access key** → copy `Access Key ID` and `Secret Access Key`

### Step 3: Fork and deploy to Railway (5 min)

1. Go to [github.com](https://github.com) in your phone browser
2. Fork this repo (or create a new repo and push this code)
3. Go to [railway.com](https://railway.com) → sign in with GitHub
4. **New Project** → **Deploy from GitHub Repo** → select your fork
5. Set the **root directory** to `packages/telegram-bot-example` (or `/` if you extracted it to its own repo)
6. Go to **Variables** and add:

   ```
   TELEGRAM_BOT_TOKEN=your-bot-token
   AWS_ACCESS_KEY_ID=your-key
   AWS_SECRET_ACCESS_KEY=your-secret
   REMOTION_AWS_REGION=us-east-1
   WEBHOOK_SECRET=any-random-string
   ```

7. Railway will build and deploy automatically

### Step 4: Deploy Remotion to Lambda (5 min)

You need to run the setup script once. Two options:

**Option A: Use Railway's shell** (in phone browser)
1. In Railway dashboard → your service → **Shell** tab
2. Run: `npx tsx src/setup-lambda.ts`
3. Copy the output values for `REMOTION_FUNCTION_NAME` and `REMOTION_SERVE_URL`
4. Add them as environment variables in Railway

**Option B: Add a /setup route** (already included)
1. Temporarily add a setup route — the code already has `/setup/webhook`
2. You can add a similar route for Lambda setup if you prefer hitting a URL

### Step 5: Register the Telegram webhook (1 min)

1. Find your Railway app's public URL (shown in the Railway dashboard, looks like `your-app.up.railway.app`)
2. Visit this URL in your phone browser:
   ```
   https://your-app.up.railway.app/setup/webhook
   ```
3. You should see `{"ok": true}`

### Step 6: Test it!

1. Open Telegram
2. Find your bot (search by the username you chose)
3. Send: `Hello World`
4. Wait ~15 seconds
5. Receive a video!

---

## Usage

| Message | Result |
|---------|--------|
| `Hello World` | Video with title "Hello World" |
| `Happy Birthday\|From the team` | Video with title + subtitle (use `\|` separator) |
| `/start` | Welcome message |
| `/status` | Bot status check |

---

## Customization

Edit `src/Composition.tsx` to change the video template. Push to GitHub and Railway auto-redeploys.

After changing the composition, redeploy to Lambda:
- Railway shell → `npx tsx src/setup-lambda.ts`
- Update `REMOTION_SERVE_URL` if it changed

---

## Cost

- **Railway**: Free tier available, or ~$5/month
- **AWS Lambda**: ~$0.01-0.05 per video render
- **S3**: Minimal storage costs

For a personal bot, expect < $5/month total.

---

## Troubleshooting

**Bot doesn't respond:**
- Check Railway logs (dashboard → your service → **Logs** tab)
- Verify `TELEGRAM_BOT_TOKEN` is correct
- Re-register webhook: visit `https://your-app.up.railway.app/setup/webhook`

**Render fails:**
- Check that `REMOTION_FUNCTION_NAME` and `REMOTION_SERVE_URL` are set
- Verify AWS credentials have the right permissions
- Check Railway logs for error details

**Video too large for Telegram:**
- Telegram bots can send files up to 50MB
- For longer videos, reduce resolution or duration in `src/Root.tsx`
