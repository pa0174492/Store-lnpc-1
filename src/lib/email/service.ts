"use server";

import nodemailer from 'nodemailer';

// Create Gmail SMTP transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // Use TLS
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

// Verify the transporter configuration
transporter.verify((error: Error | null, success: boolean) => {
  if (error) {
    console.error('Email service configuration error:', error);
  } else {
    console.log('✅ Email service ready for sending messages');
  }
});

// Email templates
const emailTemplates = {
  purchaseConfirmation: (data: any) => ({
    subject: `Purchase Confirmation - ${data.projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
        <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin: 0;">LNPC Marketplace</h1>
            <p style="color: #6b7280; margin-top: 10px;">Purchase Confirmation</p>
          </div>
          
          <div style="background-color: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e40af; margin: 0 0 10px 0;">Purchase Successful! 🎉</h2>
            <p style="color: #1e40af; margin: 0;">Your project has been successfully purchased and is ready for download.</p>
          </div>
          
          <div style="margin-bottom: 25px;">
            <h3 style="color: #374151; margin-bottom: 15px;">Project Details:</h3>
            <div style="background-color: #f9fafb; padding: 15px; border-radius: 6px; border-left: 4px solid #2563eb;">
              <p style="margin: 5px 0;"><strong>Project:</strong> ${data.projectTitle}</p>
              <p style="margin: 5px 0;"><strong>Price:</strong> ₹${data.amount.toLocaleString()}</p>
              <p style="margin: 5px 0;"><strong>Purchase Date:</strong> ${new Date().toLocaleDateString()}</p>
              <p style="margin: 5px 0;"><strong>Order ID:</strong> ${data.orderId}</p>
            </div>
          </div>
          
          <div style="margin-bottom: 25px;">
            <h3 style="color: #374151; margin-bottom: 15px;">Next Steps:</h3>
            <ol style="color: #4b5563; padding-left: 20px;">
              <li style="margin-bottom: 8px;">Access your project dashboard</li>
              <li style="margin-bottom: 8px;">Download the source code and documentation</li>
              <li style="margin-bottom: 8px;">Follow the installation guide provided</li>
              <li>Contact the seller if you need support: ${data.supportPhone}</li>
            </ol>
          </div>
          
          <div style="text-align: center; margin-bottom: 25px;">
            <a href="${data.dashboardUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Access Your Projects</a>
          </div>
          
          <div style="background-color: #fef3c7; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            <p style="color: #92400e; margin: 0; font-size: 14px;"><strong>Support:</strong> If you have any questions, feel free to contact the seller directly or reach out to our support team.</p>
          </div>
          
          <div style="text-align: center; color: #6b7280; font-size: 14px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
            <p>Thank you for choosing LNPC Marketplace!</p>
            <p style="margin-top: 10px;">Best regards,<br><strong>LNPC Team</strong></p>
          </div>
        </div>
      </div>
    `,
    text: `
      Purchase Confirmation - ${data.projectTitle}
      
      Hi ${data.buyerName},
      
      Your purchase has been successfully completed!
      
      Project: ${data.projectTitle}
      Price: ₹${data.amount.toLocaleString()}
      Order ID: ${data.orderId}
      
      You can now access your project from your dashboard.
      
      Thank you for choosing LNPC Marketplace!
    `
  }),

  projectSubmissionConfirmation: (data: any) => ({
    subject: `Project Submission Confirmed - ${data.projectTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
        <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin: 0;">LNPC Marketplace</h1>
            <p style="color: #6b7280; margin-top: 10px;">Project Submission Confirmed</p>
          </div>
          
          <div style="background-color: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e40af; margin: 0 0 10px 0;">Project Submitted Successfully! 📁</h2>
            <p style="color: #1e40af; margin: 0;">Your project has been received and is now under review.</p>
          </div>
          
          <div style="margin-bottom: 25px;">
            <h3 style="color: #374151; margin-bottom: 15px;">Project Details:</h3>
            <div style="background-color: #f9fafb; padding: 15px; border-radius: 6px; border-left: 4px solid #2563eb;">
              <p style="margin: 5px 0;"><strong>Title:</strong> ${data.projectTitle}</p>
              <p style="margin: 5px 0;"><strong>Category:</strong> ${data.category}</p>
              <p style="margin: 5px 0;"><strong>Price:</strong> ₹${data.price.toLocaleString()}</p>
              <p style="margin: 5px 0;"><strong>Submission Date:</strong> ${new Date().toLocaleDateString()}</p>
            </div>
          </div>
          
          <div style="margin-bottom: 25px;">
            <h3 style="color: #374151; margin-bottom: 15px;">What Happens Next:</h3>
            <ol style="color: #4b5563; padding-left: 20px;">
              <li style="margin-bottom: 8px;">Our team will review your project within 24-48 hours</li>
              <li style="margin-bottom: 8px;">We'll verify the documentation and code quality</li>
              <li style="margin-bottom: 8px;">Once approved, your project will be live on the marketplace</li>
              <li>You'll receive a notification when it's published</li>
            </ol>
          </div>
          
          <div style="background-color: #fef3c7; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            <p style="color: #92400e; margin: 0; font-size: 14px;"><strong>Important:</strong> Please ensure your project meets our quality guidelines. If we need any additional information, we'll contact you via email.</p>
          </div>
          
          <div style="text-align: center; color: #6b7280; font-size: 14px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
            <p>Thank you for contributing to LNPC Marketplace!</p>
            <p style="margin-top: 10px;">Best regards,<br><strong>LNPC Team</strong></p>
          </div>
        </div>
      </div>
    `,
    text: `
      Project Submission Confirmed - ${data.projectTitle}
      
      Hi ${data.sellerName},
      
      Your project has been successfully submitted for review!
      
      Project: ${data.projectTitle}
      Category: ${data.category}
      Price: ₹${data.price.toLocaleString()}
      
      Our team will review it within 24-48 hours.
      You'll receive a notification when it's approved.
      
      Thank you for contributing to LNPC Marketplace!
    `
  }),

  welcomeEmail: (data: any) => ({
    subject: 'Welcome to LNPC Marketplace! 🎉',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
        <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin: 0;">LNPC Marketplace</h1>
            <p style="color: #6b7280; margin-top: 10px;">Welcome to our community!</p>
          </div>
          
          <div style="background-color: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e40af; margin: 0 0 10px 0;">Welcome aboard, ${data.userName}! 👋</h2>
            <p style="color: #1e40af; margin: 0;">We're thrilled to have you join our academic project marketplace.</p>
          </div>
          
          <div style="margin-bottom: 25px;">
            <h3 style="color: #374151; margin-bottom: 15px;">What you can do:</h3>
            <ul style="color: #4b5563; padding-left: 20px;">
              <li style="margin-bottom: 8px;">Browse and purchase quality academic projects</li>
              <li style="margin-bottom: 8px;">Upload and sell your own projects</li>
              <li style="margin-bottom: 8px;">Connect with other students and developers</li>
              <li>Get support for your academic needs</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin-bottom: 25px;">
            <a href="${data.marketplaceUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">Explore Marketplace</a>
          </div>
          
          <div style="background-color: #e0e7ff; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            <h4 style="color: #3730a3; margin: 0 0 10px 0;">Quick Tips:</h4>
            <ul style="color: #3730a3; margin: 0; padding-left: 20px; font-size: 14px;">
              <li>Check out our FAQ section for common questions</li>
              <li>Contact sellers directly for project support</li>
              <li>Read project reviews before purchasing</li>
            </ul>
          </div>
          
          <div style="text-align: center; color: #6b7280; font-size: 14px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
            <p>Ready to get started?</p>
            <p style="margin-top: 10px;">Best regards,<br><strong>LNPC Team</strong></p>
          </div>
        </div>
      </div>
    `,
    text: `
      Welcome to LNPC Marketplace!
      
      Hi ${data.userName},
      
      Welcome to LNPC Marketplace! We're excited to have you join our community.
      
      You can now:
      - Browse and purchase quality academic projects
      - Upload and sell your own projects
      - Connect with other students and developers
      
      Visit our marketplace to get started: ${data.marketplaceUrl}
      
      Best regards,
      LNPC Team
    `
  })
};

// Main email sending function
export async function sendEmail(to: string, template: keyof typeof emailTemplates, data: any) {
  try {
    const emailData = emailTemplates[template](data);

    const mailOptions = {
      from: `"LNPC Marketplace" <${process.env.GMAIL_USER}>`,
      to: to,
      subject: emailData.subject,
      text: emailData.text,
      html: emailData.html,
    };

    const result = await transporter.sendMail(mailOptions);
    console.log(`✅ Email sent successfully to ${to}:`, result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error(`❌ Failed to send email to ${to}:`, error);
    return { success: false, error: error };
  }
}

// Convenience functions for specific email types
export async function sendPurchaseConfirmation(to: string, data: any) {
  return sendEmail(to, 'purchaseConfirmation', data);
}

export async function sendProjectSubmissionConfirmation(to: string, data: any) {
  return sendEmail(to, 'projectSubmissionConfirmation', data);
}

export async function sendWelcomeEmail(to: string, data: any) {
  return sendEmail(to, 'welcomeEmail', data);
}