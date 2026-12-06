import nodemailer from "nodemailer";

function getSmtpConfig() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;

  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_HOST, SMTP_PORT, and SMTP_FROM must be configured for email delivery.");
  }
  if (Boolean(user) !== Boolean(password)) {
    throw new Error("SMTP_USER and SMTP_PASSWORD must either both be configured or both be empty.");
  }

  return {
    host,
    port,
    from,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    ...(user && password ? { auth: { user, pass: password } } : {}),
  };
}

export function assertPasswordResetMailConfiguration(): void {
  getSmtpConfig();
  const appUrl = process.env.APP_URL;
  if (!appUrl) {
    throw new Error("APP_URL must be configured for password-reset delivery.");
  }
  const parsedUrl = new URL(appUrl);
  if (parsedUrl.protocol !== "https:" && process.env.NODE_ENV === "production") {
    throw new Error("APP_URL must use HTTPS in production.");
  }
}

export async function sendPasswordResetEmail(
  recipient: string,
  displayName: string,
  resetUrl: string
): Promise<void> {
  assertPasswordResetMailConfiguration();
  const config = getSmtpConfig();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(config.auth ? { auth: config.auth } : {}),
  });
  const safeName = displayName.replace(/[<>]/g, "");

  await transporter.sendMail({
    from: config.from,
    to: recipient,
    subject: "CHI Institute Portal password reset",
    text: `Hello ${safeName},\n\nUse the following link to reset your CHI Institute Portal password. It expires in 30 minutes:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Hello ${safeName},</p><p>Use the following link to reset your CHI Institute Portal password. It expires in 30 minutes:</p><p><a href="${resetUrl}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}
