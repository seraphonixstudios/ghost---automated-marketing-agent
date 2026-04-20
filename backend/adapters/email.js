// Email adapter (real or mock)
const nodemailer = require('nodemailer')

async function send(to, subject, body, cfg) {
  if (cfg && cfg.smtpHost && cfg.smtpPort) {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: !!cfg.smtpSecure,
      auth: cfg.smtpUser ? { user: cfg.smtpUser, pass: cfg.smtpPass } : undefined
    })
    const info = await transporter.sendMail({ from: cfg.smtpUser || 'ma-tool@example.com', to, subject, text: body })
    console.log('[EMAIL SENT]', info.messageId)
    return info
  }
  // Dry-run fallback
  console.log(`[MOCK EMAIL] To: ${to}, Subject: ${subject}, Body: ${body}`)
  return { messageId: 'mock' }
}

module.exports = { send }
