import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The one copy renderer every page shares: turns [label](href) into <a>,
 * **bold** into <strong>, keeping the approved words otherwise verbatim.
 * Inline only — paragraphs stay where the page puts them.
 */
export function Copy({ text }: { text: string }): ReactNode {
  const nodes: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (m[2] !== undefined) {
      nodes.push(
        <Link key={`a${k++}`} href={m[2]}>
          {m[1]}
        </Link>
      );
    } else {
      nodes.push(<strong key={`b${k++}`}>{m[3]}</strong>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}
