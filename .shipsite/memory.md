# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-14 · QA keeps finding: site-outcome:unreachable: / did not open (navigation timeout) — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_d8ef3298-ebd-infra-qa)

## Lessons
- 2026-12-11 · record_fix on this workspace only accepts A-numbered checklist ids (A1…A30); a repair brief's own finding numbers are refused, so map each repair finding to its A id when one exists and otherwise carry verification evide — why: Eight post-launch B findings all failed record_fix with "item is one of A1…A30"; only the two that map to A ids (A1, A12) could be recorded. (from run_211070b8-7b5)
- 2026-12-10 · 设计交接给构建：check_design 的 changes 参数必须是真实 JSON 对象（顶层契约字段），不能传占位字符串；首屏 h1 需以主关键词开头（"BPM Finder — find the BPM and key of any song…"）才符合同名检查。 — why: 本轮三次 changes 传占位符被拒；首次渲染 h1 缺关键词被要求修改后重渲成功。 (from run_d24ad496-339-design)
