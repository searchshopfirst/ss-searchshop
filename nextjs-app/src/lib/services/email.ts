import { Resend } from "resend";

let resendClient: Resend | null = null;

function getResend(): Resend {
  if (!resendClient) {
    resendClient = new Resend(process.env.RESEND_API_KEY || "");
  }
  return resendClient;
}

// Use Resend test sender for development (delivers to account owner's email only)
// Switch to verified searchshop.com domain for production
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Searchshop <onboarding@resend.dev>";

export interface EmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const toAddresses = Array.isArray(options.to) ? options.to : [options.to];
    console.log("[Email] Sending email:", {
      from: FROM_EMAIL,
      to: toAddresses,
      subject: options.subject,
      hasApiKey: !!process.env.RESEND_API_KEY
    });
    
    const { data, error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: toAddresses,
      subject: options.subject,
      html: options.html,
      text: options.text,
      replyTo: options.replyTo,
    });

    if (error) {
      console.error("[Email] Send error:", error);
      return { success: false, error: error.message };
    }

    console.log("[Email] Sent successfully, ID:", data?.id);
    return { success: true, id: data?.id };
  } catch (error) {
    console.error("[Email] Exception:", error);
    return { success: false, error: "Failed to send email" };
  }
}

export interface VehicleInfo {
  id: string;
  title: string;
  year?: number;
  make?: string;
  model?: string;
  price?: number;
  mileage?: number;
  vin?: string;
  stockNumber?: string;
  vertical?: string;
}

function getVehicleUrl(vehicleId: string, vertical?: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://searchshop.com";
  const routeVertical = vertical?.toLowerCase() || "rv";
  return `${baseUrl}/${routeVertical}/vehicle/${vehicleId}`;
}

function formatVehicleSection(vehicle: VehicleInfo): string {
  const vehicleUrl = getVehicleUrl(vehicle.id, vehicle.vertical);
  return `
    <div style="background-color: #f8f9fa; padding: 16px; border-radius: 8px; margin: 16px 0;">
      <h3 style="margin: 0 0 12px 0; color: #1a5fb4;">Vehicle Information</h3>
      <table style="width: 100%; border-collapse: collapse;">
        <tr><td style="padding: 4px 8px 4px 0; color: #666;">Vehicle:</td><td style="padding: 4px 0;"><strong>${vehicle.title}</strong></td></tr>
        ${vehicle.year ? `<tr><td style="padding: 4px 8px 4px 0; color: #666;">Year:</td><td style="padding: 4px 0;">${vehicle.year}</td></tr>` : ''}
        ${vehicle.make ? `<tr><td style="padding: 4px 8px 4px 0; color: #666;">Make:</td><td style="padding: 4px 0;">${vehicle.make}</td></tr>` : ''}
        ${vehicle.model ? `<tr><td style="padding: 4px 8px 4px 0; color: #666;">Model:</td><td style="padding: 4px 0;">${vehicle.model}</td></tr>` : ''}
        ${vehicle.price ? `<tr><td style="padding: 4px 8px 4px 0; color: #666;">Price:</td><td style="padding: 4px 0;"><strong>$${vehicle.price.toLocaleString()}</strong></td></tr>` : ''}
        ${vehicle.mileage ? `<tr><td style="padding: 4px 8px 4px 0; color: #666;">Mileage:</td><td style="padding: 4px 0;">${vehicle.mileage.toLocaleString()} mi</td></tr>` : ''}
        ${vehicle.vin ? `<tr><td style="padding: 4px 8px 4px 0; color: #666;">VIN:</td><td style="padding: 4px 0;">${vehicle.vin}</td></tr>` : ''}
        ${vehicle.stockNumber ? `<tr><td style="padding: 4px 8px 4px 0; color: #666;">Stock #:</td><td style="padding: 4px 0;">${vehicle.stockNumber}</td></tr>` : ''}
      </table>
      <p style="margin: 12px 0 0 0;">
        <a href="${vehicleUrl}" style="display: inline-block; background-color: #1a5fb4; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">
          View Vehicle Details
        </a>
      </p>
    </div>
  `;
}

function formatCustomerSection(name: string, email: string, phone: string): string {
  return `
    <div style="background-color: #fff3e0; padding: 16px; border-radius: 8px; margin: 16px 0;">
      <h3 style="margin: 0 0 12px 0; color: #e65100;">Customer Information</h3>
      <table style="width: 100%; border-collapse: collapse;">
        <tr><td style="padding: 4px 8px 4px 0; color: #666;">Name:</td><td style="padding: 4px 0;"><strong>${name}</strong></td></tr>
        <tr><td style="padding: 4px 8px 4px 0; color: #666;">Email:</td><td style="padding: 4px 0;"><a href="mailto:${email}">${email}</a></td></tr>
        <tr><td style="padding: 4px 8px 4px 0; color: #666;">Phone:</td><td style="padding: 4px 0;"><a href="tel:${phone}">${phone}</a></td></tr>
      </table>
    </div>
  `;
}

export async function sendContactDealerEmail(
  dealerEmail: string,
  vehicle: VehicleInfo,
  customerName: string,
  customerEmail: string,
  customerPhone: string,
  message: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a5fb4; border-bottom: 2px solid #1a5fb4; padding-bottom: 8px;">New Contact Request</h2>
      
      ${formatVehicleSection(vehicle)}
      ${formatCustomerSection(customerName, customerEmail, customerPhone)}
      
      <div style="background-color: #e8f5e9; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 12px 0; color: #2e7d32;">Customer Message</h3>
        <p style="margin: 0; white-space: pre-wrap;">${message || "No message provided"}</p>
      </div>
      
      <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
      <p style="color: #666; font-size: 12px; text-align: center;">This inquiry was sent via Searchshop</p>
    </div>
  `;

  return sendEmail({
    to: dealerEmail,
    subject: `Contact Request: ${vehicle.title}`,
    html,
    replyTo: customerEmail,
  });
}

