import { useEffect } from "react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import BreadcrumbNav from "@/components/BreadcrumbNav";

export default function PrivacyPolicy() {
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Privacy Policy", href: "/privacy" },
  ];

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <main className="flex-1">
        <BreadcrumbNav items={breadcrumbItems} />
        
        <div className="max-w-4xl mx-auto px-4 md:px-8 py-12">
          <h1 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-page-title">
            Privacy Policy
          </h1>
          <p className="text-muted-foreground mb-8">
            Last Updated: October 31, 2025
          </p>

          <div className="prose prose-sm md:prose-base max-w-none space-y-8">
            <section>
              <h2 className="text-2xl font-semibold mb-4">1. Introduction</h2>
              <p className="text-muted-foreground leading-relaxed">
                Searchshop, LLC ("Searchshop," "we," "us," or "our") respects your privacy and is committed to protecting your personal information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website, mobile application, or services (collectively, the "Services").
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">2. Information We Collect</h2>
              
              <h3 className="text-xl font-semibold mb-3 mt-6">2.1 Information You Provide</h3>
              <p className="text-muted-foreground leading-relaxed mb-4">
                We collect information you provide directly to us, including:
              </p>
              <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                <li>Name, email address, phone number, and mailing address</li>
                <li>Account credentials (username and password)</li>
                <li>Payment information (processed securely by third-party payment processors)</li>
                <li>Vehicle preferences and search criteria</li>
                <li>Communications with dealers or customer support</li>
                <li>Reviews, ratings, and feedback</li>
                <li>Any other information you choose to provide</li>
              </ul>

              <h3 className="text-xl font-semibold mb-3 mt-6">2.2 Automatically Collected Information</h3>
              <p className="text-muted-foreground leading-relaxed mb-4">
                When you use our Services, we automatically collect certain information, including:
              </p>
              <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                <li>Device information (IP address, browser type, operating system)</li>
                <li>Usage data (pages viewed, time spent, click patterns)</li>
                <li>Location data (with your permission)</li>
                <li>Cookies and similar tracking technologies</li>
                <li>Log data and analytics</li>
              </ul>

              <h3 className="text-xl font-semibold mb-3 mt-6">2.3 Information from Third Parties</h3>
              <p className="text-muted-foreground leading-relaxed">
                We may receive information about you from third parties, such as dealers, advertising partners, social media platforms, and data analytics providers.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">3. How We Use Your Information</h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                We use the information we collect for various purposes, including:
              </p>
              <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                <li>Providing, maintaining, and improving our Services</li>
                <li>Processing transactions and sending related information</li>
                <li>Sending you technical notices, updates, and support messages</li>
                <li>Responding to your inquiries and providing customer support</li>
                <li>Connecting you with dealers and facilitating vehicle purchases</li>
                <li>Personalizing your experience and showing relevant content</li>
                <li>Sending marketing communications (with your consent)</li>
                <li>Monitoring and analyzing usage and trends</li>
                <li>Detecting, preventing, and addressing fraud and security issues</li>
                <li>Complying with legal obligations</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">4. How We Share Your Information</h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                We may share your information in the following circumstances:
              </p>
              
              <h3 className="text-xl font-semibold mb-3 mt-6">4.1 With Dealers</h3>
              <p className="text-muted-foreground leading-relaxed">
                When you express interest in a vehicle or submit an inquiry, we share your contact information and inquiry details with the relevant dealer to facilitate communication and potential transactions.
              </p>

              <h3 className="text-xl font-semibold mb-3 mt-6">4.2 With Service Providers</h3>
              <p className="text-muted-foreground leading-relaxed">
                We share information with third-party vendors, consultants, and service providers who perform services on our behalf, such as payment processing, data analysis, email delivery, hosting services, and customer support.
              </p>

              <h3 className="text-xl font-semibold mb-3 mt-6">4.3 For Legal Reasons</h3>
              <p className="text-muted-foreground leading-relaxed">
                We may disclose your information if required to do so by law or in response to valid requests by public authorities, such as to comply with a subpoena or similar legal process.
              </p>

              <h3 className="text-xl font-semibold mb-3 mt-6">4.4 Business Transfers</h3>
              <p className="text-muted-foreground leading-relaxed">
                If Searchshop is involved in a merger, acquisition, or sale of assets, your information may be transferred as part of that transaction.
              </p>

              <h3 className="text-xl font-semibold mb-3 mt-6">4.5 With Your Consent</h3>
              <p className="text-muted-foreground leading-relaxed">
                We may share your information with third parties when you have given us your consent to do so.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">5. Cookies and Tracking Technologies</h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                We use cookies and similar tracking technologies to collect and track information about your use of our Services. Cookies are small data files stored on your device. You can control cookies through your browser settings, but disabling cookies may limit your ability to use certain features of our Services.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                We use the following types of cookies:
              </p>
              <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                <li><strong>Essential Cookies:</strong> Required for the operation of our Services</li>
                <li><strong>Functional Cookies:</strong> Enable personalized features and preferences</li>
                <li><strong>Analytics Cookies:</strong> Help us understand how visitors use our Services</li>
                <li><strong>Advertising Cookies:</strong> Used to deliver relevant advertisements</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">6. Your Privacy Rights</h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                Depending on your location, you may have certain rights regarding your personal information:
              </p>
              <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                <li><strong>Access:</strong> Request access to the personal information we hold about you</li>
                <li><strong>Correction:</strong> Request correction of inaccurate or incomplete information</li>
                <li><strong>Deletion:</strong> Request deletion of your personal information</li>
                <li><strong>Portability:</strong> Request a copy of your information in a portable format</li>
                <li><strong>Objection:</strong> Object to certain processing of your information</li>
                <li><strong>Restriction:</strong> Request restriction of processing in certain circumstances</li>
                <li><strong>Opt-out:</strong> Opt out of marketing communications at any time</li>
              </ul>
              <p className="text-muted-foreground leading-relaxed mt-4">
                To exercise these rights, please contact us using the information provided in Section 11.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">7. Data Security</h2>
              <p className="text-muted-foreground leading-relaxed">
                We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. However, no method of transmission over the Internet or electronic storage is 100% secure, and we cannot guarantee absolute security.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">8. Data Retention</h2>
              <p className="text-muted-foreground leading-relaxed">
                We retain your personal information for as long as necessary to fulfill the purposes outlined in this Privacy Policy, unless a longer retention period is required or permitted by law. When we no longer need your information, we will securely delete or anonymize it.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">9. Children's Privacy</h2>
              <p className="text-muted-foreground leading-relaxed">
                Our Services are not intended for children under the age of 18. We do not knowingly collect personal information from children under 18. If you believe we have collected information from a child under 18, please contact us immediately, and we will take steps to delete such information.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">10. Changes to This Privacy Policy</h2>
              <p className="text-muted-foreground leading-relaxed">
                We may update this Privacy Policy from time to time. We will notify you of material changes by posting the updated policy on our website and updating the "Last Updated" date. Your continued use of our Services after such changes constitutes your acceptance of the updated Privacy Policy.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-4">11. Contact Us</h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                If you have any questions, concerns, or requests regarding this Privacy Policy or our privacy practices, please contact us:
              </p>
              <div className="text-muted-foreground space-y-2">
                <p><strong>Searchshop, LLC</strong></p>
                <p>Privacy Officer</p>
                <p>Email: <a href="mailto:privacy@searchshop.com" className="text-primary hover:underline">privacy@searchshop.com</a></p>
                <p>Phone: 1-800-555-1234</p>
              </div>
            </section>

            <section className="border-t pt-6">
              <p className="text-sm text-muted-foreground">
                By using our Services, you acknowledge that you have read and understood this Privacy Policy and agree to our collection, use, and disclosure of your information as described herein.
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
      <BackToTop />
    </div>
  );
}
