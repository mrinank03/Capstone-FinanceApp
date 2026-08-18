/**
 * Email Service using Resend
 * 
 * Handles sending transactional emails (password reset, etc.)
 */

import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY || '');

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'FinCraft Support <onboarding@resend.dev>';

/**
 * Send a password reset email with a reset link
 */
export async function sendPasswordResetEmail(
    to: string,
    resetUrl: string
): Promise<void> {
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 40px 20px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 480px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.07);">
                    
                    <!-- Header -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%); padding: 32px 40px; text-align: center;">
                            <div style="font-size: 32px; margin-bottom: 8px;">🪙</div>
                            <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">FinCraft</h1>
                        </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                        <td style="padding: 40px 40px 32px;">
                            <h2 style="margin: 0 0 16px; color: #1e293b; font-size: 20px; font-weight: 600;">Reset Your Password</h2>
                            <p style="margin: 0 0 24px; color: #475569; font-size: 15px; line-height: 1.6;">
                                We received a request to reset your password. Click the button below to choose a new one. This link expires in <strong>15 minutes</strong>.
                            </p>
                            
                            <!-- CTA Button -->
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td align="center" style="padding: 8px 0 24px;">
                                        <a href="${resetUrl}" target="_blank" style="display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%); color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 10px; letter-spacing: 0.3px;">
                                            Reset Password
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin: 0 0 16px; color: #94a3b8; font-size: 13px; line-height: 1.5;">
                                If you didn't request this, you can safely ignore this email. Your password won't change.
                            </p>

                            <!-- Fallback link -->
                            <div style="background-color: #f8fafc; border-radius: 8px; padding: 16px; margin-top: 16px;">
                                <p style="margin: 0 0 8px; color: #64748b; font-size: 12px; font-weight: 500;">Button not working? Copy this link:</p>
                                <p style="margin: 0; word-break: break-all; color: #6366f1; font-size: 12px;">${resetUrl}</p>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding: 24px 40px 32px; border-top: 1px solid #e2e8f0; text-align: center;">
                            <p style="margin: 0; color: #94a3b8; font-size: 12px;">
                                © ${new Date().getFullYear()} FinCraft — Learn finance the fun way 🚀
                            </p>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;

    const textContent = `Reset Your Password

We received a request to reset your FinCraft password.

Click here to reset: ${resetUrl}

This link expires in 15 minutes.

If you didn't request this, you can safely ignore this email.

— FinCraft Team`;

    try {
        const { error } = await resend.emails.send({
            from: FROM_EMAIL,
            to: [to],
            subject: 'Reset your FinCraft password',
            html: htmlContent,
            text: textContent,
        });

        if (error) {
            console.error('Resend error:', error);
            throw new Error(`Failed to send email: ${error.message}`);
        }

        console.log(`✅ Password reset email sent to ${to}`);
    } catch (err) {
        console.error('Email send error:', err);
        throw err;
    }
}
