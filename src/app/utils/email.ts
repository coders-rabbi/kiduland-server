import nodemailer from 'nodemailer';
import configs from '../configs';

export const transporter = nodemailer.createTransport({
  host: configs.emailHost,
  port: configs.emailPort,
  secure: configs.emailSecure,
  auth: {
    user: configs.email,
    pass: configs.emailPassword,
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
} as nodemailer.TransportOptions);

const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verify Your Email</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table role="presentation" style="width: 100%; border-collapse: collapse;">
        <tr>
            <td align="center" style="padding: 40px 0;">
                <table role="presentation" style="width: 600px; max-width: 100%; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                    <!-- Header -->
                    <tr>
                        <td style="padding: 40px 40px 30px; text-align: center; border-bottom: 1px solid #e5e7eb;">
                            <h1 style="margin: 0; font-size: 24px; font-weight: 600; color: #111827;">Verify Your Email Address</h1>
                        </td>
                    </tr>
                    <!-- Content -->
                    <tr>
                        <td style="padding: 40px;">
                            <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                                Thank you for signing up! To complete your registration, please verify your email address by entering the code below:
                            </p>
                            <!-- OTP Code -->
                            <table role="presentation" style="width: 100%; margin: 30px 0;">
                                <tr>
                                    <td align="center">
                                        <div style="display: inline-block; padding: 16px 32px; background-color: #f3f4f6; border-radius: 8px; border: 2px dashed #d1d5db;">
                                            <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #111827; font-family: 'Courier New', monospace;">{{OTP_CODE}}</span>
                                        </div>
                                    </td>
                                </tr>
                            </table>
                            <p style="margin: 20px 0 0; font-size: 14px; line-height: 20px; color: #6b7280; text-align: center;">
                                This code will expire in <strong>5 minutes</strong>
                            </p>
                        </td>
                    </tr>
                    <!-- Footer -->
                    <tr>
                        <td style="padding: 30px 40px; background-color: #f9fafb; border-top: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
                            <p style="margin: 0 0 10px; font-size: 12px; line-height: 18px; color: #6b7280;">
                                If you didn't request this email, you can safely ignore it.
                            </p>
                            <p style="margin: 0; font-size: 12px; line-height: 18px; color: #9ca3af;">
                                © 2025 Part Timer. All rights reserved.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
`;

const approvalHtmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{SUBJECT}}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table role="presentation" style="width: 100%; border-collapse: collapse;">
        <tr>
            <td align="center" style="padding: 40px 0;">
                <table role="presentation" style="width: 600px; max-width: 100%; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                    <tr>
                        <td style="padding: 40px 40px 30px; text-align: center; border-bottom: 1px solid #e5e7eb;">
                            <h1 style="margin: 0; font-size: 24px; font-weight: 600; color: #111827;">{{SUBJECT}}</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 40px;">
                            <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                                {{GREETING}}
                            </p>
                            <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                                {{BODY}}
                            </p>
                            <table role="presentation" style="width: 100%; margin: 30px 0;">
                                <tr>
                                    <td style="padding: 20px; background-color: #f9fafb; border-radius: 8px; text-align: center;">
                                        <p style="margin: 0 0 6px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6b7280;">Registration ID</p>
                                        <span style="font-size: 24px; font-weight: 700; letter-spacing: 2px; color: #111827; font-family: 'Courier New', Courier, monospace;">{{REGISTRATION_ID}}</span>
                                    </td>
                                </tr>
                            </table>
                            <p style="margin: 0; text-align: center;">
                                <a href="{{TRACK_URL}}" style="display: inline-block; padding: 14px 32px; background-color: #006A4E; border-radius: 8px; color: #ffffff; font-size: 15px; font-weight: 600; text-decoration: none;">Track your application</a>
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 30px 40px; background-color: #f9fafb; border-top: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
                            <p style="margin: 0; font-size: 12px; line-height: 18px; color: #9ca3af;">
                                &copy; Health Bootcamp. All rights reserved.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
`;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character] as string);

export interface IApprovalEmail {
  /** Recipient — the contact the registration was verified against. */
  to: string;
  /** Recipient's name, falling back to the organization name. */
  recipientName: string;
  registrationId: string;
  /** `Sponsor` / `Exhibitor` — used in the body copy. */
  role: string;
  /** Deep link to the public status page for this registration. */
  trackUrl: string;
  decision?: 'APPROVED' | 'REJECTED';
  reviewNote?: string | null;
}

/**
 * Sends the "your application was approved" notice. Deliberately separate from
 * `sendOTPEmail` — that template is hardcoded to a verification-code layout and
 * an expiry countdown, neither of which apply here.
 *
 * Resolves even when delivery ultimately fails, so callers can treat a
 * notification problem as non-fatal.
 */
