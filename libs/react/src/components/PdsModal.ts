import { createElement } from 'react';

import type { JSX } from '@pine-ds/core/components';

import { PdsModalInner } from './inner-proxies';
import { createForwardRef } from './react-component-lib/utils';
import type { StencilReactExternalProps, StencilReactForwardedRef } from './react-component-lib/utils';

type PdsModalContainerProps = StencilReactExternalProps<JSX.PdsModal, HTMLPdsModalElement> & {
  forwardedRef: StencilReactForwardedRef<HTMLPdsModalElement>;
};

type PdsModalEventHandler = NonNullable<JSX.PdsModal['onPdsModalOpen' | 'onPdsModalClose']>;

// pdsModalOpen and pdsModalClose bubble, so a nested modal's events also reach the handlers of the modal around it.
// They're filtered here rather than stopped, so listeners further up still hear every open and close.
const ownEventsOnly = (handler: PdsModalEventHandler): PdsModalEventHandler =>
  function (this: HTMLPdsModalElement, event) {
    if (event.target === event.currentTarget) handler.call(this, event);
  };

const PdsModalContainer = ({ forwardedRef, ...props }: PdsModalContainerProps) => {
  const { onPdsModalOpen, onPdsModalClose } = props;
  if (onPdsModalOpen) props.onPdsModalOpen = ownEventsOnly(onPdsModalOpen);
  if (onPdsModalClose) props.onPdsModalClose = ownEventsOnly(onPdsModalClose);

  return createElement(PdsModalInner, { ...props, ref: forwardedRef });
};

export const PdsModal = createForwardRef<JSX.PdsModal, HTMLPdsModalElement>(PdsModalContainer, 'PdsModal');
