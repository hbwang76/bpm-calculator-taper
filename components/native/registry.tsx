import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import AboutPage from "./AboutPage";
import AbletonAutoDetectBpmPage from "./AbletonAutoDetectBpmPage";
import AbletonFindBpmOfClipPage from "./AbletonFindBpmOfClipPage";
import HeartRateTapPage from "./HeartRateTapPage";
import HowToFindBpmPage from "./HowToFindBpmPage";
import Metronome120Page from "./Metronome120Page";
import TempoTermsPage from "./TempoTermsPage";
import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/about/": AboutPage,
  "/ableton-auto-detect-bpm/": AbletonAutoDetectBpmPage,
  "/ableton-find-bpm-of-clip/": AbletonFindBpmOfClipPage,
  "/heart-rate-tap/": HeartRateTapPage,
  "/how-to-find-bpm-of-a-song/": HowToFindBpmPage,
  "/tempo-terms/": TempoTermsPage,
  "/120-bpm-metronome/": Metronome120Page,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};

