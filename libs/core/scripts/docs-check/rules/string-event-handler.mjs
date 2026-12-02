/**
 * Checks that the JSX a page renders passes event handlers as functions. Storybook renders MDX with React, which never
 * runs a string handler, so a live example with one does nothing.
 */
export default {
  id: 'string-event-handler',
  scope: 'page',
  check(page) {
    return page.stringHandlers.map((handler) => ({
      line: handler.line,
      message: `${handler.name} on <${handler.tag}> has a string value. React never runs a string event handler, so it does nothing on the live page.`,
      hint: 'Pass a function, such as onClick={() => …}. The webComponent code in mdxSource is HTML that is only shown, so it can keep the string.',
    }));
  },
};
