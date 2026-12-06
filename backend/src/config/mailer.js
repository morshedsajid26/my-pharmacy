import nodemailer from "nodemailer";

const getTransporter = () => {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const secure = process.env.SMTP_SECURE === "false" ? false : true;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
};

export async function sendOtpEmail(toEmail, otpCode) {
  const transporter = getTransporter();

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; padding: 40px 20px; text-align: center; color: #1e293b;">
      <div style="max-width: 500px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
        <div style="background-color: #0284c7; padding: 30px; text-align: center;">
          <h1 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0;">S&S Pharmacy</h1>
          <p style="color: #e0f2fe; font-size: 12px; margin: 5px 0 0 0; text-transform: uppercase;">Smart Pharmacy Management</p>
        </div>
        <div style="padding: 40px 30px; text-align: center;">
          <h2 style="font-size: 22px; font-weight: 700; color: #0f172a; margin-top: 0;">Verification Code</h2>
          <p style="font-size: 14px; color: #64748b;">You requested to reset your password. Use the OTP code below to verify your identity.</p>
          <div style="background-color: #f0f9ff; border: 2px dashed #0284c7; border-radius: 12px; padding: 20px; margin: 25px auto; max-width: 250px;">
            <span style="font-family: monospace; font-size: 32px; font-weight: 800; color: #0284c7; letter-spacing: 4px;">${otpCode}</span>
          </div>
          <p style="font-size: 12px; color: #94a3b8;">This code is valid for <strong>10 minutes</strong>. If you did not request this, please ignore this email.</p>
        </div>
        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 15px;">
          <p style="font-size: 11px; color: #94a3b8; margin: 0;">&copy; ${new Date().getFullYear()} S&S Pharmacy. All rights reserved.</p>
        </div>
      </div>
    </div>
  `;

  if (!transporter) {
    console.log(`\n======================================================`);
    console.log(`⚠️ EMAIL SIMULATION (SMTP_USER/PASS not configured)`);
    console.log(`📧 Target Email: ${toEmail}`);
    console.log(`🔑 OTP Code: ${otpCode}`);
    console.log(`======================================================\n`);
    return true; // allow simulation for development
  }

  try {
    const fromName = process.env.SMTP_FROM || "S&S Pharmacy <noreply@pharmapro.com>";
    await transporter.sendMail({
      from: fromName,
      to: toEmail,
      subject: `🔑 [S&S Pharmacy] Password Reset Verification Code: ${otpCode}`,
      html: htmlContent,
    });
    console.log(`📬 OTP email successfully sent to: ${toEmail}`);
    return true;
  } catch (error) {
    console.error("❌ Failed to send SMTP email:", error);
    return false;
  }
}

export async function sendBackInStockEmail(
  toEmail,
  { customerName = "Valued Customer", medicineName, sellingPrice = 0, storefrontUrl = "" }
) {
  if (!toEmail) return false;
  const transporter = getTransporter();
  const baseUrl = storefrontUrl || process.env.FRONTEND_URL || "http://localhost:3000";

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; padding: 36px 20px; color: #1e293b;">
      <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #e2e8f0;">
        <div style="background-color: #0d9488; padding: 24px 28px;">
          <h1 style="color: #ffffff; font-size: 19px; font-weight: 800; margin: 0;">S&amp;S Pharmacy</h1>
          <p style="color: #ccfbf1; font-size: 12px; margin: 4px 0 0 0;">Back-in-Stock Restock Alert</p>
        </div>
        <div style="padding: 28px;">
          <h2 style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 0;">Good news, ${customerName}!</h2>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">
            The medicine you requested is now back in stock and ready for delivery:
          </p>
          <div style="background-color: #f0fdfa; border: 1px solid #99f6e4; border-radius: 12px; padding: 16px; margin: 18px 0;">
            <p style="font-size: 16px; font-weight: 800; color: #0f172a; margin: 0;">${medicineName}</p>
            <p style="font-size: 13px; color: #0f766e; font-weight: 700; margin: 6px 0 0 0;">Price: ৳${Number(sellingPrice || 0).toFixed(2)}</p>
          </div>
          <a href="${baseUrl}/shop" style="display: inline-block; background-color: #0d9488; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 11px 22px; border-radius: 10px;">
            Order Now
          </a>
        </div>
      </div>
    </div>
  `;

  if (!transporter) {
    console.log(`\n📧 [SIMULATION] Back-in-stock email to ${toEmail}: ${medicineName} (৳${sellingPrice})`);
    return true;
  }

  try {
    const fromName = process.env.SMTP_FROM || "S&S Pharmacy <noreply@pharmapro.com>";
    await transporter.sendMail({
      from: fromName,
      to: toEmail,
      subject: `💊 [S&S Pharmacy] ${medicineName} is Back in Stock!`,
      html: htmlContent,
    });
    return true;
  } catch (error) {
    console.error("❌ Failed to send back-in-stock email:", error);
    return false;
  }
}

export async function sendOrderUpdateEmail(
  toEmail,
  { customerName = "Valued Customer", orderNo, status = "ACCEPTED", totalAmount = 0 }
) {
  if (!toEmail) return false;
  const transporter = getTransporter();
  const baseUrl = process.env.FRONTEND_URL || "http://localhost:3000";

  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; padding: 36px 20px; color: #1e293b;">
      <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #e2e8f0;">
        <div style="background-color: #0284c7; padding: 24px 28px;">
          <h1 style="color: #ffffff; font-size: 19px; font-weight: 800; margin: 0;">S&amp;S Pharmacy</h1>
          <p style="color: #e0f2fe; font-size: 12px; margin: 4px 0 0 0;">Order Confirmation &amp; Status Update</p>
        </div>
        <div style="padding: 28px;">
          <h2 style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 0;">Hello ${customerName},</h2>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">
            Your prescription has been reviewed and converted into an order.
          </p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 18px 0;">
            <p style="font-size: 13px; margin: 0 0 6px 0;"><strong>Order No:</strong> ${orderNo}</p>
            <p style="font-size: 13px; margin: 0 0 6px 0;"><strong>Status:</strong> ${status}</p>
            <p style="font-size: 13px; margin: 0;"><strong>Total Amount:</strong> ৳${Number(totalAmount || 0).toFixed(2)}</p>
          </div>
          <a href="${baseUrl}/customer-orders" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 11px 22px; border-radius: 10px;">
            View My Orders
          </a>
        </div>
      </div>
    </div>
  `;

  if (!transporter) {
    console.log(`\n📧 [SIMULATION] Order update email to ${toEmail}: ${orderNo} (${status}) - ৳${totalAmount}`);
    return true;
  }

  try {
    const fromName = process.env.SMTP_FROM || "S&S Pharmacy <noreply@pharmapro.com>";
    await transporter.sendMail({
      from: fromName,
      to: toEmail,
      subject: `📦 [S&S Pharmacy] Order ${orderNo} - ${status}`,
      html: htmlContent,
    });
    return true;
  } catch (error) {
    console.error("❌ Failed to send order update email:", error);
    return false;
  }
}
