import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from 'react-helmet-async';
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import QuizPage from "./pages/Quiz";
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import ProfilePage from './pages/Profile';
import LearnBeginnerPage from './pages/LearnBeginner';
import LearnIntermediatePage from './pages/LearnIntermediate';
import NotificationsPage from './pages/Notifications';
import VerifyEmailPage from './pages/VerifyEmail';
import { AuthProvider } from '@/context/auth-context';
import { FlowWalletProvider } from '@/context/flow-wallet-context';
import { LearningProvider } from "@/context/learning-context";
import NewsArticlePage from './pages/NewsArticle';
import { SocialProvider } from '@/context/social-context';
import TrendsPage from './pages/Trends';
import { I18nProvider } from '@/context/i18n-context';
import LearnOverview from './pages/LearnOverview';
import ModuleDetail from './pages/ModuleDetail';
import TradingPage from './pages/Trading';
import TradingKycPage from './pages/TradingKyc';
import AnalyticsPage from './pages/Analytics';
import WorkspacePage from './pages/Workspace';
import LabPage from './pages/Lab';

const queryClient = new QueryClient();

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <FlowWalletProvider>
            <LearningProvider>
              <SocialProvider>
                <I18nProvider>
                  <BrowserRouter>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/quiz" element={<QuizPage />} />
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/register" element={<RegisterPage />} />
                      <Route path="/verify-email" element={<VerifyEmailPage />} />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="/notifications" element={<NotificationsPage />} />
                      {/* Legacy beginner route -> redirect to new Learn overview */}
                      <Route path="/learn/beginner" element={<LearnOverview />} />
                      <Route path="/learn/intermediate" element={<LearnIntermediatePage />} />
                      <Route path="/learn" element={<LearnOverview />} />
                      <Route path="/module/:moduleId" element={<ModuleDetail />} />
                      <Route path="/trading" element={<TradingPage />} />
                      <Route path="/onboarding/kyc" element={<TradingKycPage />} />
                      <Route path="/analytics" element={<AnalyticsPage />} />
                      <Route path="/workspace" element={<WorkspacePage />} />
                      <Route path="/lab" element={<LabPage />} />
                      <Route path="/news/:slug" element={<NewsArticlePage />} />
                      <Route path="/trends" element={<TrendsPage />} />
                      {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </BrowserRouter>
                </I18nProvider>
              </SocialProvider>
            </LearningProvider>
          </FlowWalletProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
