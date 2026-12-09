import { MEMBER_KINDS } from '../context.mjs';

/**
 * A description past this budget has outgrown the 1–3 sentences a props table needs. It limits each description, not
 * a component's total, so it doesn't by itself keep a Pine MCP api response under that response's 15,000-character cap.
 */
export const DESCRIPTION_BUDGET = 700;

export default {
  id: 'long-description',
  scope: 'component',
  check({ tag, docs, source }) {
    return MEMBER_KINDS.flatMap(({ kind, key, noun }) =>
      docs[kind]
        .filter((member) => member.docs.length > DESCRIPTION_BUDGET)
        .map((member) => ({
          line: source.members[kind].get(member[key]) ?? source.componentLine,
          message: `${tag}'s ${member[key]} ${noun} description is ${member.docs.length} characters, over the ${DESCRIPTION_BUDGET}-character budget.`,
          hint: "Keep it to 1–3 sentences and move how it works and edge cases into the component's MDX, in the matching example, ## Form Integration or ## Technical notes section.",
        })),
    );
  },
};
