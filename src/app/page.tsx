import Navbar from "@/components/navbar";
import Hero from "@/components/hero";
import Workflow from "@/components/workflow";
import CreditDashboard from "@/components/credit-dashboard";
import Security from "@/components/security";
import Pricing from "@/components/pricing";
import Footer from "@/components/footer";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <section id="how-it-works">
          <Workflow />
        </section>
        <section id="features">
          <CreditDashboard />
        </section>
        <section id="security">
          <Security />
        </section>
        <Pricing />
      </main>
      <Footer />
    </>
  );
}
