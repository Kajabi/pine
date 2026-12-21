## 5.7.1 (2026-12-21)

### Bug Fixes 🐛

- **pds-loader:** draw the spinner as a round-capped arc on a track ([#1104](https://github.com/Kajabi/pine/pull/1104))
- **pds-tabs:** skip disabled tabs on arrow, Home and End navigation ([#1103](https://github.com/Kajabi/pine/pull/1103))
- **pds-toast:** pause auto-dismiss while hovered, focused, pressed or hidden ([#1105](https://github.com/Kajabi/pine/pull/1105))

### Styles 🎨

- **pds-chip:** enlarge dot and widen label gap ([#1102](https://github.com/Kajabi/pine/pull/1102))

### ❤️ Thank You

- Sam Croswell

## 5.7.0 (2026-12-18)

### Features 🚀

- **pds-combobox:** add the picked option to pdsComboboxChange as item ([#1092](https://github.com/Kajabi/pine/pull/1092))
- **pds-datepicker:** change one end of a range from the footer ([#1090](https://github.com/Kajabi/pine/pull/1090))
- **pds-multiselect:** add option descriptions, matched by search and shown in code font on request ([8f582635](https://github.com/Kajabi/pine/commit/8f582635))

### Bug Fixes 🐛

- **pds-avatar:** size the host to its graphic without a line of text below it ([#1093](https://github.com/Kajabi/pine/pull/1093))
- **pds-combobox:** name an async-url value from a slotted option before a fetch finds it ([#1095](https://github.com/Kajabi/pine/pull/1095))
- **pds-datepicker:** show its invalid, min and max date messages below the field ([#1098](https://github.com/Kajabi/pine/pull/1098))
- **pds-multiselect:** name async-url values from slotted options before a fetch finds them ([#1094](https://github.com/Kajabi/pine/pull/1094))
- **pds-multiselect:** name described options by their text and keep the create row and chip width ([e71cbc6b](https://github.com/Kajabi/pine/commit/e71cbc6b))
- **pds-multiselect:** line the checkbox up with the option text, not its description ([ddaa71c1](https://github.com/Kajabi/pine/commit/ddaa71c1))
- **pds-progress:** respect reduced motion and end the animated bar at its full width ([#1091](https://github.com/Kajabi/pine/pull/1091))

### Documentation 📄

- **pds-multiselect:** document option descriptions ([8b62b068](https://github.com/Kajabi/pine/commit/8b62b068))
- **pds-multiselect:** neutral description examples, async search and accessibility notes ([ed1d45b0](https://github.com/Kajabi/pine/commit/ed1d45b0))
- **pds-multiselect:** scope the async-url search exception to current-search results ([e83950d1](https://github.com/Kajabi/pine/commit/e83950d1))

### Styles 🎨

- **pds-multiselect:** style option descriptions under the option text ([0958cc3e](https://github.com/Kajabi/pine/commit/0958cc3e))

### ❤️ Thank You

- Michelle Child @michellechild
- Phillip Lovelace

## 5.6.4 (2026-12-11)

### Bug Fixes 🐛

- **pds-datepicker:** stop stacked range months leaving a gap beside the calendar ([#1089](https://github.com/Kajabi/pine/pull/1089))
- **pds-multiselect:** jump to the highlighted option, not scroll smoothly, under reduced motion ([#1088](https://github.com/Kajabi/pine/pull/1088))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.6.3 (2026-12-10)

### Bug Fixes 🐛

- **pds-combobox:** skip the render pass once the combobox is removed ([#1082](https://github.com/Kajabi/pine/pull/1082))
- **pds-combobox:** close when removed and stay open when moved ([#1085](https://github.com/Kajabi/pine/pull/1085))
- **pds-combobox:** open a list with a selection scrolled to it, however it opens ([#1086](https://github.com/Kajabi/pine/pull/1086))
- **pds-combobox:** center a flyout's selection on open, and respect reduced motion ([#1087](https://github.com/Kajabi/pine/pull/1087))
- **pds-multiselect, pds-combobox:** list async-url results as the server returns them ([#1084](https://github.com/Kajabi/pine/pull/1084))
- **pds-popover:** skip the portal when removed before it loads ([#1081](https://github.com/Kajabi/pine/pull/1081))
- **pds-tooltip:** drop late and duplicate portal positions ([#1083](https://github.com/Kajabi/pine/pull/1083))

### Documentation 📄

- **pds-combobox:** shorten the dropdownMount and groupDisplay descriptions ([#1079](https://github.com/Kajabi/pine/pull/1079))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.6.2 (2026-12-09)

### Bug Fixes 🐛

- **pds-multiselect:** keep a lone create row in place while an async search loads ([#1078](https://github.com/Kajabi/pine/pull/1078))

### ❤️ Thank You

- Quinton Jason

## 5.6.1 (2026-12-09)

### Bug Fixes 🐛

- **pds-combobox:** load the next page when the keyboard reaches the last option ([#1076](https://github.com/Kajabi/pine/pull/1076))
- **pds-tooltip:** skip the portal when removed before an open renders ([#1077](https://github.com/Kajabi/pine/pull/1077))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.6.0 (2026-12-09)

### Features 🚀

- **pds-combobox:** add required and requiredMessage props ([#1069](https://github.com/Kajabi/pine/pull/1069))

### Bug Fixes 🐛

- **pds-combobox:** pass a supported size to the loading spinners ([#1073](https://github.com/Kajabi/pine/pull/1073))
- **pds-combobox:** keep listed options in place while a search loads ([#1075](https://github.com/Kajabi/pine/pull/1075))
- **pds-loader:** fall back to md when size isn't a known name or a CSS length ([#1074](https://github.com/Kajabi/pine/pull/1074))
- **pds-multiselect:** keep listed options in place while async options load ([#1072](https://github.com/Kajabi/pine/pull/1072))
- **pds-tooltip:** hide the tooltip while its trigger is scrolled out of view ([#1068](https://github.com/Kajabi/pine/pull/1068))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.5.0 (2026-12-08)

### Features 🚀

- **pds-datepicker:** report the picked preset when several cover the same days ([e8e7fd96](https://github.com/Kajabi/pine/commit/e8e7fd96))

### Bug Fixes 🐛

- **pds-combobox:** keep a key pressed before the keyboard open finishes ([#1070](https://github.com/Kajabi/pine/pull/1070))
- **pds-datepicker:** drop a preset the datepicker set when the value is set from outside ([e2075cdc](https://github.com/Kajabi/pine/commit/e2075cdc))
- **pds-datepicker:** keep the picked preset in the datepicker, not in the preset prop ([9527bd16](https://github.com/Kajabi/pine/commit/9527bd16))

### ❤️ Thank You

- Phillip Lovelace
- Tom Kiefhaber

## 5.4.0 (2026-12-07)

### Features 🚀

- **core:** fire a native change from form components when the user changes them ([#1060](https://github.com/Kajabi/pine/pull/1060))
- **pds-box:** add max-width and max-height props ([#1065](https://github.com/Kajabi/pine/pull/1065))
- **pds-checkbox:** add unchecked-value and reflect name ([#1056](https://github.com/Kajabi/pine/pull/1056))
- **pds-combobox:** add open() and close() methods ([#1063](https://github.com/Kajabi/pine/pull/1063))
- **pds-image:** reflect a read-only load state ([#1048](https://github.com/Kajabi/pine/pull/1048))
- **pds-tabs:** add custom properties for tab padding ([#1062](https://github.com/Kajabi/pine/pull/1062))

### Bug Fixes 🐛

- **core:** use defined tokens for the pds-avatar badge radius and pds-copytext weight ([#1047](https://github.com/Kajabi/pine/pull/1047))
- **core:** show and hide the combobox chip trigger and radio image with their host ([#1053](https://github.com/Kajabi/pine/pull/1053))
- **pds-avatar:** fall back to the initials or icon when the image fails to load ([#1052](https://github.com/Kajabi/pine/pull/1052))
- **pds-box:** hide a box with the hidden attribute without the global stylesheet ([#1066](https://github.com/Kajabi/pine/pull/1066))
- **pds-combobox:** match the chip trigger fallback to a dropdown pds-chip ([#1051](https://github.com/Kajabi/pine/pull/1051))
- **pds-combobox:** truncate long chip options when truncate is set ([#1055](https://github.com/Kajabi/pine/pull/1055))
- **pds-combobox:** focus and scroll to the option once a keyboard-opened list renders ([#1058](https://github.com/Kajabi/pine/pull/1058))
- **pds-combobox:** show cut labels in the truncation tooltip, from the keyboard too ([#1059](https://github.com/Kajabi/pine/pull/1059))
- **pds-filter:** show and hide the trigger with its host instead of easing visibility ([#1054](https://github.com/Kajabi/pine/pull/1054))
- **pds-multiselect:** focus the search input when opened before child components load ([#1049](https://github.com/Kajabi/pine/pull/1049))
- **pds-radio:** forward host aria-describedby to the input ([#1061](https://github.com/Kajabi/pine/pull/1061))
- **pds-tooltip:** dismiss tooltips on Escape ([#1057](https://github.com/Kajabi/pine/pull/1057))

### Documentation 📄

- **tokens:** limit text-subtle to large text and fix stale text contrast ([#1064](https://github.com/Kajabi/pine/pull/1064))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.3.0 (2026-12-03)

### Features 🚀

- **pds-multiselect:** add required-message to localize the required validation message ([#1030](https://github.com/Kajabi/pine/pull/1030))

### Bug Fixes 🐛

- **core:** pass the host aria-label to the pds-copytext and pds-filter buttons ([#1032](https://github.com/Kajabi/pine/pull/1032))
- **core:** use defined dimension tokens for radio-group gaps and micro button padding ([#1043](https://github.com/Kajabi/pine/pull/1043))
- **core:** show slotted text in the truncation tooltip of pds-chip and pds-table-cell ([#1044](https://github.com/Kajabi/pine/pull/1044))
- **pds-combobox:** fetch async options when the keyboard opens the input trigger ([#1029](https://github.com/Kajabi/pine/pull/1029))
- **pds-combobox:** move tab out of an open list to the next control ([#1039](https://github.com/Kajabi/pine/pull/1039))
- **pds-combobox, pds-multiselect:** empty the selection on form reset ([#1033](https://github.com/Kajabi/pine/pull/1033))
- **pds-dropdown-menu:** keep the menu working inside another component's shadow root ([#1031](https://github.com/Kajabi/pine/pull/1031))
- **pds-dropdown-menu:** keep item styles off raw triggers and read slots passed through a wrapper ([#1041](https://github.com/Kajabi/pine/pull/1041))
- **pds-multiselect:** drop aria-required from the trigger button ([#1034](https://github.com/Kajabi/pine/pull/1034))
- **pds-multiselect:** keep the panel open inside another shadow root and see changes after a move ([#1037](https://github.com/Kajabi/pine/pull/1037))
- **pds-multiselect:** keep positioning, loading and a pending search going when moved ([#1042](https://github.com/Kajabi/pine/pull/1042))
- **pds-table:** re-render the head, rows and cells when a table prop changes at runtime ([#1040](https://github.com/Kajabi/pine/pull/1040))
- **pds-textarea:** hide the label wrapper's margin along with its label ([#1046](https://github.com/Kajabi/pine/pull/1046))

### Documentation 📄

- drop the three MCP tools pine-mcp already removed ([#1035](https://github.com/Kajabi/pine/pull/1035))
- **pds-modal:** make the close buttons in the live examples close the modal ([#1036](https://github.com/Kajabi/pine/pull/1036))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.2.2 (2026-12-01)

### Documentation 📄

- **pds-box:** give border-radius sizes in px, --pine-border-radius-sm is 8px ([#1028](https://github.com/Kajabi/pine/pull/1028))

### ❤️ Thank You

- Quinton Jason

## 5.2.1 (2026-12-01)

### Bug Fixes 🐛

- **pds-datepicker, pds-sortable-item:** use --pine-border-radius-xs for 4px corners ([#1026](https://github.com/Kajabi/pine/pull/1026))

### Documentation 📄

- **core:** name the alternative in when not to use ([#1024](https://github.com/Kajabi/pine/pull/1024))
- **core:** soften the switch and checkbox rule ([#1025](https://github.com/Kajabi/pine/pull/1025))
- **core:** link the alternatives in when not to use ([#1027](https://github.com/Kajabi/pine/pull/1027))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.2.0 (2026-11-25)

### Features 🚀

- **pds-box:** add border-style prop for dashed borders ([#1023](https://github.com/Kajabi/pine/pull/1023))

### Documentation 📄

- **core:** write docs links as markdown, styled like pds-link ([#1021](https://github.com/Kajabi/pine/pull/1021))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 5.1.3 (2026-11-24)

### Bug Fixes 🐛

- **core:** keep example indentation, drop escapes and fill status tables in docs-content ([#1017](https://github.com/Kajabi/pine/pull/1017))
- **core:** keep example indentation in Storybook's code panels and Copy button ([#1019](https://github.com/Kajabi/pine/pull/1019))

### Documentation 📄

- **core:** keep demo scaffolding out of divider, tabs and modal example code ([#1016](https://github.com/Kajabi/pine/pull/1016))
- **core:** describe how Pine MCP's forceRefresh reads the newest Pine release ([#1018](https://github.com/Kajabi/pine/pull/1018))
- **core:** add Examples sections, live code examples and pds-text modal previews ([#1020](https://github.com/Kajabi/pine/pull/1020))
- **pds-combobox:** split the async examples by language and handle failed and stale requests ([#1015](https://github.com/Kajabi/pine/pull/1015))

### ❤️ Thank You

- Phillip Lovelace

## 5.1.2 (2026-11-23)

### Bug Fixes 🐛

- **forms:** stop stale disabled/required validity from blocking or passing submission ([#956](https://github.com/Kajabi/pine/pull/956))
- **pds-combobox:** close the list once its trigger scrolls out of view ([#1013](https://github.com/Kajabi/pine/pull/1013))

### ❤️ Thank You

- Quinton Jason

## 5.1.1 (2026-11-20)

### Documentation 📄

- **core:** fix docs flagged by docs-content.json and pine-mcp's validator ([#1005](https://github.com/Kajabi/pine/pull/1005))
- **core:** name modal and drawer dialogs, add drawer examples and default-slot docs ([#1008](https://github.com/Kajabi/pine/pull/1008))
- **core:** fix dropdown menu, tooltip and toast docs ([#1010](https://github.com/Kajabi/pine/pull/1010))
- **core:** say what the white text presets and --pine-color-text-primary are for ([#1006](https://github.com/Kajabi/pine/pull/1006))
- **pds-box:** fix layout facts and move the layout rules into guidelines ([#1007](https://github.com/Kajabi/pine/pull/1007))
- **pds-sortable:** move keyboard and localization guidance into their own sections ([#1009](https://github.com/Kajabi/pine/pull/1009))

### ❤️ Thank You

- Phillip Lovelace

## 5.1.0 (2026-11-19)

### Features 🚀

- **core:** publish component docs and guides as docs-content.json ([#1004](https://github.com/Kajabi/pine/pull/1004))
- **pds-multiselect:** emit open and close events and expose the panel as a part ([#992](https://github.com/Kajabi/pine/pull/992))
- **pds-table:** add select-label and select-all-label for the selection checkboxes ([#998](https://github.com/Kajabi/pine/pull/998))

### Bug Fixes 🐛

- **pds-filter:** stop announcing a menu popup and a collapsed clear trigger ([#997](https://github.com/Kajabi/pine/pull/997))
- **pds-filter:** emit close once, detect the popover api, and return focus after escape ([#999](https://github.com/Kajabi/pine/pull/999))

### Documentation 📄

- **core:** fix table, sortable, filters and display docs for events and accessibility duties ([#994](https://github.com/Kajabi/pine/pull/994))
- **core:** fix broken combobox and multiselect examples and document the async-url contract ([#996](https://github.com/Kajabi/pine/pull/996))
- **core:** describe the default slot of 16 components ([#1001](https://github.com/Kajabi/pine/pull/1001))
- **core:** document one rule for decorative icons and drop the redundant aria-hidden ([#1002](https://github.com/Kajabi/pine/pull/1002))
- **core:** move component guidance that only lived in pine-mcp rules into the docs ([#1003](https://github.com/Kajabi/pine/pull/1003))
- **repo:** bring DESIGN.md and AGENTS.md up to date for AI contributors ([#993](https://github.com/Kajabi/pine/pull/993))

### ❤️ Thank You

- Phillip Lovelace

## 5.0.1 (2026-11-13)

### Documentation 📄

- **core:** fix box, row, container and divider docs accuracy and organization ([#986](https://github.com/Kajabi/pine/pull/986))
- **core:** fill in combobox, multiselect and datepicker contracts and regroup their pages ([#988](https://github.com/Kajabi/pine/pull/988))
- **guides:** list every control aria-labelledby can't name and keep six examples per guide ([#985](https://github.com/Kajabi/pine/pull/985))
- **pds-table:** fix table, tabs and accordion docs for events, keyboard and organization ([#987](https://github.com/Kajabi/pine/pull/987))

### Styles 🎨

- **pds-combobox:** ease trigger-width changes after load ([#990](https://github.com/Kajabi/pine/pull/990))

### ❤️ Thank You

- Phillip Lovelace

# 5.0.0 (2026-11-13)

### Bug Fixes 🐛

- ⚠️  **core:** stop writing component-id onto the host id ([#887](https://github.com/Kajabi/pine/pull/887))
- **pds-multiselect:** show the item's name for a single selection and match the combobox list spacing ([#982](https://github.com/Kajabi/pine/pull/982))

### Documentation 📄

- **core:** correct form control behavior claims and finish the pds-switch form docs ([#984](https://github.com/Kajabi/pine/pull/984))

### ⚠️  Breaking Changes

- ⚠️  **core:** stop writing component-id onto the host id ([#887](https://github.com/Kajabi/pine/pull/887))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 4.12.0 (2026-11-13)

### Features 🚀

- **pds-box:** margin auto, container prop, flex shrink fix and fit docs ([#972](https://github.com/Kajabi/pine/pull/972))
- **pds-datepicker:** let a preset of your own follow today with day offsets ([#955](https://github.com/Kajabi/pine/pull/955))
- **pds-dropdown-menu-item:** add a start slot and keep disabled items from emitting pdsClick ([#973](https://github.com/Kajabi/pine/pull/973))
- **pds-image:** crop an image to a shape instead of stretching it ([#947](https://github.com/Kajabi/pine/pull/947))
- **pds-image:** emit load and error events from the inner image ([#971](https://github.com/Kajabi/pine/pull/971))
- **pds-sortable:** reorder items from the keyboard ([#975](https://github.com/Kajabi/pine/pull/975))
- **pds-switch:** add unchecked-value and forward aria-describedby to the input ([#974](https://github.com/Kajabi/pine/pull/974))
- **pds-table:** add column widths and a fixed table layout ([#966](https://github.com/Kajabi/pine/pull/966))

### Bug Fixes 🐛

- **core:** size overlay panels as border-box without changing how they render ([#970](https://github.com/Kajabi/pine/pull/970))
- **pds-button:** show slotted start and end content from the first paint ([#963](https://github.com/Kajabi/pine/pull/963))
- **pds-combobox:** show the selection from the first paint, and keep list-only badges out of the field ([#965](https://github.com/Kajabi/pine/pull/965))
- **pds-combobox:** polish drill-in spacing, alignment and hover states ([#940](https://github.com/Kajabi/pine/pull/940))
- **pds-combobox:** glide the drill-in height and slide the header with the groups ([#941](https://github.com/Kajabi/pine/pull/941))
- **pds-combobox:** mark the selection with the check alone, and ring the row the arrow keys reach ([#944](https://github.com/Kajabi/pine/pull/944))
- **pds-combobox:** size option chips to their label ([#962](https://github.com/Kajabi/pine/pull/962))
- **pds-dropdown-menu:** close the menu once its trigger scrolls out of view ([#967](https://github.com/Kajabi/pine/pull/967))
- **pds-dropdown-menu-item:** show the focus ring for keyboard focus only ([#964](https://github.com/Kajabi/pine/pull/964))
- **pds-radio:** show keyboard focus on image radio cards ([#897](https://github.com/Kajabi/pine/pull/897))
- **pds-text:** reveal clipped text that reaches a component through a slot ([#948](https://github.com/Kajabi/pine/pull/948))

### Documentation 📄

- **core:** polish form and selection component docs ([#953](https://github.com/Kajabi/pine/pull/953))
- **core:** fix broken storybook links, readme titles and two misfiled doc pages ([#950](https://github.com/Kajabi/pine/pull/950))
- **core:** polish overlay, table and navigation component docs ([#954](https://github.com/Kajabi/pine/pull/954))
- **core:** polish layout, content and display component docs ([#952](https://github.com/Kajabi/pine/pull/952))
- **core:** fill empty JSDoc for shadow parts, events and methods ([#957](https://github.com/Kajabi/pine/pull/957))
- **core:** fill popover, tooltip and dropdown menu guidance and example gaps ([#959](https://github.com/Kajabi/pine/pull/959))
- **core:** add missing guidance to text, image, icon and link docs ([#958](https://github.com/Kajabi/pine/pull/958))
- **core:** make doc examples valid with template-literal snippets, accepted values and react conventions ([#960](https://github.com/Kajabi/pine/pull/960))
- **core:** refresh intro, resource, contributor and agent skill docs ([#969](https://github.com/Kajabi/pine/pull/969))
- **core:** correct form control docs for events, reset, labeling and per-component gaps ([#978](https://github.com/Kajabi/pine/pull/978))
- **core:** fix onboarding setup, v4 migration and package readmes ([#979](https://github.com/Kajabi/pine/pull/979))
- **guides:** polish guides, intro, repo and token docs ([#951](https://github.com/Kajabi/pine/pull/951))
- **guides:** fix guide accuracy and fill forms, accessibility, layout, events and rtl gaps ([#981](https://github.com/Kajabi/pine/pull/981))
- **pds-button:** fix guidance and accuracy gaps in button, chip, alert and display docs ([#980](https://github.com/Kajabi/pine/pull/980))
- **pds-datepicker:** keep month-day value guidance stack-neutral and scope the ISO-8601 claim ([#939](https://github.com/Kajabi/pine/pull/939))
- **pds-link:** keep external supported and document its target override ([#976](https://github.com/Kajabi/pine/pull/976))
- **pds-modal:** fill modal and drawer structure, sizing and guidance gaps ([#968](https://github.com/Kajabi/pine/pull/968))
- **tokens:** add token choosing guidance and dark mode docs ([#961](https://github.com/Kajabi/pine/pull/961))
- **tokens:** fix radius tables, add shadow guidance and fix admin pattern recipes ([#977](https://github.com/Kajabi/pine/pull/977))

### ❤️ Thank You

- alliichu
- Phillip Lovelace
- Quinton Jason

## 4.11.0 (2026-11-09)

### Features 🚀

- **pds-datepicker:** add month-day mode for a month and day with no year ([#938](https://github.com/Kajabi/pine/pull/938))

### ❤️ Thank You

- Quinton Jason

## 4.10.0 (2026-11-06)

### Features 🚀

- **pds-combobox:** show a badge after an option's text ([#870](https://github.com/Kajabi/pine/pull/870))
- **pds-combobox:** show a badge on a group row ([#935](https://github.com/Kajabi/pine/pull/935))

### Bug Fixes 🐛

- **pds-checkbox:** center the dash and rtl checkmark, and gray out disabled indeterminate ([#934](https://github.com/Kajabi/pine/pull/934))
- **pds-dropdown-menu:** close the menu when tab moves past the last item instead of wrapping ([#933](https://github.com/Kajabi/pine/pull/933))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 4.9.1 (2026-11-04)

### Bug Fixes 🐛

- **core:** ignore focus on other tab stops in a truncation tooltip's control ([#930](https://github.com/Kajabi/pine/pull/930))
- **pds-link:** stop positioning the anchor on focus, so a stretched row keeps its click area ([#932](https://github.com/Kajabi/pine/pull/932))
- **pds-modal:** raise only nested modal backdrops to the priority tier ([#882](https://github.com/Kajabi/pine/pull/882))
- **pds-multiselect:** keep focus on the trigger when tab closes the panel ([#927](https://github.com/Kajabi/pine/pull/927))
- **pds-radio-group:** name the radiogroup from its group label ([#912](https://github.com/Kajabi/pine/pull/912))
- **pds-text:** skip the truncation tab stop inside a link or button ([#926](https://github.com/Kajabi/pine/pull/926))
- **pds-tooltip:** show tooltips above an open modal dialog or popover ([#928](https://github.com/Kajabi/pine/pull/928))

### Documentation 📄

- **mcp:** send the x-pine-mcp-client header in every Pine MCP setup example ([#931](https://github.com/Kajabi/pine/pull/931))

### ❤️ Thank You

- andrew dally
- Phillip Lovelace
- Quinton Jason

## 4.9.0 (2026-10-29)

### Features 🚀

- **pds-combobox:** add an opt-in truncate for long labels ([#925](https://github.com/Kajabi/pine/pull/925))
- **pds-radio, pds-checkbox:** add a pill variant ([#923](https://github.com/Kajabi/pine/pull/923))

### Bug Fixes 🐛

- label the meaningful icons in pds-alert, pds-toast, pds-avatar and pds-link ([#920](https://github.com/Kajabi/pine/pull/920))
- **pds-button:** forward aria-describedby and aria-labelledby to the inner button ([#919](https://github.com/Kajabi/pine/pull/919))
- **pds-popover:** put an open panel next in the tab order after its trigger ([#921](https://github.com/Kajabi/pine/pull/921))
- **pds-popover:** flip and shift the panel to stay in the viewport ([#922](https://github.com/Kajabi/pine/pull/922))
- **pds-select:** keep the inner select in step with changes to existing options ([#917](https://github.com/Kajabi/pine/pull/917))
- **pds-tooltip:** keep an open tooltip in step with its slotted content ([#915](https://github.com/Kajabi/pine/pull/915))

### Documentation 📄

- **core:** name the icon-only buttons in input, select, textarea and table examples ([#918](https://github.com/Kajabi/pine/pull/918))
- **pds-icon:** describe the decorative default instead of the name-derived label ([#916](https://github.com/Kajabi/pine/pull/916))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 4.8.0 (2026-10-27)

### Features 🚀

- **pds-dropdown-menu:** add informational prop to dropdown menu items ([#907](https://github.com/Kajabi/pine/pull/907))
- **pds-popover:** add padding prop ([#909](https://github.com/Kajabi/pine/pull/909))
- **pds-popover:** add open-on hover option ([#910](https://github.com/Kajabi/pine/pull/910))

### Bug Fixes 🐛

- **core:** open the truncation tooltip on keyboard focus only ([#906](https://github.com/Kajabi/pine/pull/906))
- **core:** hide decorative icons inside components from assistive technology ([#908](https://github.com/Kajabi/pine/pull/908))
- **pds-button:** forward aria-label, aria-pressed and aria-current to the inner element ([#905](https://github.com/Kajabi/pine/pull/905))
- **pds-modal-content:** remove resize and scroll listeners on disconnect ([#914](https://github.com/Kajabi/pine/pull/914))

### Documentation 📄

- **pds-datepicker:** describe server parsing without Rails, fix the min/max example id ([#913](https://github.com/Kajabi/pine/pull/913))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 4.7.2 (2026-10-23)

### Bug Fixes 🐛

- **pds-drawer:** let overlays portaled into a non-modal drawer take clicks ([#903](https://github.com/Kajabi/pine/pull/903))

### ❤️ Thank You

- Quinton Jason

## 4.7.1 (2026-10-22)

### Bug Fixes 🐛

- **core:** keep truncation tooltips after a DOM move and skip a chip's nested tab stop ([#900](https://github.com/Kajabi/pine/pull/900))
- **pds-box:** treat a prop as unset when its attribute is removed ([8ed4239d](https://github.com/Kajabi/pine/commit/8ed4239d))
- **pds-combobox:** take the disabled state of a disabled fieldset ([#894](https://github.com/Kajabi/pine/pull/894))
- **pds-dropdown-menu-item:** render a button again when the href attribute is removed ([8122521c](https://github.com/Kajabi/pine/commit/8122521c))
- **pds-modal:** return focus to the top open modal when the trigger can't take it ([#893](https://github.com/Kajabi/pine/pull/893))
- **pds-multiselect:** truncate long option chips and keep the option action in view ([#902](https://github.com/Kajabi/pine/pull/902))
- **pds-radio:** keep the image card a row and its text beside the image ([#899](https://github.com/Kajabi/pine/pull/899))
- **pds-row:** treat a prop as unset when its attribute is removed ([4d32fdfc](https://github.com/Kajabi/pine/commit/4d32fdfc))
- **pds-table-cell:** restore the fixed column scroll shadow after the table sorts ([#901](https://github.com/Kajabi/pine/pull/901))
- **pds-text:** treat a prop as unset when its attribute is removed, without a size warning ([f66ce93f](https://github.com/Kajabi/pine/commit/f66ce93f))

### ❤️ Thank You

- Kelly Redding
- Phillip Lovelace
- Quinton Jason

## 4.7.0 (2026-10-21)

### Features 🚀

- **pds-drawer:** add a modal option that makes the page inert behind the drawer ([#892](https://github.com/Kajabi/pine/pull/892))

### Bug Fixes 🐛

- **pds-combobox:** keep a disabled button or chip trigger from opening ([#889](https://github.com/Kajabi/pine/pull/889))
- **pds-modal:** stay open when a control inside has already handled escape ([#888](https://github.com/Kajabi/pine/pull/888))
- **pds-modal:** close only the innermost modal on escape when modals are nested ([#890](https://github.com/Kajabi/pine/pull/890))
- **pds-popover:** open inside a modal and close before it on escape ([#891](https://github.com/Kajabi/pine/pull/891))
- **pds-popover:** carry the focus ring and dark border into a shadow-root dialog ([#896](https://github.com/Kajabi/pine/pull/896))

### ❤️ Thank You

- Quinton Jason

## 4.6.0 (2026-10-20)

### Features 🚀

- **pds-combobox:** show option icons and keep the data's order in grouped panels ([#869](https://github.com/Kajabi/pine/pull/869))
- **pds-dropdown-menu:** add a header slot for non-item content ([#886](https://github.com/Kajabi/pine/pull/886))

### Bug Fixes 🐛

- **core:** stop restoring after a few rounds when another script keeps undoing it ([#880](https://github.com/Kajabi/pine/pull/880))
- **pds-combobox:** shade drill-in group rows only for the keys ([#879](https://github.com/Kajabi/pine/pull/879))
- **pds-combobox:** slide into and out of a drill-in group the same way ([#881](https://github.com/Kajabi/pine/pull/881))
- **pds-popover:** escape componentId in the portal's focus stylesheet and selectors ([#884](https://github.com/Kajabi/pine/pull/884))
- **pds-tab:** keep their slot attribute and classes through a Turbo morph ([#885](https://github.com/Kajabi/pine/pull/885))
- **pds-tabs:** re-collect tabs and panels on slotchange ([#883](https://github.com/Kajabi/pine/pull/883))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 4.5.0 (2026-10-16)

### Features 🚀

- **core:** keep stencil's hydrated class on every pine component through a dom morph ([#877](https://github.com/Kajabi/pine/pull/877))

### Bug Fixes 🐛

- **pds-datepicker:** keep range ends and week edges in shape on hover ([#878](https://github.com/Kajabi/pine/pull/878))

### ❤️ Thank You

- Quinton Jason

## 4.4.4 (2026-10-16)

### Bug Fixes 🐛

- **core:** restore a prop's default when its reflected attribute is removed ([#868](https://github.com/Kajabi/pine/pull/868))
- **core:** put the dropdown-menu and popover trigger aria back when it's removed or changed ([#873](https://github.com/Kajabi/pine/pull/873))
- **core:** restore host-only components' classes and styles when something strips them ([#875](https://github.com/Kajabi/pine/pull/875))
- **core:** restore the host classes and attributes ten more components depend on ([#876](https://github.com/Kajabi/pine/pull/876))
- **pds-combobox:** align the input-shaped trigger and panel header with designs ([#871](https://github.com/Kajabi/pine/pull/871))
- **pds-modal:** trap focus across shadow roots and slots ([#856](https://github.com/Kajabi/pine/pull/856))
- **pds-popover:** keep working when the popover is moved or removed and put back ([#874](https://github.com/Kajabi/pine/pull/874))

### Documentation 📄

- **core:** publish which shadow:false/scoped components render their own light DOM ([#867](https://github.com/Kajabi/pine/pull/867))

### ❤️ Thank You

- Quinton Jason

## 4.4.3 (2026-10-15)

### Bug Fixes 🐛

- **pds-combobox:** keep the button and chip triggers inside their trigger-width ([#866](https://github.com/Kajabi/pine/pull/866))

### ❤️ Thank You

- Quinton Jason

## 4.4.2 (2026-10-15)

### Bug Fixes 🐛

- **pds-combobox:** carry the combobox's styles into its body portal's shadow root ([#865](https://github.com/Kajabi/pine/pull/865))

### ❤️ Thank You

- Quinton Jason

## 4.4.1 (2026-10-14)

### Bug Fixes 🐛

- **pds-checkbox:** render the label prop as text beside the label slot ([#864](https://github.com/Kajabi/pine/pull/864))

### ❤️ Thank You

- Phillip Lovelace

## 4.4.0 (2026-10-14)

### Features 🚀

- **pds-checkbox:** add a label slot to pds-checkbox and pds-switch ([#857](https://github.com/Kajabi/pine/pull/857))
- **pds-combobox:** add option groups with icons to the options prop ([#839](https://github.com/Kajabi/pine/pull/839))
- **pds-combobox:** add a flyout group display ([#840](https://github.com/Kajabi/pine/pull/840))
- **pds-combobox:** add a drill-in group display and in-panel search ([#842](https://github.com/Kajabi/pine/pull/842))
- **pds-combobox:** give grouped displays tree semantics and keyboard support ([#843](https://github.com/Kajabi/pine/pull/843))
- **pds-combobox:** support disabled options and disabled option groups ([#845](https://github.com/Kajabi/pine/pull/845))
- **pds-combobox:** slide drill-in groups in and out ([#850](https://github.com/Kajabi/pine/pull/850))
- **pds-combobox:** put the row back in place of the panel search inside a drilled-in group ([#861](https://github.com/Kajabi/pine/pull/861))
- **pds-datepicker:** add a datepicker for a single date or a date range ([#852](https://github.com/Kajabi/pine/pull/852))
- **pds-datepicker:** add auto-apply for ranges and a clear button in the field ([#854](https://github.com/Kajabi/pine/pull/854))
- **pds-multiselect:** add trigger and footer slots, option display and option actions ([#860](https://github.com/Kajabi/pine/pull/860))

### Bug Fixes 🐛

- drop pending debounced events when input, textarea or multiselect is removed ([#848](https://github.com/Kajabi/pine/pull/848))
- **pds-button:** work as a pds-popover and pds-dropdown-menu trigger ([#858](https://github.com/Kajabi/pine/pull/858))
- **pds-combobox:** name the button and chip triggers by their visible label ([#841](https://github.com/Kajabi/pine/pull/841))
- **pds-combobox:** readable spec failures and drop a pending search on removal ([#847](https://github.com/Kajabi/pine/pull/847))
- **pds-datepicker:** portal the calendar so modals, drawers and clipping ancestors don't trap it ([#853](https://github.com/Kajabi/pine/pull/853))
- **pds-modal:** trap focus against visible elements, re-read on each Tab ([#837](https://github.com/Kajabi/pine/pull/837))
- **pds-modal:** scroll a modal taller than the viewport when it opens outside the top layer ([#862](https://github.com/Kajabi/pine/pull/862))
- **pds-multiselect:** use fixed positioning so scroll containers do not clip the panel ([#838](https://github.com/Kajabi/pine/pull/838))

### Documentation 📄

- **pds-combobox:** add a group display guide, ERB usage and an action catalog story ([#844](https://github.com/Kajabi/pine/pull/844))
- **pds-combobox:** render the group display and keyboard tables with pds-table ([#851](https://github.com/Kajabi/pine/pull/851))
- **pds-combobox:** narrow the flyout story's trigger and dropdown width ([#855](https://github.com/Kajabi/pine/pull/855))
- **pds-combobox:** note Backspace steps back from a drilled-in group only with panel search ([#863](https://github.com/Kajabi/pine/pull/863))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 4.3.0 (2026-10-08)

### Features 🚀

- **pds-chip:** add dot-color and icon-color props with dot and icon parts ([#830](https://github.com/Kajabi/pine/pull/830))
- **pds-chip:** add subtle and solid sentiments ([#836](https://github.com/Kajabi/pine/pull/836))
- **pds-modal:** accept a custom CSS length as size ([#834](https://github.com/Kajabi/pine/pull/834))

### Bug Fixes 🐛

- keep accent fills readable in dark mode ([#835](https://github.com/Kajabi/pine/pull/835))
- **pds-progress:** normalize fillColor through normalizeColorValue ([#831](https://github.com/Kajabi/pine/pull/831))

### Documentation 📄

- **utils:** clarify normalizeColorValue vs setColor relationship ([#832](https://github.com/Kajabi/pine/pull/832))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 4.2.0 (2026-10-06)

### Features 🚀

- **pds-drawer:** resizable, non-modal side panel composed from pds-modal (Slice 1) ([#827](https://github.com/Kajabi/pine/pull/827))

### Bug Fixes 🐛

- preserve createComponent.tsx registration guard across builds ([#823](https://github.com/Kajabi/pine/pull/823))
- **createComponent:** remove redundant double-registration guard ([#824](https://github.com/Kajabi/pine/pull/824))
- **pds-chip:** give the truncated label a tab stop only while it is clipped ([#816](https://github.com/Kajabi/pine/pull/816))
- **pds-switch:** route toggle transition through the motion token ([#825](https://github.com/Kajabi/pine/pull/825))
- **pds-table-cell:** give the truncation e2e a width the table honours ([#826](https://github.com/Kajabi/pine/pull/826))

### Documentation 📄

- **layout:** size the guide's examples from a responsive breakpoint ([#817](https://github.com/Kajabi/pine/pull/817))
- **pds-box:** say what the base size prop costs on a phone ([#818](https://github.com/Kajabi/pine/pull/818))

### ❤️ Thank You

- Quinton Jason

## 4.1.0 (2026-09-24)

### Features 🚀

- **pds-divider:** add label prop ([#814](https://github.com/Kajabi/pine/pull/814))

### ❤️ Thank You

- Phillip Lovelace

# 4.0.0 (2026-09-23)

### Features 🚀

- **pds-box:** support per-side border control ([#811](https://github.com/Kajabi/pine/pull/811))
- **pds-chip:** add maxWidth prop to auto-truncate the slotted label ([#808](https://github.com/Kajabi/pine/pull/808))

### Bug Fixes 🐛

- **pds-text:** make truncate actually shrink the host, not just style its inner tag ([#809](https://github.com/Kajabi/pine/pull/809))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.31.1 (2026-09-21)

### Bug Fixes 🐛

- **pds-modal:** fix page-cache reconnect bug across modal, tabpanel, tooltip, radio and sortable ([#806](https://github.com/Kajabi/pine/pull/806))

### ❤️ Thank You

- Quinton Jason

## 3.31.0 (2026-09-21)

### Features 🚀

- **pds-combobox:** add clear method to reset the selected value ([#804](https://github.com/Kajabi/pine/pull/804))

### Bug Fixes 🐛

- **pds-tab:** flatten a nested control left by a page-cache restore ([#805](https://github.com/Kajabi/pine/pull/805))

### Styles 🎨

- **form:** move form control icons below the raised z-index step ([#803](https://github.com/Kajabi/pine/pull/803))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.30.0 (2026-08-27)

### Features 🚀

- **pds-avatar:** expose an initials shadow part ([#795](https://github.com/Kajabi/pine/pull/795))
- **pds-combobox:** add invalid, error-message and helper-message props ([#801](https://github.com/Kajabi/pine/pull/801))
- **pds-modal:** add disableTopLayer to opt out of the browser top layer ([#802](https://github.com/Kajabi/pine/pull/802))

### Bug Fixes 🐛

- **form:** describe the error message when a field is invalid without a helper message ([#799](https://github.com/Kajabi/pine/pull/799))
- **pds-radio:** show a not-allowed cursor on disabled card overlays ([#798](https://github.com/Kajabi/pine/pull/798))
- **pds-select:** announce the error message to assistive technology ([#800](https://github.com/Kajabi/pine/pull/800))

### Documentation 📄

- **skills:** add pine-visual-test-pr visual regression skill ([#788](https://github.com/Kajabi/pine/pull/788))
- **skills:** add pine-figma authoring skill (design-side companion to pine) ([#793](https://github.com/Kajabi/pine/pull/793))
- **skills:** canonical 'pine' consumer agent skill ([#789](https://github.com/Kajabi/pine/pull/789))

### Styles 🎨

- **pds-multiselect:** match error and helper message weight to sibling form fields ([#797](https://github.com/Kajabi/pine/pull/797))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.29.0 (2026-08-13)

### Features 🚀

- **pds-avatar:** add status presence indicator with optional ring ([#784](https://github.com/Kajabi/pine/pull/784))
- **pds-link:** add active prop for nav-tab styling ([#791](https://github.com/Kajabi/pine/pull/791))
- **pds-tabs:** add divider and stretch (fill-height) props ([#785](https://github.com/Kajabi/pine/pull/785))
- **pds-tabs:** navigation mode — pds-tab as a link (href + Turbo) ([#792](https://github.com/Kajabi/pine/pull/792))

### Documentation 📄

- **mcp-patterns:** update empty-state-pine to bordered icon square with stacked actions ([#781](https://github.com/Kajabi/pine/pull/781))
- **pds-button:** document ::part(button) for compact/inverse icon buttons ([#790](https://github.com/Kajabi/pine/pull/790))

### ❤️ Thank You

- Quinton Jason
- Sam Croswell

## 3.28.0 (2026-08-07)

### Features 🚀

- **i18n:** prop-based localization pass-through (pilot) ([#786](https://github.com/Kajabi/pine/pull/786))

### ❤️ Thank You

- Quinton Jason

## 3.27.0 (2026-07-20)

### Features 🚀

- **pds-link:** add turbo data attribute props for Shadow DOM compatibility ([78600e06](https://github.com/Kajabi/pine/commit/78600e06))

### Bug Fixes 🐛

- hide decorative pds-icon from assistive tech + stop suppressing harness color-contrast ([#757](https://github.com/Kajabi/pine/pull/757))
- **pds-button:** namespace internal color custom properties to prevent ancestor leakage ([7e433734](https://github.com/Kajabi/pine/commit/7e433734))
- **pds-text:** warn on invalid size prop values ([#774](https://github.com/Kajabi/pine/pull/774))

### Documentation 📄

- add versioning and deprecation policy ([#772](https://github.com/Kajabi/pine/pull/772))
- add ADRs for React wrappers, slots-vs-props, distribution, and runtime deps ([#775](https://github.com/Kajabi/pine/pull/775))
- **resources:** add MCP patterns and Sage-to-Pine guide for pine-mcp ([#761](https://github.com/Kajabi/pine/pull/761))

### Styles 🎨

- **doc-components:** scope args-table section background to .args-section ([#763](https://github.com/Kajabi/pine/pull/763))
- **status-badge:** add dark mode contrast overrides for status badge ([#762](https://github.com/Kajabi/pine/pull/762))

### ❤️ Thank You

- Andrew Dally
- Joe Pickert
- Phillip Lovelace
- Quinton Jason

## 3.26.4 (2026-06-03)

### Styles 🎨

- adopt pine motion duration tokens for component transitions ([#755](https://github.com/Kajabi/pine/pull/755))
- adopt background-overlay token for overlay panel surfaces ([#760](https://github.com/Kajabi/pine/pull/760))

### ❤️ Thank You

- Quinton Jason

## 3.26.3 (2026-06-02)

### Documentation 📄

- **foundations:** add motion, RTL, status, and Code Connect coverage docs ([#736](https://github.com/Kajabi/pine/pull/736))

### ❤️ Thank You

- Quinton Jason

## 3.26.2 (2026-06-02)

### Bug Fixes 🐛

- **pds-button:** block clicks when disabled attribute is reflected ([#747](https://github.com/Kajabi/pine/pull/747))
- **pds-input:** remove label wrapper margin when label is hidden ([#749](https://github.com/Kajabi/pine/pull/749))

### Documentation 📄

- add ADR log with 5 backfilled records ([#733](https://github.com/Kajabi/pine/pull/733))
- add per-component lifecycle status badges ([#738](https://github.com/Kajabi/pine/pull/738))
- **storybook:** add StatusBadge to all component docs pages ([#748](https://github.com/Kajabi/pine/pull/748))
- **storybook:** add accessibility, getting started, and migration guide docs ([#696](https://github.com/Kajabi/pine/pull/696))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.26.1 (2026-05-18)

### Bug Fixes 🐛

- **pds-alert:** center-align icon and content in small variant ([#743](https://github.com/Kajabi/pine/pull/743))

### ❤️ Thank You

- Quinton Jason

## 3.26.0 (2026-05-18)

### Features 🚀

- **pds-combobox:** portal dropdown to body for scrollable modals ([#741](https://github.com/Kajabi/pine/pull/741))

### ❤️ Thank You

- Quinton Jason

## 3.25.1 (2026-05-15)

### Bug Fixes 🐛

- **pds-combobox:** show full list on reopen until query changes ([#730](https://github.com/Kajabi/pine/pull/730))

### ❤️ Thank You

- Quinton Jason

## 3.25.0 (2026-05-14)

### Features 🚀

- **pds-alert:** add hide-icon prop to suppress leading icon ([#729](https://github.com/Kajabi/pine/pull/729))

### Bug Fixes 🐛

- regenerate lockfile to resolve peer dep sync after styles bump ([#728](https://github.com/Kajabi/pine/pull/728))

### ❤️ Thank You

- Quinton Jason

## 3.24.4 (2026-05-14)

### Bug Fixes 🐛

- **release:** pin origin remote to PAT to bypass branch protection ([#727](https://github.com/Kajabi/pine/pull/727))

### Styles 🎨

- **pds-chip:** adopt chip-namespaced dark-mode-aware text tokens ([#725](https://github.com/Kajabi/pine/pull/725))

### ❤️ Thank You

- Quinton Jason

## 3.24.3 (2026-04-29)

### Bug Fixes 🐛

- sync package-lock.json with package.json ([#720](https://github.com/Kajabi/pine/pull/720))

### ❤️ Thank You

- Quinton Jason

## 3.24.2 (2026-04-29)

### Bug Fixes 🐛

- sync package-lock.json with package.json ([#719](https://github.com/Kajabi/pine/pull/719))

### ❤️ Thank You

- Quinton Jason

## 3.24.1 (2026-04-28)

### Bug Fixes 🐛

- **pds-button:** honor event.defaultPrevented in implicit-submit listener ([a205ef48](https://github.com/Kajabi/pine/commit/a205ef48))

### Styles 🎨

- **fonts:** remove Greet @font-face declarations ([#715](https://github.com/Kajabi/pine/pull/715))

### ❤️ Thank You

- Alex Peterson
- Quinton Jason

## 3.24.0 (2026-04-21)

### Features 🚀

- **pds-container:** add container component ([#713](https://github.com/Kajabi/pine/pull/713))

### Documentation 📄

- tighten component description first paragraphs ([#712](https://github.com/Kajabi/pine/pull/712))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.23.0 (2026-04-17)

### Features 🚀

- **pds-combobox:** input trigger shape and hide-label spacing ([#710](https://github.com/Kajabi/pine/pull/710))
- **pds-multiselect:** add grouped options support ([#705](https://github.com/Kajabi/pine/pull/705))
- **pds-multiselect:** support disabled individual options ([#708](https://github.com/Kajabi/pine/pull/708))
- **pds-multiselect:** add pills variant ([#707](https://github.com/Kajabi/pine/pull/707))
- **pds-sortable:** add disabled prop to prevent sorting ([#703](https://github.com/Kajabi/pine/pull/703))

### Bug Fixes 🐛

- suppress mock ElementInternals console errors in spec tests ([#704](https://github.com/Kajabi/pine/pull/704))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.22.1 (2026-04-09)

### Bug Fixes 🐛

- update @swc/core to resolve peer dependency conflict ([#700](https://github.com/Kajabi/pine/pull/700))

### Styles 🎨

- **pds-input:** add text-overflow ellipsis to pds-input placeholder text ([#699](https://github.com/Kajabi/pine/pull/699))

### ❤️ Thank You

- keaton-adams
- Phillip Lovelace

## 3.22.0 (2026-04-02)

### Features 🚀

- **css-parts:** expose inner button elements as CSS shadow parts ([#695](https://github.com/Kajabi/pine/pull/695))

### Bug Fixes 🐛

- **pds-input:** prevent prefix padding shift on focus ([#694](https://github.com/Kajabi/pine/pull/694))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.21.1 (2026-03-18)

### Bug Fixes 🐛

- **pds-combobox:** preselect matching option when async options load … ([#693](https://github.com/Kajabi/pine/pull/693))

### ❤️ Thank You

- Quinton Jason

## 3.21.0 (2026-03-18)

### Features 🚀

- **pds-accordion:** emit pdsAccordionToggle event on open state change ([#692](https://github.com/Kajabi/pine/pull/692))

### ❤️ Thank You

- Quinton Jason

## 3.20.0 (2026-03-05)

### Features 🚀

- **pds-modal:** expose modal CSS part for custom sizing ([#691](https://github.com/Kajabi/pine/pull/691))

### ❤️ Thank You

- Quinton Jason

## 3.19.0 (2026-02-25)

### Features 🚀

- add download attribute support to link, button, & dropdown-menu-item ([#681](https://github.com/Kajabi/pine/pull/681))
- **pds-chip:** add size prop with sm, md, and lg options ([#684](https://github.com/Kajabi/pine/pull/684))

### Bug Fixes 🐛

- **pds-button:** add reflect to disabled prop and guard slotted disabled selector ([#685](https://github.com/Kajabi/pine/pull/685))
- **pds-combobox:** add part=combobox to wrapper for external styling ([#682](https://github.com/Kajabi/pine/pull/682))

### Styles 🎨

- **pds-multiselect:** align trigger height to 36px and font-weight … ([#683](https://github.com/Kajabi/pine/pull/683))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.18.0 (2026-02-18)

### Features 🚀

- **pds-multiselect:** add searchPlaceholder, closePanelOnSelect, dis… ([#674](https://github.com/Kajabi/pine/pull/674))
- **pds-table:** add disableSelectAll prop to hide header checkbox ([#673](https://github.com/Kajabi/pine/pull/673))
- **truncation:** add automatic tooltip on truncated text ([#672](https://github.com/Kajabi/pine/pull/672))

### Bug Fixes 🐛

- **pds-button:** fix empty icon slot wrapper spacing ([#678](https://github.com/Kajabi/pine/pull/678))
- **pds-table:** remove unused pdsTableSelect event declaration ([#675](https://github.com/Kajabi/pine/pull/675))
- **pds-table-row:** fix checkbox double-fire and z-index bleed-through ([#679](https://github.com/Kajabi/pine/pull/679))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.17.0 (2026-02-12)

### Features 🚀

- **pds-multiselect:** add hideSelectedItems prop ([#671](https://github.com/Kajabi/pine/pull/671))

### ❤️ Thank You

- Phillip Lovelace

## 3.16.3 (2026-02-10)

### Bug Fixes 🐛

- **pds-button:** always render start/end slots for reliable content projection ([#668](https://github.com/Kajabi/pine/pull/668))

### Styles 🎨

- **pds-dropdown-menu:** add important to slotted element base styles ([#669](https://github.com/Kajabi/pine/pull/669))

### ❤️ Thank You

- Quinton Jason

## 3.16.2 (2026-02-09)

### Bug Fixes 🐛

- **pds-dropdown-menu-item:** add reflect prop ([#666](https://github.com/Kajabi/pine/pull/666))

### ❤️ Thank You

- Quinton Jason

## 3.16.1 (2026-02-06)

### Bug Fixes 🐛

- **pds-dropdown-menu-item:** update destructive color for pds link shadow ([#664](https://github.com/Kajabi/pine/pull/664))
- **pds-input:** style native search clear button with custom icon ([#665](https://github.com/Kajabi/pine/pull/665))
- **pds-multiselect:** resolve async with preselected values not showing selection count on initial render ([#663](https://github.com/Kajabi/pine/pull/663))

### Styles 🎨

- **pds-dropdown-menu-item:** add flex alignment and spacing ([#662](https://github.com/Kajabi/pine/pull/662))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.16.0 (2026-02-05)

### Features 🚀

- **pds-dropdown-menu:** allow raw anchor and button elements ([#661](https://github.com/Kajabi/pine/pull/661))

### ❤️ Thank You

- Phillip Lovelace

## 3.15.3 (2026-02-03)

### Styles 🎨

- **pds-tab:** display not-allowed cursor for disabled tabs ([#658](https://github.com/Kajabi/pine/pull/658))

### ❤️ Thank You

- Phillip Lovelace

## 3.15.2 (2026-02-02)

### Bug Fixes 🐛

- **pds-dropdown-menu-item:** add reflect option to target and external props ([#656](https://github.com/Kajabi/pine/pull/656))

### ❤️ Thank You

- Quinton Jason

## 3.15.1 (2026-01-30)

### Bug Fixes 🐛

- **pds-multiselect:** add csrf token support and fix selected items d… ([#654](https://github.com/Kajabi/pine/pull/654))

### Styles 🎨

- **pds-table-row:** update interactive token color ([#655](https://github.com/Kajabi/pine/pull/655))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.15.0 (2026-01-29)

### Features 🚀

- add external prop to dropdown menu ([#648](https://github.com/Kajabi/pine/pull/648))
- **pds-chip:** add remove url support ([#653](https://github.com/Kajabi/pine/pull/653))
- **pds-combobox:** add async to pds-combobox ([#651](https://github.com/Kajabi/pine/pull/651))
- **pds-multiselect:** add create tag functionality to pds-multiselect ([#652](https://github.com/Kajabi/pine/pull/652))

### Styles 🎨

- **pds-chip:** adjust padding values ([#645](https://github.com/Kajabi/pine/pull/645))
- **pds-table-cell:** update vertical align styles ([#650](https://github.com/Kajabi/pine/pull/650))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.14.2 (2026-01-27)

### Bug Fixes 🐛

- prevent crashes when components are double-initialized via CDN and React ([#647](https://github.com/Kajabi/pine/pull/647))

### ❤️ Thank You

- Phillip Lovelace

## 3.14.1 (2026-01-23)

### Bug Fixes 🐛

- rollback typescript-eslint to v6 with proper version compatibility ([#641](https://github.com/Kajabi/pine/pull/641))
- **pds-dropdown-menu:** prevent clipping in overflow containers ([#643](https://github.com/Kajabi/pine/pull/643))
- **pds-table:** improve sort indicator clarity ([#640](https://github.com/Kajabi/pine/pull/640))

### ❤️ Thank You

- Phillip Lovelace

## 3.14.0 (2026-01-15)

### Features 🚀

- **core:** Add keyboard and focus events to form components ([#636](https://github.com/Kajabi/pine/pull/636))
- **pds-avatar:** add initials props ([#635](https://github.com/Kajabi/pine/pull/635))

### Bug Fixes 🐛

- add ds token mapping ([#624](https://github.com/Kajabi/pine/pull/624))
- update release-info.json to remove template typo for version ([#631](https://github.com/Kajabi/pine/pull/631))
- upgrade typescript-eslint to v8 and stencil eslint plugin to v0.10 ([bdbde453](https://github.com/Kajabi/pine/commit/bdbde453))
- regenerate package-lock.json with --legacy-peer-deps to match CI ([ea4e0d91](https://github.com/Kajabi/pine/commit/ea4e0d91))
- update package-lock.json preserving v3.13.0 resolutions ([9df9d5f0](https://github.com/Kajabi/pine/commit/9df9d5f0))
- add --legacy-peer-deps to release job for consistency with build jobs ([c22a078b](https://github.com/Kajabi/pine/commit/c22a078b))
- **pds-table:** add default sorting props ([#633](https://github.com/Kajabi/pine/pull/633))

### Styles 🎨

- **pds-dropdown-menu-item:** adjust link styles for improved clickable area ([#630](https://github.com/Kajabi/pine/pull/630))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.13.0 (2026-01-12)

### Features 🚀

- **pds-table:** add head border, background, and row divider props ([#629](https://github.com/Kajabi/pine/pull/629))

### Bug Fixes 🐛

- **pds-tab:** add add disabled prop ([#626](https://github.com/Kajabi/pine/pull/626))

### Styles 🎨

- update alert dark mode link hover style ([#620](https://github.com/Kajabi/pine/pull/620))
- **form-inputs:** align error icon with top of multi-line messages ([#627](https://github.com/Kajabi/pine/pull/627))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.12.1 (2026-01-06)

### Bug Fixes 🐛

- bump token version and component adjustment to align with brand updates ([#622](https://github.com/Kajabi/pine/pull/622))
- **pds-modal:** make border prop mutable and remove debug logging ([#616](https://github.com/Kajabi/pine/pull/616))

### Styles 🎨

- **pds-copytext:** move background color to span element ([#623](https://github.com/Kajabi/pine/pull/623))
- **pds-input, pds-checkbox:** standardize helper and error message typography ([#617](https://github.com/Kajabi/pine/pull/617))

### ❤️ Thank You

- Phillip Lovelace

## 3.12.0 (2025-12-16)

### Features 🚀

- add custom data generator for autocomplete in vscode-html-language-server ([8140dfe8](https://github.com/Kajabi/pine/commit/8140dfe8))
- clean up code ([2fee3f3c](https://github.com/Kajabi/pine/commit/2fee3f3c))
- added vscode settings patcher as an install script ([c1b6386c](https://github.com/Kajabi/pine/commit/c1b6386c))

### Bug Fixes 🐛

- update semantic and core tokens in SCSS files ([#597](https://github.com/Kajabi/pine/pull/597))
- add semantic tokens ([#606](https://github.com/Kajabi/pine/pull/606))
- update to kajabi-ui styles to 1.0.3 ([#610](https://github.com/Kajabi/pine/pull/610))
- update box spacing values ([#611](https://github.com/Kajabi/pine/pull/611))
- **core:** export component types for TypeScript resolution ([#592](https://github.com/Kajabi/pine/pull/592))
- **pds-alert:** update padding of alert to 20px ([#602](https://github.com/Kajabi/pine/pull/602))
- **pds-divider, pds-link, pds-progress:** update code connect properties and examples ([#595](https://github.com/Kajabi/pine/pull/595))
- **release:** update Slack notification workflow to use environment var ([#593](https://github.com/Kajabi/pine/pull/593))
- **storybook:** update Vite watch config for HMR live reload ([#603](https://github.com/Kajabi/pine/pull/603))
- **storybook:** use pine-core ESM bundle to fix HMR reload errors ([#605](https://github.com/Kajabi/pine/pull/605))

### Documentation 📄

- standardize docs sections and add form integration section to form components ([#594](https://github.com/Kajabi/pine/pull/594))
- **pds-icon:** add technical notes on icon usage differences between React and web components ([#596](https://github.com/Kajabi/pine/pull/596))
- **storybook:** update changelog page with actual list from changelog.md ([#604](https://github.com/Kajabi/pine/pull/604))

### Styles 🎨

- address transform minification warnings ([#612](https://github.com/Kajabi/pine/pull/612))
- **pds-button:** adjust tertiary hover styles ([#613](https://github.com/Kajabi/pine/pull/613))

### ❤️ Thank You

- Jeremy Saenz @codegangsta
- Phillip Lovelace
- Quinton Jason

## 3.11.1 (2025-11-19)

### Bug Fixes 🐛

- update code connect mappings to match latest component updates ([#581](https://github.com/Kajabi/pine/pull/581))
- **deps:** update glob from 10.3.10 to 11.1.0 to resolve security vulnerability ([#590](https://github.com/Kajabi/pine/pull/590))
- **input-interface:** correct typo in event detail property name ([#587](https://github.com/Kajabi/pine/pull/587))

### Documentation 📄

- Improve docs navigation & support resources ([#585](https://github.com/Kajabi/pine/pull/585))
- add intro image to welcome page ([#586](https://github.com/Kajabi/pine/pull/586))
- **pds-alert, pds-toast:** improve DocCanvas formatting for readability ([#591](https://github.com/Kajabi/pine/pull/591))

### ❤️ Thank You

- Phillip Lovelace

## 3.11.0 (2025-11-12)

### Bug Fixes 🐛

- **deps:** update @pine-ds/icons to 9.12.0 with Stencil 4.38.3 ([#580](https://github.com/Kajabi/pine/pull/580))

### ❤️ Thank You

- Phillip Lovelace

## 3.10.0 (2025-11-12)

### Features 🚀

- **pds-button:** add tertiary variant and sizing prop ([#575](https://github.com/Kajabi/pine/pull/575))

### Bug Fixes 🐛

- **pds-popover:** convert to slot for trigger and portal rendering ([#574](https://github.com/Kajabi/pine/pull/574))

### ❤️ Thank You

- Phillip Lovelace

## 3.9.0 (2025-10-30)

### Features 🚀

- **pds-input:** add highlight prop and styling ([#567](https://github.com/Kajabi/pine/pull/567))
- **pds-select:** add highlight prop and styling ([#568](https://github.com/Kajabi/pine/pull/568))
- **pds-textarea:** add highlight prop and styling ([#569](https://github.com/Kajabi/pine/pull/569))

### Bug Fixes 🐛

- **pds-accordion:** add accordion-icon part for styling ([#572](https://github.com/Kajabi/pine/pull/572))

### Documentation 📄

- add changelogs to storybook documentation ([#571](https://github.com/Kajabi/pine/pull/571))
- add highlight prop to figma code connect files ([#573](https://github.com/Kajabi/pine/pull/573))

### ❤️ Thank You

- Phillip Lovelace

## 3.8.2 (2025-10-24)

### Bug Fixes 🐛

- **pds-box:** add core tokens to spacing set ([#565](https://github.com/Kajabi/pine/pull/565))
- **pds-radio:** add contained variant and image slot ([#562](https://github.com/Kajabi/pine/pull/562))

### Documentation 📄

- **pds-row:** add modifiers to size prop in examples ([#566](https://github.com/Kajabi/pine/pull/566))

### Styles 🎨

- **pds-progress:** update progress bar styles and add gradient fill color documentation ([#564](https://github.com/Kajabi/pine/pull/564))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.8.1 (2025-10-21)

### Documentation 📄

- display pine version in storybook ([#561](https://github.com/Kajabi/pine/pull/561))

### Styles 🎨

- **pds-tab:** remove z-index from pill variant ([#563](https://github.com/Kajabi/pine/pull/563))

### ❤️ Thank You

- Phillip Lovelace

## 3.8.0 (2025-10-15)

### Features 🚀

- implements z-index values across components using new tokens ([#549](https://github.com/Kajabi/pine/pull/549))
- add readonly type property to form components ([#559](https://github.com/Kajabi/pine/pull/559))
- **pds-popover:** implement methods control and events ([#548](https://github.com/Kajabi/pine/pull/548))

### Bug Fixes 🐛

- **pds-combobox:** add chip trigger variant ([#550](https://github.com/Kajabi/pine/pull/550))
- **pds-combobox:** update highlighted option logic when selected ([#554](https://github.com/Kajabi/pine/pull/554))
- **pds-combobox:** add attachInternals and add to form docs ([#556](https://github.com/Kajabi/pine/pull/556))
- **pds-combobox:** update docs and space key functionality ([#560](https://github.com/Kajabi/pine/pull/560))
- **pds-copytext:** update button padding and class name syntax in stories ([#546](https://github.com/Kajabi/pine/pull/546))
- **pds-tabs:** correct keyboard navigation for tabs when panels have focusable elements ([#555](https://github.com/Kajabi/pine/pull/555))

### Styles 🎨

- **pds-input:** correct styles for append/prepend button height ([#551](https://github.com/Kajabi/pine/pull/551))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.7.0 (2025-10-02)

### Features 🚀

- **pds-filters:** adds pds-filter and pds-filters to system ([#536](https://github.com/Kajabi/pine/pull/536))

### Bug Fixes 🐛

- add combobox option group labels ([#535](https://github.com/Kajabi/pine/pull/535))
- **docs:** correct typos and improve consistency in docs across multiple components ([#544](https://github.com/Kajabi/pine/pull/544))
- **pds-button:** add 'filter' variant with specific styles and icon ([#538](https://github.com/Kajabi/pine/pull/538))
- **pds-combobox:** add enlarge icon to input trigger ([#540](https://github.com/Kajabi/pine/pull/540))
- **pds-combobox:** update keyboard button trigger open close functionality ([#541](https://github.com/Kajabi/pine/pull/541))
- **pds-tab:** remove browser default focus ring ([#537](https://github.com/Kajabi/pine/pull/537))
- **pds-tabs:** add shadow parts for tab components ([#534](https://github.com/Kajabi/pine/pull/534))

### Styles 🎨

- **pds-dropdown-menu-separator:** update separator styles for improved appearance ([#543](https://github.com/Kajabi/pine/pull/543))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.6.0 (2025-09-19)

### Features 🚀

- **pds-textarea:** add max-length character counter ([#529](https://github.com/Kajabi/pine/pull/529))

### Bug Fixes 🐛

- **pds-box:** add responsive modifiers to box model and layout props ([#531](https://github.com/Kajabi/pine/pull/531))
- **pds-button:** add enter key handling for form submissions ([#532](https://github.com/Kajabi/pine/pull/532))
- **pds-modal:** add scrollable boolean and resolve dynamic border positioning ([#528](https://github.com/Kajabi/pine/pull/528))
- **pds-modal:** add dvh unit to heights ([#533](https://github.com/Kajabi/pine/pull/533))

### Styles 🎨

- **pds-modal:** fix max height for fullscreen modals ([#530](https://github.com/Kajabi/pine/pull/530))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.5.2 (2025-09-12)

### Bug Fixes 🐛

- **pds-box:** add responsive modifier to flex properties ([#527](https://github.com/Kajabi/pine/pull/527))

### ❤️ Thank You

- Quinton Jason

## 3.5.1 (2025-09-09)

### Bug Fixes 🐛

- **pds-table:** add shadow parts for improved styling ([#525](https://github.com/Kajabi/pine/pull/525))

### ❤️ Thank You

- Phillip Lovelace

## 3.5.0 (2025-09-05)

### Features 🚀

- add code connect ([#468](https://github.com/Kajabi/pine/pull/468))
- **pds-table:** add alignment for cell and head cells in component ([#517](https://github.com/Kajabi/pine/pull/517))

### Bug Fixes 🐛

- **pds-box:** add wrap prop and tests ([#521](https://github.com/Kajabi/pine/pull/521))
- **pds-input, pds-textarea:** adds hide-label prop to visually hide label text ([#519](https://github.com/Kajabi/pine/pull/519))
- **pds-table:** case-insensitive sorting for the table component ([#516](https://github.com/Kajabi/pine/pull/516))
- **pds-table:** refactor expanding width and scrolling for responsive table ([#523](https://github.com/Kajabi/pine/pull/523))
- **pds-tooltip:** add floating UI for placement and smart positioning ([#520](https://github.com/Kajabi/pine/pull/520))

### Styles 🎨

- **pds-tab:** update background colors and hover states for filter tabs ([#518](https://github.com/Kajabi/pine/pull/518))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.4.3 (2025-08-19)

### Bug Fixes 🐛

- **pds-button:** add button link to full width rule ([#513](https://github.com/Kajabi/pine/pull/513))

### Documentation 📄

- update row examples and box docs ([#510](https://github.com/Kajabi/pine/pull/510))
- update story boolean attribute handling across components ([#514](https://github.com/Kajabi/pine/pull/514))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.4.2 (2025-08-12)

### Bug Fixes 🐛

- Unify color token handling across components (backward compatible) ([#506](https://github.com/Kajabi/pine/pull/506))
- add form association and element internals to checkbox and switch ([#508](https://github.com/Kajabi/pine/pull/508))
- **pds-box:** add custom flex values to flex prop ([#509](https://github.com/Kajabi/pine/pull/509))

### ❤️ Thank You

- Quinton Jason

## 3.4.1 (2025-08-07)

### Bug Fixes 🐛

- **form elements:** add form association and element internals ([#500](https://github.com/Kajabi/pine/pull/500))
- **form-elements:** align height spacing and message color ([#488](https://github.com/Kajabi/pine/pull/488))
- **pds-button:** add white space nowrap to button text ([#490](https://github.com/Kajabi/pine/pull/490))
- **pds-input:** add full width variant  tests and docs ([#489](https://github.com/Kajabi/pine/pull/489))
- **pds-input:** update select prepend and append height ([#496](https://github.com/Kajabi/pine/pull/496))
- **pds-modal:** adjust max height ot remove double scrollbars ([#503](https://github.com/Kajabi/pine/pull/503))

### Documentation 📄

- remove camel case from documentation ([#504](https://github.com/Kajabi/pine/pull/504))
- **icon:** Update for more detailed usage and troubleshooting guidelines ([#495](https://github.com/Kajabi/pine/pull/495))

### Styles 🎨

- **pds-box:** update md border radius ([#502](https://github.com/Kajabi/pine/pull/502))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.4.0 (2025-07-17)

### Features 🚀

- action slot for pds-input, pds-select, & pds-textarea ([#485](https://github.com/Kajabi/pine/pull/485))
- **combobox:** add combobox ([#476](https://github.com/Kajabi/pine/pull/476))
- **pds-property:** add property component to system ([#479](https://github.com/Kajabi/pine/pull/479))
- **pds-text:** add CSS part support to component ([#481](https://github.com/Kajabi/pine/pull/481))
- **typography:** standardize form label typography ([#480](https://github.com/Kajabi/pine/pull/480))

### Bug Fixes 🐛

- resolve Sass deprecation warnings ([#482](https://github.com/Kajabi/pine/pull/482))

### Documentation 📄

- **pds-input:** update story implementations to use args for dynamic properties ([#487](https://github.com/Kajabi/pine/pull/487))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.3.0 (2025-06-27)

### Features 🚀

- **pds-chip:** adds brand sentiment and icon prop ([#467](https://github.com/Kajabi/pine/pull/467))
- **pds-tooltip:** implement pathname change detection for SPA navigation ([#473](https://github.com/Kajabi/pine/pull/473))

### Bug Fixes 🐛

- add input props ([#472](https://github.com/Kajabi/pine/pull/472))
- **input:** add prefix, suffix, prepend, and append ([#428](https://github.com/Kajabi/pine/pull/428))

### Documentation 📄

- add hide label to select slotted elements ([#470](https://github.com/Kajabi/pine/pull/470))

### ❤️ Thank You

- Phillip Lovelace
- Quinton Jason

## 3.2.0 (2025-06-06)

### Features 🚀

- **link:** adds color prop ([#458](https://github.com/Kajabi/pine/pull/458))
- **pds-alert:** new alert component ([#452](https://github.com/Kajabi/pine/pull/452))
- **pds-dropdown:** implementation ([#455](https://github.com/Kajabi/pine/pull/455))
- **pds-toast:** add pds-toast component ([#462](https://github.com/Kajabi/pine/pull/462))

### Bug Fixes 🐛

- correct CSS variable naming in pds-box minWidth property ([#466](https://github.com/Kajabi/pine/pull/466))
- **chip:** updates a11y docs ([#449](https://github.com/Kajabi/pine/pull/449))
- **pds-alert:** remove description prop and use slot ([#463](https://github.com/Kajabi/pine/pull/463))
- **pds-chip:** correct React syntax in documentation examples ([#465](https://github.com/Kajabi/pine/pull/465))
- **pds-modal:** update closeonbackdropclick prop and auto generated file ([#461](https://github.com/Kajabi/pine/pull/461))
- **pds-popover:** adds missing -start and -end positioning ([#454](https://github.com/Kajabi/pine/pull/454))

### Documentation 📄

- **pds-box:** improve responsive size prop documentation [DSS-1405] ([#459](https://github.com/Kajabi/pine/pull/459))
- **pds-text:** fix invalid color token in example ([#464](https://github.com/Kajabi/pine/pull/464))

### ❤️ Thank You

- Ashley E
- Julian Skinner @ju-Skinner
- Phillip Lovelace
- Quinton Jason

## 3.1.0 (2025-05-09)

### Features 🚀

- **pds-icon:** add additional props for react pds icon ([#443](https://github.com/Kajabi/pine/pull/443))

### Bug Fixes 🐛

- **checkbox:** fixes checkbox not using error message for aria-describedby attribute ([#439](https://github.com/Kajabi/pine/pull/439))
- **switch:** fixes component not using error message for aria-describedby attribute ([#441](https://github.com/Kajabi/pine/pull/441))

### Documentation 📄

- **accordion:** adds description for accessibility ([#446](https://github.com/Kajabi/pine/pull/446))
- **button:** rewrites some accessibility info ([#447](https://github.com/Kajabi/pine/pull/447))
- **popover:** using template literals needed to include unsafeHTML from lit ([#438](https://github.com/Kajabi/pine/pull/438))

### Styles 🎨

- update text alignment styles to logical ([#448](https://github.com/Kajabi/pine/pull/448))
- **pds-link:** add hover style to remove text decoration ([#444](https://github.com/Kajabi/pine/pull/444))

### ❤️ Thank You

- Ashley E
- Julian Skinner @ju-Skinner
- Phillip Lovelace

## 3.0.3 (2025-04-29)

This was a version bump only, there were no code changes.

## 3.0.2 (2025-04-29)

This was a version bump only, there were no code changes.

## 3.0.1 (2025-04-25)

### Bug Fixes 🐛

- add logical properties ([#427](https://github.com/Kajabi/pine/pull/427))

### Styles 🎨

- update Divider styles ([#432](https://github.com/Kajabi/pine/pull/432))
- remove token studio ([#434](https://github.com/Kajabi/pine/pull/434))
- **tokens:** extended colors ([#425](https://github.com/Kajabi/pine/pull/425))
- **typography:** adds Noto font family for language support ([#433](https://github.com/Kajabi/pine/pull/433))

### ❤️ Thank You

- Ashley E
- Julian Skinner @ju-Skinner
- Phillip Lovelace
- Quinton Jason

# 3.0.0 (2025-04-11)

### Features 🚀

- **text:** expands text color prop ([#426](https://github.com/Kajabi/pine/pull/426))

### Bug Fixes 🐛

- **box:** directional margin and direction padding props ([#412](https://github.com/Kajabi/pine/pull/412))
- **checkbox:** update prop name from label hidden to hide label ([#418](https://github.com/Kajabi/pine/pull/418))
- ⚠️  **chip:** move value to slot ([#364](https://github.com/Kajabi/pine/pull/364))
- **radio:** add hide label prop ([#414](https://github.com/Kajabi/pine/pull/414))
- **switch:** add hide label prop ([#417](https://github.com/Kajabi/pine/pull/417))

### Styles 🎨

- updates component focus rings ([#413](https://github.com/Kajabi/pine/pull/413))
- **checkbox:** resolve error message icon alignment and shrink ([#422](https://github.com/Kajabi/pine/pull/422))
- **radio:** resolve error message icon alignment ([#423](https://github.com/Kajabi/pine/pull/423))
- **switch:** resolve error message icon alignment and parent overflow ([#424](https://github.com/Kajabi/pine/pull/424))

### ⚠️  Breaking Changes

- ⚠️  **chip:** move value to slot ([#364](https://github.com/Kajabi/pine/pull/364))

### ❤️ Thank You

- Ashley E
- Quinton Jason

## 2.17.0 (2025-03-31)

### Features 🚀

- adds more font size values and adds italics and truncate to docs table ([#403](https://github.com/Kajabi/pine/pull/403))

### Bug Fixes 🐛

- fixes icon alignment ([#405](https://github.com/Kajabi/pine/pull/405))
- copy text hover and truncate adjustments ([#406](https://github.com/Kajabi/pine/pull/406))
- add padding-block  padding-inline properties and align-self ([#399](https://github.com/Kajabi/pine/pull/399))
- **button:** add disabled styles to host ([#411](https://github.com/Kajabi/pine/pull/411))
- **checkbox:** label-hidden prop is not hiding label text ([#407](https://github.com/Kajabi/pine/pull/407))
- **pds-copytext:** correct full-width and truncated styles, update docs ([#410](https://github.com/Kajabi/pine/pull/410))

### Documentation 📄

- adds semantic token pages and fixes token table styling ([#400](https://github.com/Kajabi/pine/pull/400))

### Styles 🎨

- re-adds responsive image styling ([#404](https://github.com/Kajabi/pine/pull/404))

### ❤️ Thank You

- Ashley E
- Phillip Lovelace
- Quinton Jason

## 2.16.4 (2025-03-17)

### Bug Fixes 🐛

- **radio:** add inner shadow wrapper ([#385](https://github.com/Kajabi/pine/pull/385))

### Styles 🎨

- update pill tabs styles ([#390](https://github.com/Kajabi/pine/pull/390))
- update box min height and border radius ([#389](https://github.com/Kajabi/pine/pull/389))
- add 125 token ([#387](https://github.com/Kajabi/pine/pull/387))
- changes from token studio after exporting styles ([ec2a67a1](https://github.com/Kajabi/pine/commit/ec2a67a1))
- add conditional label for input and select ([#391](https://github.com/Kajabi/pine/pull/391))
- add background color to form inputs ([#401](https://github.com/Kajabi/pine/pull/401))
- **button:** adjust flex to fix layout ([#396](https://github.com/Kajabi/pine/pull/396))
- **button:** update primary disabled color to be grey-150 ([#397](https://github.com/Kajabi/pine/pull/397))
- **checkbox:** resolve wrapping issue ([#384](https://github.com/Kajabi/pine/pull/384))
- **tokens:** add new styles for heading caption and body monospace ([#395](https://github.com/Kajabi/pine/pull/395))

### ❤️ Thank You

- Julian Skinner @ju-Skinner
- Kajabi Automations Bot @dev-kjbot
- Phillip Lovelace
- Quinton Jason

## 2.16.3 (2025-02-28)

### Bug Fixes 🐛

- update input invalid state styles ([#377](https://github.com/Kajabi/pine/pull/377))
- removes unneeded label margin ([#383](https://github.com/Kajabi/pine/pull/383))
- **button:** full width and loading state ([#380](https://github.com/Kajabi/pine/pull/380))

### Styles 🎨

- adds background color to secondary and disclosure buttons ([#379](https://github.com/Kajabi/pine/pull/379))
- **box:** update classes to use correct dimension tokens ([#388](https://github.com/Kajabi/pine/pull/388))

### ❤️ Thank You

- Ashley E
- Julian Skinner @ju-Skinner
- Phillip Lovelace
- Quinton Jason

## 2.16.2 (2025-02-24)

### Bug Fixes 🐛

- **switch:** add margin inline start value ([#376](https://github.com/Kajabi/pine/pull/376))

### Styles 🎨

- adds proper font styles to form elements ([#375](https://github.com/Kajabi/pine/pull/375))
- **accordion:** adjust summary colors ([#374](https://github.com/Kajabi/pine/pull/374))

### ❤️  Thank You

- Ashley E
- Phillip Lovelace
- Quinton Jason

## 2.16.1 (2025-02-21)

### Bug Fixes 🐛

- remove box min height ([#373](https://github.com/Kajabi/pine/pull/373))
- add pill variant ([#368](https://github.com/Kajabi/pine/pull/368))

### Styles 🎨

- add pointer cursor ([#363](https://github.com/Kajabi/pine/pull/363))
- **accordion:** fix misspelling for summary padding ([#372](https://github.com/Kajabi/pine/pull/372))

### ❤️  Thank You

- Julian Skinner @ju-Skinner
- Quinton Jason

## 2.16.0 (2025-02-19)

### Features 🚀

- **docTokenTale:** update to handle dimension tokens ([#371](https://github.com/Kajabi/pine/pull/371))

### ❤️  Thank You

- Julian Skinner @ju-Skinner

## 2.15.0 (2025-02-19)

### Features 🚀

- add additional events, pdsBlur, pdsInput, pdsChange to input and textarea ([#370](https://github.com/Kajabi/pine/pull/370))

### Bug Fixes 🐛

- tooltip visibility issue on ios safari back navigation ([#369](https://github.com/Kajabi/pine/pull/369))

### Styles 🎨

- fixes incorrect token for box padding-xs ([#365](https://github.com/Kajabi/pine/pull/365))
- adjust background color values for secondary and disclosure ([#366](https://github.com/Kajabi/pine/pull/366))
- **tokens:** new token sets for core, semantic, and branding ([#318](https://github.com/Kajabi/pine/pull/318))

### ❤️  Thank You

- Ashley E
- Julian Skinner @ju-Skinner
- Phillip Lovelace

## 2.14.0 (2025-02-03)

### Features 🚀

- **pds-text:** decoration prop for pds text ([#362](https://github.com/Kajabi/pine/pull/362))

### ❤️  Thank You

- Phillip Lovelace