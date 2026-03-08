# Gmail SMTP Setup Guide for LNPC Marketplace

## Step 1: Enable 2-Factor Authentication
1. Go to your Google Account settings
2. Navigate to Security
3. Enable 2-Step Verification
4. Complete the verification process

## Step 2: Generate App Password
1. Go to [Google App Passwords](https://myaccount.google.com/apppasswords)
2. Click on "Select app" and choose "Mail"
3. Click on "Select device" and choose "Other (Custom name)"
4. Enter "LNPC Marketplace" as the name
5. Click "Generate"
6. Copy the 16-character app password (it looks like: xxxx xxxx xxxx xxxx)

## Step 3: Update Environment Variables
Update your `.env` file with your Gmail credentials:

```env
# Gmail SMTP Configuration
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your-16-character-app-password
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
```

## Step 4: Test Email Functionality
The system will automatically send emails for:
- ✅ Purchase confirmations
- ✅ Project submission confirmations  
- ✅ Welcome emails for new users

## Security Notes
- Never use your regular Gmail password - always use App Passwords
- Keep your app password secure and never commit it to version control
- Consider using environment-specific email addresses for different environments
- Monitor your Gmail account for any suspicious activity

## Troubleshooting
- **Authentication Failed**: Ensure 2FA is enabled and app password is correct
- **Emails Not Sending**: Check console logs for detailed error messages
- **Gmail Security**: If emails are blocked, check Gmail's security settings
- **Rate Limiting**: Gmail has daily sending limits (typically 500 emails/day)

## Alternative: Using Environment Variables
For production, consider using:
- Google Workspace email (higher limits)
- SendGrid or other email service providers
- AWS SES for better scalability