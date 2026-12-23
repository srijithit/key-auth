import React from 'react';
import { SiteHeader, HeroSection } from '../components/landing/HeroSection';
import { AuthWalkthrough } from '../components/landing/AuthWalkthrough';
import { FeatureExplorer } from '../components/landing/FeatureExplorer';
import { PoliciesAndBuilders } from '../components/landing/PoliciesAndBuilders';
import { VoicesPricingFaq } from '../components/landing/VoicesPricingFaq';

export default function LandingPage() {
  return (
    <div id="top" style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <SiteHeader />
      <main>
        <HeroSection />
        <AuthWalkthrough />
        <FeatureExplorer />
        <PoliciesAndBuilders />
        <VoicesPricingFaq />
      </main>
    </div>
  );
}