export const sendApprovalEmail = async (payload: IApprovalEmail): Promise<void> => {
  const { to, recipientName, registrationId, role, trackUrl, decision = 'APPROVED', reviewNote } = payload;
  const approved = decision === 'APPROVED';

  const html = approvalHtmlTemplate
    .replace(/\{\{SUBJECT\}\}/g, approved ? 'Application Approved' : 'Application Update')
    .replace(/\{\{GREETING\}\}/g, `Dear ${escapeHtml(recipientName)},`)
    .replace(
      /\{\{BODY\}\}/g,
      approved
        ? `Congratulations! Your ${escapeHtml(role.toLowerCase())} registration has been approved. Our team will contact you with the next steps for the event.`
        : `We are sorry, but your ${escapeHtml(role.toLowerCase())} registration was not approved.${reviewNote ? ` Review note: ${escapeHtml(reviewNote)}` : ''}`,
    )
    .replace(/\{\{REGISTRATION_ID\}\}/g, escapeHtml(registrationId))
    .replace(/\{\{TRACK_URL\}\}/g, escapeHtml(trackUrl));

  const mail = {
    from: `"Health Bootcamp" <${configs.email ?? configs.adminEmail}>`,
    to,
    subject: `${approved ? 'Application Approved' : 'Application Update'} — ${registrationId}`,
    html,
  };

  // One retry smooths over transient SMTP/network blips
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await transporter.sendMail(mail);
      return;
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  throw lastError;
};

export const sendOTPEmail = async (to: string, otp: string): Promise<void> => {
  const emailContent = htmlTemplate.replace('{{OTP_CODE}}', otp);

  const mail = {
    // Send from the authenticated account — providers reject a mismatched From address
    from: `"Health Bootcamp" <${configs.email ?? configs.adminEmail}>`,
    to,
    subject: 'Verify Your Email Address',
    html: emailContent,
  };

  // One retry smooths over transient SMTP/network blips
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await transporter.sendMail(mail);
      return;
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  throw lastError;
};

/**
 * KiduLand "forgot password" email: a button with the one-time reset link.
 * The link carries the raw token; the database keeps only its hash.
 */
export const sendPasswordResetEmail = async (
  to: string,
  learnerName: string,
  resetUrl: string,
  validMinutes: number,
): Promise<void> => {
  const name = escapeHtml(learnerName);
  const url = escapeHtml(resetUrl);
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Reset your KiduLand password</title></head>
<body style="margin:0;padding:0;background:#f4f1ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table role="presentation" style="width:100%;border-collapse:collapse;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" style="width:560px;max-width:100%;background:#ffffff;border-radius:16px;box-shadow:0 4px 18px rgba(80,50,160,0.10);border-collapse:separate;">
        <tr><td style="padding:28px 32px 18px;text-align:center;background:linear-gradient(135deg,#8b5cf6,#ec4899);border-radius:16px 16px 0 0;">
          <div style="font-size:28px;font-weight:800;color:#ffffff;letter-spacing:0.5px;">KiduLand</div>
          <div style="font-size:13px;color:#fde7ff;margin-top:4px;">Play · Learn · Explore</div>
        </td></tr>
        <tr><td style="padding:30px 32px 8px;">
          <h1 style="margin:0 0 14px;font-size:22px;color:#1f2547;">Reset your password</h1>
          <p style="margin:0 0 14px;font-size:15px;line-height:23px;color:#4b5375;">Hello,</p>
          <p style="margin:0 0 22px;font-size:15px;line-height:23px;color:#4b5375;">We got a request to reset the password of the KiduLand account for <strong>${name}</strong>. Click the button below to choose a new password.</p>
          <table role="presentation" style="margin:0 auto 22px;"><tr><td align="center" style="border-radius:12px;background:#8b5cf6;">
            <a href="${url}" target="_blank" style="display:inline-block;padding:14px 30px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">Set a new password</a>
          </td></tr></table>
          <p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#6b7280;text-align:center;">This link works once and expires in <strong>${validMinutes} minutes</strong>.</p>
          <p style="margin:0 0 22px;font-size:12px;line-height:18px;color:#9ca3af;text-align:center;word-break:break-all;">If the button doesn't work, copy this link into your browser:<br><a href="${url}" style="color:#8b5cf6;">${url}</a></p>
        </td></tr>
        <tr><td style="padding:18px 32px 24px;background:#faf9ff;border-top:1px solid #ece8fb;border-radius:0 0 16px 16px;">
          <p style="margin:0;font-size:12px;line-height:18px;color:#6b7280;">Didn't ask for this? You can ignore this email: your password stays the same.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const mail = {
    from: `"KiduLand" <${configs.email ?? configs.adminEmail}>`,
    to,
    subject: 'Reset your KiduLand password',
    text: `Hello,\n\nTo reset the password of the KiduLand account for ${learnerName}, open this link:\n${resetUrl}\n\nIt works once and expires in ${validMinutes} minutes. Didn't ask for this? Ignore this email: your password stays the same.\n\nKiduLand`,
    html,
  };

  // One retry smooths over transient SMTP/network blips
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await transporter.sendMail(mail);
      return;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw lastError;
};
