import { Link } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SEOHead from "@/components/SEOHead";

const sectionClass = "space-y-[18px]";
const textClass = "text-foreground";
const listClass = "list-disc pl-6 space-y-2 text-foreground";

const PrivacyPolicy = () => (
  <div className="min-h-screen flex flex-col bg-background">
    <SEOHead title="Privacy policy | Liftor AI" description="How Liftor AI collects, uses, shares and protects website visitor, customer, platform and business-contact information." />
    <Navbar />
    <main className="flex-1 pt-[72px] pb-[88px]">
      <div className="mx-auto max-w-[900px] px-6" style={{ lineHeight: 1.6 }}>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">Liftor Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: 6 December 2026</p>

        <div className="mt-[44px] space-y-[44px]">
          <section className={`${sectionClass} ${textClass}`}>
            <p>This policy explains how Global Solutions Management LLC, a Delaware, United States company operating Liftor AI ("Liftor", "we", "us"), handles personal information.</p>
            <p>It applies to our public website, project and partner enquiries, customer accounts, the Liftor platform, support correspondence and our business-development activities. A customer's own contract and Data Processing Agreement may add terms for data we process on that customer's behalf.</p>
            <p>This is a privacy notice, not a contract. Using the website does not by itself mean you accept every processing activity described here.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">1. Information we collect and where it comes from</h2>
            <p className={textClass}>The information depends on how you interact with us:</p>
            <ul className={listClass}>
              <li><strong>Website and enquiry information:</strong> pages visited, referral source, approximate country, browser, operating system, device type, visit duration, page speed, errors, clicks, and the details you enter into project, proposal or partner forms.</li>
              <li><strong>Contact and account information:</strong> name, work email, organisation, role, login details, preferences and correspondence.</li>
              <li><strong>Customer and platform information:</strong> workflow configuration, files or text you choose to submit, AI prompts and outputs, operational records, diagnostics and audit logs.</li>
              <li><strong>Transaction information:</strong> invoices, subscription status and payment records. Payment card details are handled by the payment provider shown at checkout rather than directly by our website forms.</li>
              <li><strong>Business-contact information:</strong> professional contact details and organisation information obtained from you, our customers, public business sources or business-data providers such as Apollo.</li>
            </ul>
            <p className={textClass}>Please do not put passwords, payment-card details, medical records, children's records or other sensitive information into public forms or ordinary email.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">2. How we use information</h2>
            <ul className={listClass}>
              <li>to answer enquiries, prepare requested proposals and manage potential or existing customer relationships;</li>
              <li>to provide, secure, maintain and improve the platform and our engineering services;</li>
              <li>to authenticate users, enforce permissions and keep reliable security and audit records;</li>
              <li>to generate AI-assisted outputs that you or an authorised user request;</li>
              <li>to manage billing, contracts, support, complaints and legal obligations;</li>
              <li>to conduct relevant business-to-business introductions and manage opt-outs and suppression records;</li>
              <li>to understand website performance and which pages and links visitors use.</li>
            </ul>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">3. Website analytics and clicks</h2>
            <p className={textClass}>Lovable's analytics uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify visitors. It cannot recognise a returning visitor; each visit counts independently.</p>
            <p className={textClass}>Lovable collects this data for us. <a href="https://lovable.dev/privacy" target="_blank" rel="noreferrer" className="text-primary hover:underline">Lovable's privacy policy</a> explains how it handles it.</p>
            <p className={textClass}>It records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and which buttons and links they click.</p>
            <p className={textClass}>We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal.</p>
            <p className={textClass}>We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.</p>
            <p className={textClass}>Detailed analytics data is kept for 90 days. Daily summaries of visit and page-view counts, pages seen and referral sources are kept for one year.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">4. Cookies and similar technologies</h2>
            <p className={textClass}>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p>
            <p className={textClass}>If you sign in to a Liftor account, the authentication service sets the cookies needed to keep you signed in and protect the session. Lovable's visitor analytics does not use analytics cookies.</p>
            <p className={textClass}>Read our <Link to="/legal/cookie-policy" className="text-primary hover:underline">Cookie Policy</Link> for the details.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">5. AI and automation</h2>
            <p className={textClass}>When you request an AI proposal or an authorised user uses an AI feature, the relevant submitted text and instructions are processed through Lovable's AI infrastructure and the selected model provider to produce the requested result. We use the output to provide the requested service and keep appropriate operational and audit records.</p>
            <p className={textClass}>AI output can be wrong or incomplete. Proposals, estimates and suggested actions require human review before they become commitments. Sensitive or confidential information should only be submitted where you have the right to do so and the relevant service is intended for it.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">6. Who receives information</h2>
            <p className={textClass}>We do not sell personal information. We share only what is needed with providers supporting the relevant activity, including:</p>
            <ul className={listClass}>
              <li><strong>Lovable:</strong> website hosting, visitor analytics, cloud database, authentication, storage and server-side functions;</li>
              <li><strong>AI model providers through Lovable:</strong> requested proposal, drafting and automation processing;</li>
              <li><strong>Google Fonts:</strong> delivery of website typefaces, which requires your browser to request the font files;</li>
              <li><strong>Smartlead and mailbox providers:</strong> business-email delivery, replies, bounce and unsubscribe handling where used;</li>
              <li><strong>Apollo:</strong> business-contact research and source information where used;</li>
              <li><strong>Winnr:</strong> business-mailbox health and warm-up information where used;</li>
              <li>professional advisers, authorities or other recipients where legally required or necessary to protect rights, security and safety.</li>
            </ul>
            <p className={textClass}>Customer data is separated by organisation and role. Research or contact information is not automatically authorised for marketing or campaign use.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">7. Legal grounds</h2>
            <p className={textClass}>Where UK GDPR, EU GDPR or similar rules apply, we rely on one or more of: performing a contract or taking requested steps before one; legitimate interests in operating, securing and developing our business and making relevant business-to-business contact; compliance with legal obligations; and consent where required.</p>
            <p className={textClass}>You can object to processing based on legitimate interests and withdraw consent where consent is the basis. A business-email opt-out stops further campaign messages, although we may keep a minimal suppression record so the request continues to be respected.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">8. Retention</h2>
            <p className={textClass}>We keep information only while needed for the purpose collected, our contractual relationship, security, dispute resolution and legal obligations. Periods vary by record type. Enquiries that do not become customers may be retained for follow-up and relationship records; campaign suppression and audit evidence may be retained longer to prevent repeated contact and demonstrate what happened.</p>
            <p className={textClass}>Website analytics has the specific periods in section 3. When information is no longer required, we delete, anonymise or securely archive it according to the applicable record and legal requirements.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">9. International processing</h2>
            <p className={textClass}>Liftor and its providers operate internationally, so information may be processed outside your country. Where required, we use appropriate contractual, technical and organisational safeguards for international transfers.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">10. Security</h2>
            <p className={textClass}>We use measures including encrypted connections, authenticated access, role-based permissions, tenant boundaries, monitoring and audit records. No online service can guarantee absolute security. You are responsible for protecting your own credentials and reporting suspected misuse.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">11. Your rights and choices</h2>
            <p className={textClass}>Depending on where you live, you may have rights to access, correct, delete, restrict or object to processing, obtain a portable copy, withdraw consent and complain to a data-protection authority. We may need to verify your identity and authority before completing a request.</p>
            <p className={textClass}>For a Liftor privacy request, contact <a href="mailto:contact@global-solutions-management.com?subject=Liftor%20privacy%20request" className="text-primary hover:underline">contact@global-solutions-management.com</a> with "Liftor privacy request" in the subject. Do not include sensitive documents in your first message.</p>
            <p className={textClass}>For Kindnesss personal-data requests, use <a href="https://joinkindnesss.com/privacy-request" target="_blank" rel="noreferrer" className="text-primary hover:underline">joinkindnesss.com/privacy-request</a> so the request reaches the correct service.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">12. Children's information</h2>
            <p className={textClass}>The public Liftor website and business platform are not intended for children. Do not submit children's records to Liftor business forms. Separate services that work with families or schools have their own privacy information and request routes.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">13. Changes and contact</h2>
            <p className={textClass}>We may update this notice when our services, providers or legal obligations change. The date above shows the current version; material changes will be presented where appropriate.</p>
            <p className={textClass}>Questions can be sent to <a href="mailto:contact@global-solutions-management.com?subject=Liftor%20privacy" className="text-primary hover:underline">contact@global-solutions-management.com</a>. Our legal hub also links to the related terms, security and data-processing documents.</p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-wrap gap-6 text-sm">
          <Link to="/legal" className="text-primary hover:underline">Legal Hub</Link>
          <Link to="/legal/terms-of-service" className="text-primary hover:underline">Terms of Service</Link>
          <Link to="/legal/cookie-policy" className="text-primary hover:underline">Cookie Policy</Link>
          <Link to="/legal/data-processing-agreement" className="text-primary hover:underline">Data Processing Agreement</Link>
        </div>
      </div>
    </main>
    <Footer />
  </div>
);

export default PrivacyPolicy;
