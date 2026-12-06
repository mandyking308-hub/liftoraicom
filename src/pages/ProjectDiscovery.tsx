import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import SEOHead from "@/components/SEOHead";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";
import { fadeUp } from "@/lib/animations";
import { supabase } from "@/integrations/supabase/client";

const inputClass = "bg-secondary border-border";

const ProjectDiscovery = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [projectScale, setProjectScale] = useState("");
  const [timeline, setTimeline] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const formElement = e.currentTarget;
    const values = new FormData(formElement);
    const text = (name: string) => String(values.get(name) ?? "").trim();

    try {
      const { data, error: submitError } = await supabase.rpc("submit_public_proposal", {
        p_payload: {
          company_name: text("companyName"),
          industry,
          company_size: companySize,
          contact_name: text("contactName"),
          contact_email: text("contactEmail"),
          project_types: ["Project discovery"],
          business_problem: `Project description: ${text("projectDescription")}\n\nBusiness problem: ${text("businessProblem")}\n\nDesired outcome: ${text("desiredOutcome")}`,
          processes_to_automate: ["To be scoped during project discovery"],
          project_scale: projectScale,
          timeline,
        },
      });
      if (submitError) throw submitError;
      if (typeof data !== "string" || !data) throw new Error("The enquiry reference was not returned.");
      setReference(data);
      formElement.reset();
      setIndustry("");
      setCompanySize("");
      setProjectScale("");
      setTimeline("");
    } catch {
      setError("Your request was not recorded. Please keep this page open and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead title="Start a Project | Liftor AI" description="Tell us about your organisation and the intelligent systems you want to build. Liftor AI will review your requirements and contact you." />
      <Navbar />

      <section className="pt-32 pb-24">
        <div className="container">
          <motion.div initial="hidden" animate="visible" className="max-w-3xl">
            <motion.p variants={fadeUp} custom={0} className="text-sm font-medium text-primary tracking-widest uppercase mb-3">Get Started</motion.p>
            <motion.h1 variants={fadeUp} custom={1} className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6">Project Discovery</motion.h1>
            <motion.p variants={fadeUp} custom={2} className="text-lg text-muted-foreground leading-relaxed">
              Tell us about your project. We'll review your requirements and get back to you with a tailored approach.
            </motion.p>
          </motion.div>
        </div>
      </section>

      <section className="pb-24">
        <div className="container max-w-2xl">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} className="p-8 rounded-xl border border-border/50 bg-card">
            {reference ? (
              <div role="status" className="space-y-4">
                <h2 className="text-2xl font-semibold">Request recorded</h2>
                <p className="text-muted-foreground">Thank you. Liftor has recorded your project enquiry and will review it.</p>
                <p className="text-sm">Your reference: <span className="font-mono break-all">{reference}</span></p>
                <Button variant="outline" onClick={() => setReference("")}>Submit another request</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contactName" className="text-sm font-medium mb-1.5 block">Your name</label>
                    <Input id="contactName" name="contactName" required maxLength={200} autoComplete="name" placeholder="Full name" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="contactEmail" className="text-sm font-medium mb-1.5 block">Work email</label>
                    <Input id="contactEmail" name="contactEmail" required type="email" maxLength={320} autoComplete="email" placeholder="you@company.com" className={inputClass} />
                  </div>
                </div>
                <div>
                  <label htmlFor="companyName" className="text-sm font-medium mb-1.5 block">Company name</label>
                  <Input id="companyName" name="companyName" required maxLength={200} autoComplete="organization" placeholder="Your company" className={inputClass} />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Industry</label>
                    <Select required value={industry} onValueChange={setIndustry}>
                      <SelectTrigger aria-label="Industry" className={inputClass}><SelectValue placeholder="Select industry" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Enterprise">Enterprise</SelectItem>
                        <SelectItem value="Financial Services">Financial Services</SelectItem>
                        <SelectItem value="Family Office">Family Office</SelectItem>
                        <SelectItem value="Startup">Startup</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Company size</label>
                    <Select required value={companySize} onValueChange={setCompanySize}>
                      <SelectTrigger aria-label="Company size" className={inputClass}><SelectValue placeholder="Select size" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1–10">1–10 people</SelectItem>
                        <SelectItem value="11–50">11–50 people</SelectItem>
                        <SelectItem value="51–250">51–250 people</SelectItem>
                        <SelectItem value="251+">251+ people</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <label htmlFor="projectDescription" className="text-sm font-medium mb-1.5 block">Project description</label>
                  <Textarea id="projectDescription" name="projectDescription" required maxLength={3000} placeholder="Describe your project..." className={`${inputClass} min-h-[100px]`} />
                </div>
                <div>
                  <label htmlFor="businessProblem" className="text-sm font-medium mb-1.5 block">Business problem</label>
                  <Textarea id="businessProblem" name="businessProblem" required maxLength={3000} placeholder="What problem are you trying to solve?" className={`${inputClass} min-h-[80px]`} />
                </div>
                <div>
                  <label htmlFor="desiredOutcome" className="text-sm font-medium mb-1.5 block">Desired outcome</label>
                  <Textarea id="desiredOutcome" name="desiredOutcome" required maxLength={3000} placeholder="What does success look like?" className={`${inputClass} min-h-[80px]`} />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Project scale</label>
                    <Select required value={projectScale} onValueChange={setProjectScale}>
                      <SelectTrigger aria-label="Project scale" className={inputClass}><SelectValue placeholder="Select scale" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MVP / Proof of Concept">MVP / Proof of Concept</SelectItem>
                        <SelectItem value="Mid-Scale Platform">Mid-Scale Platform</SelectItem>
                        <SelectItem value="Enterprise System">Enterprise System</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1.5 block">Timeline</label>
                    <Select required value={timeline} onValueChange={setTimeline}>
                      <SelectTrigger aria-label="Timeline" className={inputClass}><SelectValue placeholder="Select timeline" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1–3 months">1–3 months</SelectItem>
                        <SelectItem value="3–6 months">3–6 months</SelectItem>
                        <SelectItem value="6+ months">6+ months</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  We use these details to review and answer your enquiry. Don't include passwords, payment details or sensitive personal information. Read our <Link to="/legal/privacy-policy" className="text-primary underline">Privacy Policy</Link>.
                </p>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button type="submit" variant="glow" className="w-full" disabled={loading}>{loading ? "Recording your request…" : "Submit Discovery Request"}</Button>
              </form>
            )}
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ProjectDiscovery;
