import { Link } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SEOHead from "@/components/SEOHead";

const sectionClass = "space-y-[18px]";
const textClass = "text-foreground";

const CookiePolicy = () => (
  <div className="min-h-screen flex flex-col bg-background">
    <SEOHead title="Cookie policy | Liftor AI" description="The strictly necessary hosting and sign-in cookies used by Liftor AI, and why visitor analytics uses no cookies." />
    <Navbar />
    <main className="flex-1 pt-[72px] pb-[88px]">
      <div className="mx-auto max-w-[900px] px-6" style={{ lineHeight: 1.6 }}>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">Liftor Cookie Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: 6 December 2026</p>

        <div className="mt-[44px] space-y-[44px]">
          <section className={`${sectionClass} ${textClass}`}>
            <p>This policy explains what Liftor's website stores on your device and how visitor measurement works. Liftor AI is operated by Global Solutions Management LLC, a Delaware, United States company.</p>
            <p>Read it with our <Link to="/legal/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link>.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">1. What cookies are</h2>
            <p className={textClass}>Cookies are small files a website or service asks your browser to store. They can support security, sign-in sessions, preferences and measurement. Similar technologies can use other forms of browser storage.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">2. What this website stores</h2>
            <p className={textClass}>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p>
            <p className={textClass}>This hosting cookie supports delivery of the site and is not used for advertising or analytics.</p>
            <p className={textClass}>If you sign in to a Liftor account, the authentication service sets the cookies and browser storage needed to keep you signed in, protect your session and apply your permissions. These are not set merely because you browse the public website.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">3. Visitor analytics uses no cookies</h2>
            <p className={textClass}>Lovable's analytics uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify visitors. It cannot recognise you when you return.</p>
            <p className={textClass}>It records pages visited, referral source, country, browser, operating system, device type, time on site, page speed, errors, and buttons and links clicked. Detailed data is kept for 90 days and daily summaries for one year.</p>
            <p className={textClass}>Lovable collects this data for us. <a href="https://lovable.dev/privacy" target="_blank" rel="noreferrer" className="text-primary hover:underline">Lovable's privacy policy</a> explains how it handles it.</p>
            <p className={textClass}>We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal.</p>
            <p className={textClass}>We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">4. Advertising and third-party content</h2>
            <p className={textClass}>The public Liftor website does not use advertising cookies or advertising pixels. Our pages request typefaces from Google Fonts; that is a content delivery request, not an analytics cookie placed by Lovable.</p>
            <p className={textClass}>A link to another company's website takes you to that company's own service and its own privacy and cookie practices.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">5. Your controls</h2>
            <p className={textClass}>You can block or delete cookies in your browser. Blocking the strictly necessary hosting or sign-in storage may stop pages or authenticated features from working correctly.</p>
            <p className={textClass}>Where your browser offers Global Privacy Control, you can enable it there. When Liftor receives that signal, analytics clicks and other actions are not recorded; basic, non-cookie visit statistics continue as described above.</p>
          </section>

          <section className={sectionClass}>
            <h2 className="text-2xl font-semibold text-foreground">6. Updates and contact</h2>
            <p className={textClass}>We update this policy when our hosting, authentication or measurement practices change. The date above identifies this version.</p>
            <p className={textClass}>Questions can be sent to <a href="mailto:contact@global-solutions-management.com?subject=Liftor%20cookie%20question" className="text-primary hover:underline">contact@global-solutions-management.com</a>.</p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-wrap gap-6 text-sm">
          <Link to="/legal" className="text-primary hover:underline">Legal Hub</Link>
          <Link to="/legal/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link>
          <Link to="/legal/terms-of-service" className="text-primary hover:underline">Terms of Service</Link>
        </div>
      </div>
    </main>
    <Footer />
  </div>
);

export default CookiePolicy;
