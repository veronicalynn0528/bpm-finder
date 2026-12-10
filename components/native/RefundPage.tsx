import { LegalDoc } from "./LegalDoc";

export default function RefundPage({ content, config }: { content: unknown; config: unknown }) {
  return <LegalDoc content={content as never} config={config as never} />;
}