export async function sendPriceRequestEmail(
  dealerEmail: string,
  vehicle: VehicleInfo,
  customerName: string,
  customerEmail: string,
  customerPhone: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a5fb4; border-bottom: 2px solid #1a5fb4; padding-bottom: 8px;">Price Quote Request</h2>
      
      ${formatVehicleSection(vehicle)}
      ${formatCustomerSection(customerName, customerEmail, customerPhone)}
      
      <div style="background-color: #e3f2fd; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 8px 0; color: #1565c0;">Action Required</h3>
        <p style="margin: 0;">This customer is requesting your best price on this vehicle. Please respond promptly!</p>
      </div>
      
      <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
      <p style="color: #666; font-size: 12px; text-align: center;">This inquiry was sent via Searchshop</p>
    </div>
  `;

  return sendEmail({
    to: dealerEmail,
    subject: `Price Quote Request: ${vehicle.title}`,
    html,
    replyTo: customerEmail,
  });
}

export async function sendTestDriveEmail(
  dealerEmail: string,
  vehicle: VehicleInfo,
  customerName: string,
  customerEmail: string,
  customerPhone: string,
  preferredDate: string,
  preferredTime: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a5fb4; border-bottom: 2px solid #1a5fb4; padding-bottom: 8px;">Test Drive Request</h2>
      
      ${formatVehicleSection(vehicle)}
      ${formatCustomerSection(customerName, customerEmail, customerPhone)}
      
      <div style="background-color: #fce4ec; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 12px 0; color: #c2185b;">Requested Schedule</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Preferred Date:</td><td style="padding: 4px 0;"><strong>${preferredDate || "To be confirmed"}</strong></td></tr>
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Preferred Time:</td><td style="padding: 4px 0;"><strong>${preferredTime || "To be confirmed"}</strong></td></tr>
        </table>
      </div>
      
      <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
      <p style="color: #666; font-size: 12px; text-align: center;">This inquiry was sent via Searchshop</p>
    </div>
  `;

  return sendEmail({
    to: dealerEmail,
    subject: `Test Drive Request: ${vehicle.title}`,
    html,
    replyTo: customerEmail,
  });
}

