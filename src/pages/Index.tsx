import Navbar from "@/components/ui/navbar";
import HeroSection from "@/components/ui/hero-section";
import ValueProposition from "@/components/ui/value-proposition";
import MarketSnapshot from "@/components/ui/market-snapshot";
import LearningRoadmap from "@/components/ui/learning-roadmap";
import InteractiveSection from "@/components/ui/interactive-section";
import NewsInsights from "@/components/ui/news-insights";
import CommunitySection from "@/components/ui/community-section";
import Footer from "@/components/ui/footer";

const Index = () => {
  return (
  <div id="top" className="min-h-screen bg-background">
      <Navbar />
      <HeroSection />
  <div id="about"><ValueProposition /></div>
  <div id="market"><MarketSnapshot /></div>
  <div id="learn"><LearningRoadmap /></div>
  <div id="interactive"><InteractiveSection /></div>
  <div id="news"><NewsInsights /></div>
  <div id="community"><CommunitySection /></div>
      <Footer />
    </div>
  );
};

export default Index;