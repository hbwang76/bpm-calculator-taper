// /refund/ — the refund policy, rendered by the shared legal shell.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import LegalPage from "./LegalPage";

export default function RefundPage({ content, config, route }: { content: PageContent; config: SiteConfig; route: Route }) {
  return <LegalPage content={content} config={config} route={route} />;
}