export async function sendBuildMyDealEmail(
  dealerEmail: string,
  vehicle: VehicleInfo,
  customerName: string,
  customerEmail: string,
  customerPhone: string,
  downPayment?: number,
  tradeInValue?: number,
  monthlyBudget?: number,
  creditScore?: string,
  message?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #F8981D; border-bottom: 2px solid #F8981D; padding-bottom: 8px;">Build My Deal Request</h2>
      
      ${formatVehicleSection(vehicle)}
      ${formatCustomerSection(customerName, customerEmail, customerPhone)}
      
      <div style="background-color: #fff8e1; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 12px 0; color: #f57c00;">Financing Details</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Down Payment:</td><td style="padding: 4px 0;"><strong>${downPayment ? `$${downPayment.toLocaleString()}` : "Not specified"}</strong></td></tr>
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Trade-In Value:</td><td style="padding: 4px 0;"><strong>${tradeInValue ? `$${tradeInValue.toLocaleString()}` : "None"}</strong></td></tr>
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Monthly Budget:</td><td style="padding: 4px 0;"><strong>${monthlyBudget ? `$${monthlyBudget.toLocaleString()}/mo` : "Not specified"}</strong></td></tr>
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Credit Score Range:</td><td style="padding: 4px 0;"><strong>${creditScore || "Not specified"}</strong></td></tr>
        </table>
      </div>
      
      ${message ? `
      <div style="background-color: #e8f5e9; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 12px 0; color: #2e7d32;">Additional Notes</h3>
        <p style="margin: 0; white-space: pre-wrap;">${message}</p>
      </div>
      ` : ''}
      
      <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
      <p style="color: #666; font-size: 12px; text-align: center;">This inquiry was sent via Searchshop</p>
    </div>
  `;

  return sendEmail({
    to: dealerEmail,
    subject: `Build My Deal: ${vehicle.title}`,
    html,
    replyTo: customerEmail,
  });
}

export async function sendPreQualifyEmail(
  dealerEmail: string,
  vehicle: VehicleInfo,
  customerName: string,
  customerEmail: string,
  customerPhone: string,
  annualIncome?: number,
  employmentStatus?: string,
  creditScore?: string,
  downPaymentAmount?: number,
  message?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #7b1fa2; border-bottom: 2px solid #7b1fa2; padding-bottom: 8px;">Pre-Qualification Request</h2>
      
      ${formatVehicleSection(vehicle)}
      ${formatCustomerSection(customerName, customerEmail, customerPhone)}
      
      <div style="background-color: #f3e5f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 12px 0; color: #7b1fa2;">Financial Information</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Annual Income:</td><td style="padding: 4px 0;"><strong>${annualIncome ? `$${annualIncome.toLocaleString()}` : "Not specified"}</strong></td></tr>
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Employment Status:</td><td style="padding: 4px 0;"><strong>${employmentStatus || "Not specified"}</strong></td></tr>
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Credit Score Range:</td><td style="padding: 4px 0;"><strong>${creditScore || "Not specified"}</strong></td></tr>
          <tr><td style="padding: 4px 8px 4px 0; color: #666;">Down Payment Available:</td><td style="padding: 4px 0;"><strong>${downPaymentAmount ? `$${downPaymentAmount.toLocaleString()}` : "Not specified"}</strong></td></tr>
        </table>
      </div>
      
      ${message ? `
      <div style="background-color: #e8f5e9; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <h3 style="margin: 0 0 12px 0; color: #2e7d32;">Additional Notes</h3>
        <p style="margin: 0; white-space: pre-wrap;">${message}</p>
      </div>
      ` : ''}
      
      <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
      <p style="color: #666; font-size: 12px; text-align: center;">This inquiry was sent via Searchshop</p>
    </div>
  `;

  return sendEmail({
    to: dealerEmail,
    subject: `Pre-Qualification: ${vehicle.title}`,
    html,
    replyTo: customerEmail,
  });
}

