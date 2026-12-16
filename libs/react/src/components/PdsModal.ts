import { createElement } from 'react';

import type { JSX } from '@pine-ds/core/components';

import { PdsModalInner } from './inner-proxies';
import { createForwardRef } from './react-component-lib/utils';
import type { StencilReactExternalProps, StencilReactForwardedRef } from './react-component-lib/utils';

type PdsModalContainerProps = StencilReactExternalProps<JSX.PdsModal, HTMLPdsModalElement> & {
  forwardedRef: StencilReactForwardedRef<HTMLPdsModalElement>;
};

const PdsModalContainer = ({ forwardedRef, ...props }: PdsModalContainerProps) => {
  const { onPdsModalClose } = props;
  if (onPdsModalClose) {
    // pdsModalClose bubbles, so a modal nested in this one's content would reach this handler too.
    // It's filtered here rather than stopped, so listeners further up still hear every close.
    props.onPdsModalClose = function (this: HTMLPdsModalElement, event) {
      if (event.target === event.currentTarget) onPdsModalClose.call(this, event);
    };
  }

  return createElement(PdsModalInner, { ...props, ref: forwardedRef });
};

export const PdsModal = createForwardRef<JSX.PdsModal, HTMLPdsModalElement>(PdsModalContainer, 'PdsModal');
