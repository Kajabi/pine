import type { JSX } from '@pine-ds/core/components';
import { defineCustomElement as definePdsModal } from '@pine-ds/core/components/pds-modal.js';
import type { JSX as PdsIconsJSX } from '@pine-ds/icons';
import { defineCustomElement as definePdsIcon } from '@pine-ds/icons/components/pds-icon.js';

import { createReactComponent } from './react-component-lib';

export const PdsModalInner = /*@__PURE__*/ createReactComponent<JSX.PdsModal, HTMLPdsModalElement>(
  'pds-modal',
  undefined,
  undefined,
  definePdsModal
);

// @pine-ds/icons
export const PdsIconInner = /*@__PURE__*/ createReactComponent<PdsIconsJSX.PdsIcon, HTMLPdsIconElement>(
  'pds-icon',
  undefined,
  undefined,
  definePdsIcon
);
