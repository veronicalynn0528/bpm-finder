import { LegalDoc } from "./LegalDoc";

export default function PrivacyPage({ content, config }: { content: unknown; config: unknown }) {
  return <LegalDoc content={content as never} config={config as never} />;
}