export async function sendDealerInquiry(
  dealerEmail: string,
  vehicleTitle: string,
  customerName: string,
  customerEmail: string,
  customerPhone: string,
  message: string
): Promise<{ success: boolean }> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a5fb4; border-bottom: 2px solid #1a5fb4; padding-bottom: 8px;">New Vehicle Inquiry</h2>
      <p><strong>Vehicle:</strong> ${vehicleTitle}</p>
      <hr style="border: none; border-top: 1px solid #ddd;">
      <h3>Customer Information</h3>
      <p><strong>Name:</strong> ${customerName}</p>
      <p><strong>Email:</strong> <a href="mailto:${customerEmail}">${customerEmail}</a></p>
      <p><strong>Phone:</strong> <a href="tel:${customerPhone}">${customerPhone}</a></p>
      <h3>Message</h3>
      <p style="white-space: pre-wrap;">${message}</p>
      <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
      <p style="color: #666; font-size: 12px; text-align: center;">This inquiry was sent via Searchshop</p>
    </div>
  `;

  return sendEmail({
    to: dealerEmail,
    subject: `New Inquiry: ${vehicleTitle}`,
    html,
    replyTo: customerEmail,
  });
}

export async function sendAppointmentConfirmation(
  customerEmail: string,
  dealerName: string,
  vehicleTitle: string,
  appointmentDate: string,
  appointmentTime: string
): Promise<{ success: boolean }> {
  const html = `
    <h2>Appointment Confirmed</h2>
    <p>Your appointment has been scheduled!</p>
    <h3>Details</h3>
    <p><strong>Vehicle:</strong> ${vehicleTitle}</p>
    <p><strong>Dealer:</strong> ${dealerName}</p>
    <p><strong>Date:</strong> ${appointmentDate}</p>
    <p><strong>Time:</strong> ${appointmentTime}</p>
    <hr>
    <p>Please arrive 10 minutes early. If you need to reschedule, please contact the dealer directly.</p>
    <p style="color: #666; font-size: 12px;">Searchshop - Your Vehicle Marketplace</p>
  `;

  return sendEmail({
    to: customerEmail,
    subject: `Appointment Confirmed - ${vehicleTitle}`,
    html,
  });
}

export async function sendSavedSearchNotification(
  userEmail: string,
  searchName: string,
  newVehicles: { title: string; price: number; url: string }[]
): Promise<{ success: boolean }> {
  const vehicleList = newVehicles
    .map(
      (v) =>
        `<li><a href="${v.url}">${v.title}</a> - $${v.price.toLocaleString()}</li>`
    )
    .join("");

  const html = `
    <h2>New Vehicles Match Your Search</h2>
    <p>We found ${newVehicles.length} new vehicle(s) matching your saved search: <strong>${searchName}</strong></p>
    <h3>New Listings</h3>
    <ul>${vehicleList}</ul>
    <hr>
    <p><a href="https://searchshop.com/saved-searches">Manage Your Saved Searches</a></p>
    <p style="color: #666; font-size: 12px;">Searchshop - Your Vehicle Marketplace</p>
  `;

  return sendEmail({
    to: userEmail,
    subject: `New Matches: ${searchName}`,
    html,
  });
}

export async function sendWelcomeEmail(
  userEmail: string,
  userName: string
): Promise<{ success: boolean }> {
  const html = `
    <h1>Welcome to Searchshop, ${userName}!</h1>
    <p>Thank you for joining the best multi-vertical vehicle marketplace.</p>
    <h3>What You Can Do</h3>
    <ul>
      <li>Search for RVs, boats, motorcycles, ATVs, autos, and snowmobiles</li>
      <li>Save your favorite vehicles</li>
      <li>Set up search alerts</li>
      <li>Contact dealers directly</li>
      <li>Use our AI-powered Vehiscore to find your perfect match</li>
    </ul>
    <p><a href="https://searchshop.com">Start Browsing Now</a></p>
    <hr>
    <p style="color: #666; font-size: 12px;">Searchshop - Your Vehicle Marketplace</p>
  `;

  return sendEmail({
    to: userEmail,
    subject: "Welcome to Searchshop!",
    html,
  });
}

export async function sendPasswordReset(
  userEmail: string,
  resetUrl: string
): Promise<{ success: boolean }> {
  const html = `
    <h2>Password Reset Request</h2>
    <p>We received a request to reset your password. Click the button below to create a new password:</p>
    <p style="text-align: center; margin: 30px 0;">
      <a href="${resetUrl}" style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px;">
        Reset Password
      </a>
    </p>
    <p>This link will expire in 1 hour.</p>
    <p>If you didn't request a password reset, you can safely ignore this email.</p>
    <hr>
    <p style="color: #666; font-size: 12px;">Searchshop - Your Vehicle Marketplace</p>
  `;

  return sendEmail({
    to: userEmail,
    subject: "Reset Your Password - Searchshop",
    html,
  });
}
