window.__ModuleLoader__.load({id:"@pa-ui/dsh",factory:require=>{var module={exports:{}};var exports=module.exports;const __css="/* src/client/today/today.module.css */\n.today_dialog {\n  width: min(440px, calc(100vw - 32px));\n}\n.today_form {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n}\n.today_fields {\n  display: grid;\n  grid-template-columns: 1.4fr 1fr 1fr;\n  gap: 10px;\n}\n.today_field {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n.today_field label {\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n}\n.today_textarea {\n  box-sizing: border-box;\n  width: 100%;\n  padding: 8px 10px;\n  border: .5px solid var(--dsw-alias-border-l3);\n  border-radius: var(--dsw-radius-md);\n  outline: 0;\n  background: none;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 14px;\n  line-height: 20px;\n  resize: vertical;\n}\n.today_textarea:focus {\n  border-color: var(--dsw-alias-state-business-primary);\n}\n.today_hint,\n.today_formError {\n  margin: 0;\n  font-size: 13px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-tertiary);\n}\n.today_formError {\n  color: var(--dsw-alias-state-error-primary);\n}\n.today_dialogFooter {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n}\n.today_grow {\n  flex: 1;\n}\nbutton.today_danger {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n/* src/client/ui/ui.module.css */\n.ui_rowSummary {\n  min-width: 0;\n  margin-left: 8px;\n  overflow: hidden;\n  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));\n  font-size: var(--dsh-content-font-size-secondary, 13px);\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.ui_rowBody {\n  margin: 4px 0 8px 22px;\n  padding: 10px 12px;\n  max-height: 320px;\n  overflow: auto;\n  border-radius: var(--dsw-radius-md);\n  background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-interactive-bg-hover));\n  color: var(--dsw-alias-label-secondary);\n  font-size: var(--dsh-content-font-size-secondary, 13px);\n  line-height: 1.6;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n.ui_rowBody:has([data-md]) {\n  white-space: normal;\n}\n.ui_icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  flex: none;\n  padding: 0;\n  border: 0;\n  border-radius: var(--dsw-radius-sm);\n  background: none;\n  color: var(--dsw-alias-label-tertiary);\n  cursor: pointer;\n}\n@media (hover: hover) {\n  .ui_icon:hover {\n    background: var(--dsw-alias-interactive-bg-hover);\n    color: var(--dsw-alias-label-primary);\n  }\n}\n.ui_icon:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: -2px;\n}\n.ui_icon:disabled {\n  cursor: default;\n  opacity: .4;\n}\n.ui_icon[data-small] {\n  width: 22px;\n  height: 22px;\n}\n.ui_icon[data-small] svg {\n  width: 13px;\n  height: 13px;\n}\n.ui_channelList {\n  list-style: none;\n  display: grid;\n  gap: 8px;\n  margin: 0;\n  padding: 0;\n  font-size: 13px;\n}\n.ui_channelList li {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.ui_channelList i {\n  width: 7px;\n  height: 7px;\n  flex: none;\n  border-radius: 50%;\n  background: var(--pa-muted);\n}\n.ui_channelList i[data-online] {\n  background: var(--pa-green);\n}\n.ui_channelList small {\n  margin-left: auto;\n  font-size: 12px;\n  color: var(--pa-muted);\n}\n.ui_channelStatus {\n  font-size: 12px;\n  color: var(--pa-muted);\n}\n.ui_phoneTabs {\n  display: none;\n}\n@media (width < 760px) {\n  .ui_phoneTabs {\n    position: sticky;\n    bottom: 0;\n    z-index: 10;\n    display: flex;\n    flex: none;\n    border-top: 1px solid var(--pa-border);\n    background: var(--pa-paper);\n    padding-bottom: env(safe-area-inset-bottom, 0px);\n  }\n  .ui_phoneTabs button {\n    display: flex;\n    flex: 1;\n    min-width: 0;\n    height: 54px;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 3px;\n    border: 0;\n    background: transparent;\n    color: var(--pa-muted);\n    font: inherit;\n    font-size: 11px;\n    cursor: pointer;\n  }\n  .ui_phoneTabs button[aria-current=page] {\n    color: var(--pa-accent-ink);\n    font-weight: 600;\n  }\n}\n.ui_browser {\n  display: grid;\n  gap: 8px;\n  min-width: 0;\n}\n.ui_browser header {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  font-size: 13px;\n}\n.ui_browserPreview {\n  position: relative;\n  aspect-ratio: 16 / 10;\n  overflow: hidden;\n  border: 1px solid var(--pa-border);\n  border-radius: 12px;\n  background: var(--pa-panel);\n}\n.ui_browserPreview iframe {\n  display: block;\n  width: 100%;\n  height: 100%;\n  border: 0;\n  pointer-events: none;\n}\n.ui_browserPreviewLink {\n  position: absolute;\n  inset: 0;\n  color: #fff;\n  text-decoration: none;\n}\n.ui_browserPreviewLink:focus-visible {\n  outline: 2px solid var(--pa-accent);\n  outline-offset: -2px;\n}\n.ui_browserMode {\n  position: absolute;\n  inset: 8px auto auto 8px;\n  padding: 3px 8px;\n  border-radius: 999px;\n  background: #16181be8;\n  color: #fff;\n  font-size: 11px;\n  line-height: 16px;\n}\n.ui_browserOpenIcon {\n  position: absolute;\n  inset: 8px 8px auto auto;\n  display: grid;\n  place-items: center;\n  width: 28px;\n  height: 28px;\n  border: 1px solid #e2e2de;\n  border-radius: 50%;\n  background: #fff;\n  color: #3d4047;\n  box-shadow: 0 1px 3px #0002;\n}\n.ui_browserPageTitle {\n  position: absolute;\n  inset: auto 0 0;\n  padding: 12px 8px 7px;\n  background: linear-gradient(transparent, #111e);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-size: 12px;\n}\n.ui_browserActions {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 8px;\n}\n.ui_browserActions > * {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  min-width: 0;\n  padding-inline: 6px;\n  white-space: nowrap;\n  text-decoration: none;\n}\n.ui_browserActions svg {\n  flex: none;\n}\n\n/* src/client/board/board.module.css */\n.board_page {\n  display: flex;\n  flex-direction: column;\n  flex: 1 1 auto;\n  min-width: 0;\n  min-height: 0;\n  height: 100%;\n  background: var(--pa-paper);\n  color: var(--pa-ink);\n  font-family: var(--pa-font);\n}\n.board_scroll,\n.board_phoneContent {\n  flex: 1;\n  min-height: 0;\n  overflow: auto;\n}\n.board_inner {\n  box-sizing: border-box;\n  max-width: 1244px;\n  margin: 0 auto;\n  padding: 24px 32px 48px;\n  display: flex;\n  flex-direction: column;\n  gap: 20px;\n}\n.board_pageHeader,\n.board_pageHeader > div {\n  display: flex;\n  align-items: baseline;\n  flex-wrap: wrap;\n  gap: 12px;\n}\n.board_pageHeader {\n  justify-content: space-between;\n  align-items: end;\n}\n.board_pageHeader h1 {\n  margin: 0;\n  font-size: 32px;\n  font-weight: 700;\n  letter-spacing: -.01em;\n  line-height: 1.25;\n}\n.board_pageHeader span {\n  color: var(--pa-secondary);\n  font-size: 16px;\n  font-variant-numeric: tabular-nums;\n}\n.board_pageHeader .board_pageActions {\n  align-items: center;\n  gap: 6px;\n}\n.board_pageActions > button:last-child {\n  margin-left: 8px;\n}\n.board_grid {\n  display: grid;\n  grid-template-columns: repeat(12, minmax(0, 1fr));\n  gap: 16px;\n  align-items: stretch;\n}\n.board_frame {\n  position: relative;\n  box-sizing: border-box;\n  min-width: 0;\n  padding: 16px 18px;\n  border-radius: 16px;\n  border: 1px solid var(--pa-border);\n  background: var(--pa-paper);\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n.board_frame:has(> [data-slot=\"pa.board.widget\"] > [data-pa-widget-empty]) {\n  align-self: start;\n}\n.board_grid > .board_frame[data-span=\"4\"] {\n  grid-column: span 4;\n}\n.board_grid > .board_frame[data-span=\"6\"] {\n  grid-column: span 6;\n}\n.board_grid > .board_frame[data-span=\"8\"] {\n  grid-column: span 8;\n}\n.board_grid > .board_frame[data-span=\"12\"] {\n  grid-column: span 12;\n}\n.board_frame[data-pa-widget=say] {\n  background: var(--pa-tint);\n  border-color: transparent;\n}\n.board_frame[data-editing] {\n  border: 1px dashed color-mix(in srgb, var(--pa-accent), var(--pa-border) 50%);\n}\n.board_frame > header {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 6px 8px;\n  min-height: 28px;\n}\n.board_frame h2 {\n  margin: 0;\n  font-size: 13px;\n  font-weight: 600;\n  color: var(--pa-secondary);\n  letter-spacing: .02em;\n}\n.board_drag {\n  color: var(--pa-muted);\n  cursor: grab;\n  user-select: none;\n}\n.board_widgetTools {\n  display: flex;\n  gap: 4px;\n  margin-left: auto;\n}\n.board_widgetMenu {\n  position: relative;\n}\n.board_widgetMenu > summary {\n  display: grid;\n  place-items: center;\n  list-style: none;\n}\n.board_widgetMenu > summary::-webkit-details-marker {\n  display: none;\n}\n.board_widgetMenu > div {\n  position: absolute;\n  z-index: 3;\n  right: 0;\n  top: 100%;\n  min-width: max-content;\n  padding: 5px;\n  border: 1px solid var(--pa-border);\n  border-radius: 10px;\n  background: var(--pa-paper);\n  box-shadow: 0 6px 18px #0002;\n}\n.board_library {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  background: var(--pa-tint);\n  border-radius: 16px;\n  padding: 14px 16px;\n}\n.board_library strong {\n  font-size: 13px;\n  color: var(--pa-accent-ink);\n}\n.board_library button:last-child {\n  margin-left: auto;\n}\n.board_empty {\n  margin: 0;\n  padding: 14px 0;\n  color: var(--pa-muted);\n  font-size: 13px;\n}\n.board_summary {\n  display: flex;\n  align-items: flex-start;\n  gap: 14px;\n}\n.board_summary p {\n  margin: 0 0 6px;\n  line-height: 1.6;\n  font-size: 17px;\n}\n.board_waitRail {\n  display: grid;\n  grid-auto-flow: column;\n  grid-auto-columns: minmax(0, 1fr);\n  gap: 12px;\n}\n.board_waitRail[data-scroll] {\n  grid-auto-columns: max(220px, calc((100% - 12px) / 2));\n  overflow-x: auto;\n  scroll-snap-type: x mandatory;\n}\n.board_waitRail > * {\n  scroll-snap-align: start;\n}\n.board_waitArrows {\n  display: flex;\n  justify-content: end;\n  gap: 4px;\n}\n.board_waitItem {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 8px;\n  padding: 14px;\n  border: 1px solid var(--pa-wait-border);\n  border-radius: 12px;\n  background: var(--pa-wait-panel);\n}\n.board_waitItem strong {\n  font-size: 15px;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n.board_waitMeta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n.board_waitTag,\n.board_cardStatus {\n  font-size: 12px;\n  padding: 2px 8px;\n  border-radius: 11px;\n  background: var(--pa-wait-tag);\n  color: var(--pa-wait-ink);\n}\n.board_waitItem p {\n  margin: 0;\n  color: var(--pa-secondary);\n  font-size: 14px;\n  line-height: 1.55;\n}\n.board_waitItem button {\n  margin-top: auto;\n}\n.board_waitDots {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n}\n.board_waitDots button:not(:last-child) {\n  display: grid;\n  place-items: center;\n  border: 0;\n  background: none;\n  cursor: pointer;\n  padding: 6px 4px;\n  min-width: 16px;\n  min-height: 32px;\n}\n.board_waitDots i {\n  width: 6px;\n  height: 6px;\n  border-radius: 5px;\n  background: var(--pa-wait-border);\n}\n.board_waitDots button[aria-pressed=true] i {\n  width: 18px;\n  background: var(--pa-wait-ink);\n}\n.board_waitDots button:last-child {\n  margin-left: auto;\n}\n.board_calendar {\n  display: grid;\n  gap: 10px;\n}\n.board_calendarBar {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 4px;\n}\n.board_calendarBar strong {\n  font-size: 13px;\n}\n.board_calendarBar > :last-child {\n  margin-left: auto;\n}\n.board_calendarGrid {\n  display: grid;\n  grid-template-columns: repeat(7, minmax(0, 1fr));\n  gap: 2px;\n  text-align: center;\n}\n.board_calendarGrid > button {\n  display: grid;\n  justify-items: center;\n  align-content: center;\n  gap: 2px;\n  min-width: 0;\n  min-height: 34px;\n  padding: 2px;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  font-size: 13px;\n  cursor: pointer;\n}\n.board_calendarGrid > button[data-other] {\n  color: var(--pa-muted);\n}\n.board_calendarGrid > button:hover {\n  background: var(--pa-panel);\n}\n.board_calendarGrid > button[aria-pressed=true] {\n  background: var(--pa-tint);\n}\n.board_calendarGrid > button[aria-current=date] {\n  box-shadow: inset 0 0 0 1.5px var(--pa-accent-ink);\n  font-weight: 700;\n}\n.board_calendarGrid i {\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n}\n.board_calendarGrid i[data-marked] {\n  background: var(--pa-accent-ink);\n}\n.board_calendarGrid i[data-marked][data-past] {\n  background: var(--pa-muted);\n}\n.board_calendarSummary {\n  display: grid;\n  gap: 4px;\n  padding: 10px 12px;\n  border-radius: 10px;\n  background: var(--pa-panel);\n  font-size: 13px;\n}\n.board_timelineTools {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n  flex-wrap: wrap;\n}\n.board_timeline {\n  position: relative;\n  height: 380px;\n  overflow: auto;\n  overscroll-behavior: contain;\n  overflow-anchor: none;\n}\n.board_timelineDay {\n  min-height: 105px;\n  padding: 0 0 6px;\n  border-bottom: 1px solid var(--pa-border);\n}\n.board_timelineDay > h3 {\n  position: sticky;\n  z-index: 1;\n  top: 0;\n  margin: 0;\n  padding: 8px 0 5px;\n  background: var(--pa-paper);\n  font-size: 12px;\n  color: var(--pa-secondary);\n}\n.board_timelineDay > h3 small {\n  font-size: inherit;\n  margin-left: 5px;\n  color: var(--pa-muted);\n  font-weight: 400;\n}\n.board_timelineDay > p {\n  padding-left: 6px;\n}\n.board_pageMore {\n  display: block;\n  width: 100%;\n  border: 0;\n  background: none;\n  color: var(--pa-accent-ink);\n  font: inherit;\n  font-size: 12px;\n  padding: 8px;\n  cursor: pointer;\n}\n.board_pageMore:disabled {\n  opacity: .45;\n  cursor: default;\n}\n.board_scheduleRow {\n  display: grid;\n  grid-template-columns: 68px minmax(0, 1fr);\n  gap: 8px;\n  align-items: baseline;\n  width: 100%;\n  padding: 8px 3px;\n  border: 0;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  font-size: 14px;\n  text-align: left;\n}\nbutton.board_scheduleRow {\n  border-radius: 7px;\n  cursor: pointer;\n}\nbutton.board_scheduleRow:hover {\n  background: var(--pa-panel);\n}\n.board_scheduleRow time,\n.board_scheduleRow small {\n  color: var(--pa-muted);\n  font-size: 12px;\n}\n.board_scheduleRow small {\n  display: block;\n}\n.board_now {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  color: var(--pa-accent-ink);\n  font-size: 12px;\n  font-weight: 600;\n}\n.board_now i {\n  flex: 1;\n  height: 1px;\n  background: var(--pa-accent-ink);\n}\n.board_next > .board_scheduleRow {\n  padding: 5px 0;\n}\n.board_next time {\n  font-size: 13px;\n}\n.board_todos {\n  display: flex;\n  flex-direction: column;\n}\n.board_todoRow {\n  display: flex;\n  align-items: baseline;\n  gap: 6px;\n  padding: 7px 0;\n  border-bottom: 1px solid var(--pa-border);\n}\n.board_todoRow input {\n  margin: 0;\n  align-self: center;\n  accent-color: var(--pa-accent);\n}\n.board_todoRow button {\n  flex: 1;\n  min-width: 0;\n  border: 0;\n  background: none;\n  color: inherit;\n  text-align: left;\n  cursor: pointer;\n  font: inherit;\n  font-size: 14px;\n  overflow-wrap: anywhere;\n}\n.board_todoRow[data-done] button {\n  color: var(--pa-muted);\n  text-decoration: line-through;\n}\n.board_todoRow small {\n  font-size: 12px;\n  color: var(--pa-muted);\n}\n.board_todoRow small[data-overdue] {\n  color: var(--pa-danger);\n}\n.board_todoForm {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n  margin-top: 10px;\n}\n.board_todoForm input {\n  flex: 1;\n  min-width: 0;\n}\n.board_cardRows {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n}\n.board_cardRows li {\n  display: flex;\n  align-items: start;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 10px 0;\n  border-bottom: 1px solid var(--pa-border);\n}\n.board_cardRows li:first-child {\n  padding-top: 0;\n}\n.board_cardRows li:last-child {\n  border-bottom: 0;\n}\n.board_cardRows strong {\n  font-size: 15px;\n  font-weight: 600;\n}\n.board_cardRows p {\n  margin: 3px 0;\n  color: var(--pa-secondary);\n  font-size: 13px;\n}\n.board_cardRows small {\n  font-size: 12px;\n  color: var(--pa-muted);\n}\n.board_cardStatus {\n  flex: none;\n}\n.board_cardStatus[data-tone=active] {\n  color: var(--pa-accent-ink);\n  background: var(--pa-tint);\n}\n.board_cardStatus[data-tone=bad] {\n  color: var(--pa-danger);\n  background: var(--pa-panel);\n}\n.board_filters {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n.board_eventsPage {\n  max-width: 1070px;\n}\n.board_phoneHeader {\n  display: flex;\n  flex: none;\n  align-items: center;\n  gap: 10px;\n  padding: 16px 16px 10px max(16px, var(--dsh-frame-leading-clearance, 16px));\n}\n.board_phoneHeader > div {\n  display: grid;\n  gap: 2px;\n  min-width: 0;\n}\n.board_phoneHeader strong {\n  font-size: 16px;\n  overflow-wrap: anywhere;\n}\n.board_phoneHeader div > output {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  color: var(--pa-accent-ink);\n  font-size: 12px;\n}\n.board_phoneHeader i {\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--pa-accent);\n}\n.board_phoneHeader time {\n  margin-left: auto;\n  text-align: right;\n  flex: none;\n}\n.board_phoneContent {\n  padding: 4px 16px 0;\n}\n.board_phoneGrid {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 12px;\n}\n.board_phoneGrid > .board_frame {\n  border-radius: 18px;\n  padding: 12px 14px;\n  gap: 8px;\n}\n.board_phoneGrid > .board_frame[data-wide] {\n  grid-column: 1 / -1;\n  padding: 14px 16px;\n}\n.board_phoneGrid > .board_frame[data-pa-widget=wait] {\n  border-color: var(--pa-wait-border);\n}\n.board_phoneGrid [data-pa-widget=wait] h2 {\n  color: var(--pa-wait-ink);\n}\n.board_phoneGrid .board_waitItem {\n  border: 0;\n  padding: 0;\n  background: transparent;\n}\n.board_phoneGrid .board_waitItem strong {\n  font-size: 18px;\n}\n.board_phoneGrid .board_waitItem button {\n  min-height: 44px;\n  width: 100%;\n}\n.board_phoneStat {\n  display: block;\n  border: 0;\n  padding: 0;\n  text-align: start;\n  color: inherit;\n  background: none;\n  font: inherit;\n  cursor: pointer;\n}\n.board_phoneStat strong {\n  font-size: 26px;\n  line-height: 1.1;\n}\n.board_phoneStat span {\n  color: var(--pa-secondary);\n  font-size: 13px;\n}\n.board_phoneStat small {\n  display: block;\n  margin-top: 4px;\n  font-size: 12px;\n  color: var(--pa-muted);\n}\n.board_fullLink {\n  display: block;\n  margin: 6px auto;\n  min-height: 34px;\n}\n.board_quick {\n  flex: none;\n  padding: 8px 16px 10px;\n}\n.board_quick > div {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-height: 48px;\n  padding: 0 6px 0 16px;\n  border: 1px solid var(--pa-control-border);\n  border-radius: 24px;\n  background: var(--pa-paper);\n}\n.board_quick input {\n  flex: 1;\n  min-width: 0;\n  border: 0;\n  outline: none;\n  background: none;\n  color: inherit;\n  font: inherit;\n  font-size: 16px;\n}\n.board_quick > div:focus-within {\n  border-color: var(--pa-accent-ink);\n}\n.board_quick button {\n  display: grid;\n  place-items: center;\n  width: 36px;\n  height: 36px;\n  border: 0;\n  border-radius: 50%;\n  background: var(--pa-accent);\n  color: #fff;\n  cursor: pointer;\n}\n.board_quick button:disabled {\n  opacity: .5;\n  cursor: default;\n}\n@media (760px <= width < 1100px) {\n  .board_inner {\n    padding-inline: 22px;\n  }\n}\n@media (width < 760px) {\n  .board_page {\n    height: auto;\n    min-height: 100dvh;\n  }\n  .board_scroll,\n  .board_phoneContent {\n    overflow: visible;\n  }\n  .board_timeline {\n    height: auto;\n    overflow: visible;\n    overscroll-behavior: auto;\n  }\n  .board_timelineDay > h3 {\n    position: static;\n  }\n  .board_page[data-glance] {\n    background: var(--pa-panel);\n  }\n  .board_inner {\n    padding: 14px 16px 24px;\n    gap: 12px;\n  }\n  .board_pageHeader > div:first-child {\n    padding-inline-start: max(0px, calc(var(--dsh-frame-leading-clearance, 16px) - 16px));\n  }\n  .board_pageHeader h1 {\n    font-size: 25px;\n  }\n  .board_pageHeader span {\n    font-size: 13px;\n  }\n  .board_grid {\n    grid-template-columns: minmax(0, 1fr);\n    gap: 12px;\n  }\n  .board_grid > .board_frame[data-span] {\n    grid-column: 1 / -1;\n  }\n}\n.board_heat {\n  display: grid;\n  gap: 9px;\n}\n.board_heatLegend {\n  display: flex;\n  align-items: center;\n  justify-content: end;\n  gap: 3px;\n  font-size: 11px;\n  color: var(--pa-muted);\n}\n.board_heatLegend .board_heatCell {\n  width: 10px;\n}\n.board_heatGraph {\n  display: grid;\n  grid-template: auto 1fr / 14px minmax(0, 1fr);\n  gap: 4px;\n}\n.board_heatMonths,\n.board_heatGrid {\n  grid-column: 2;\n  display: grid;\n  grid-template-columns: repeat(26, minmax(0, 1fr));\n  gap: clamp(1px, .3vw, 3px);\n}\n.board_heatMonths {\n  font-size: 10px;\n  line-height: 12px;\n  color: var(--pa-muted);\n  white-space: nowrap;\n}\n.board_heatDays {\n  grid-column: 1;\n  grid-row: 2;\n  display: grid;\n  grid-template-rows: repeat(7, 1fr);\n  align-items: center;\n  font-size: 10px;\n  color: var(--pa-muted);\n}\n.board_heatGrid {\n  grid-row: 2;\n  grid-template-rows: repeat(7, auto);\n  grid-auto-flow: column;\n}\n.board_heatCell {\n  appearance: none;\n  display: block;\n  min-width: 0;\n  aspect-ratio: 1;\n  border-radius: 3px;\n  border: 0;\n  padding: 0;\n  background: var(--pa-panel);\n}\nbutton.board_heatCell {\n  cursor: pointer;\n}\nbutton.board_heatCell:focus-visible {\n  outline: 2px solid var(--pa-accent-ink);\n  outline-offset: 1px;\n  z-index: 1;\n}\n.board_heatCell[data-level=\"1\"] {\n  background: color-mix(in srgb, var(--pa-accent) 24%, var(--pa-paper));\n}\n.board_heatCell[data-level=\"2\"] {\n  background: color-mix(in srgb, var(--pa-accent) 48%, var(--pa-paper));\n}\n.board_heatCell[data-level=\"3\"] {\n  background: color-mix(in srgb, var(--pa-accent) 72%, var(--pa-paper));\n}\n.board_heatCell[data-level=\"4\"] {\n  background: var(--pa-accent);\n}\n.board_heatCell[data-future] {\n  background: transparent;\n  border: 1px dashed var(--pa-control-border);\n}\n.board_heatStats {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 8px;\n  margin: 6px 0 0;\n}\n.board_heatStats > div {\n  padding: 8px;\n  border-radius: 10px;\n  background: var(--pa-panel);\n}\n.board_heatStats dt,\n.board_heatStats small {\n  font-size: 11px;\n  color: var(--pa-muted);\n}\n.board_heatStats dd {\n  margin: 3px 0 0;\n  font-size: 14px;\n  font-weight: 600;\n}\n.board_phoneHeat {\n  display: grid;\n  gap: 5px;\n}\n.board_phoneHeat > div {\n  display: grid;\n  grid-template-columns: repeat(7, minmax(0, 1fr));\n  gap: 4px;\n}\n.board_phoneHeat > div > div {\n  display: grid;\n  text-align: center;\n  gap: 3px;\n  font-size: 10px;\n  color: var(--pa-muted);\n}\n.board_activityList {\n  display: grid;\n  gap: 10px;\n}\n.board_activityList h3 {\n  margin: 0 0 3px;\n  font-weight: 600;\n}\n.board_activityList ul,\n.board_mailOverview {\n  list-style: none;\n  padding: 0;\n  margin: 0;\n}\n.board_activityList li {\n  display: flex;\n  gap: 6px;\n  align-items: baseline;\n  padding: 4px 0;\n  overflow-wrap: anywhere;\n  font-size: 13px;\n  line-height: 1.45;\n}\n.board_activityList li:before {\n  content: \"\";\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--pa-accent);\n  flex: none;\n  align-self: flex-start;\n  margin-top: .55em;\n}\n.board_activityList li button {\n  font: inherit;\n  text-align: start;\n}\n.board_activityList li small {\n  margin-left: auto;\n  flex: none;\n  max-width: 38%;\n}\n.board_mailOverview li {\n  display: grid;\n  gap: 3px;\n  padding: 8px 0;\n  border-top: 1px solid var(--pa-border);\n  font-size: 13px;\n  overflow-wrap: anywhere;\n}\n.board_mailOverview li > div {\n  display: flex;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n/* src/client/events/events.module.css */\n.events_page {\n  display: flex;\n  flex: 1;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  background: var(--pa-paper);\n  color: var(--pa-ink);\n  font-family: var(--pa-font);\n}\n.events_columns {\n  flex: 1;\n  min-height: 0;\n  display: grid;\n  grid-template-columns: clamp(220px, 26%, 320px) minmax(0, 1fr);\n}\n.events_list,\n.events_detail {\n  min-width: 0;\n  min-height: 0;\n  overflow-y: auto;\n  overscroll-behavior-y: contain;\n}\n.events_list {\n  padding: 22px 14px;\n  border-right: 1px solid var(--pa-border);\n  background: color-mix(in srgb, var(--pa-panel) 45%, var(--pa-paper));\n}\n.events_list > header {\n  display: flex;\n  align-items: baseline;\n  flex-wrap: wrap;\n  gap: 8px;\n  padding: 0 8px 10px;\n}\n.events_list h1 {\n  margin: 0;\n  font-size: 22px;\n  font-weight: 700;\n}\n.events_group {\n  display: grid;\n  gap: 4px;\n  margin-bottom: 12px;\n}\n.events_group h2,\n.events_group > p {\n  margin: 0;\n  padding: 8px;\n}\n.events_group h2,\n.events_history h3,\n.events_related h3,\n.events_facts dt {\n  font-size: 13px;\n  color: var(--pa-secondary);\n  font-weight: 600;\n}\n.events_listItem {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n  text-align: start;\n  padding: 10px 12px;\n  border: 1px solid transparent;\n  border-radius: 10px;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  cursor: pointer;\n}\n@media (width >= 760px) and (hover: hover) {\n  .events_listItem:hover {\n    background: var(--pa-panel);\n  }\n}\n.events_listItem[aria-current] {\n  border-color: var(--pa-border);\n  background: var(--pa-tint);\n}\n.events_listItem > span,\n.events_detailHeader > div {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 6px 8px;\n}\n.events_listItem strong {\n  min-width: 0;\n  flex: 1 1 100px;\n  overflow-wrap: anywhere;\n  font-size: 14px;\n  font-weight: 600;\n}\n.events_badge {\n  border-radius: 11px;\n  padding: 2px 8px;\n  font-size: 12px;\n  line-height: 18px;\n  background: var(--pa-panel);\n  color: var(--pa-secondary);\n}\n.events_badge[data-tone=wait] {\n  background: var(--pa-wait-tag);\n  color: var(--pa-wait-ink);\n}\n.events_badge[data-tone=active] {\n  background: var(--pa-tint);\n  color: var(--pa-accent-ink);\n}\n.events_badge[data-tone=bad] {\n  color: var(--pa-danger);\n}\n.events_detail {\n  padding: 28px clamp(16px, 3vw, 40px) 48px;\n}\n.events_detailBody {\n  display: flex;\n  flex-direction: column;\n  gap: 24px;\n  max-width: 820px;\n}\n.events_detailHeader {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n.events_detailHeader h2 {\n  margin: 0;\n  font-size: 28px;\n  font-weight: 700;\n  letter-spacing: -.01em;\n  overflow-wrap: anywhere;\n}\n.events_facts {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 12px;\n  margin: 0;\n}\n.events_facts > div {\n  flex: 1 1 160px;\n  min-width: 0;\n  border: 1px solid transparent;\n  border-radius: 14px;\n  background: var(--pa-panel);\n  padding: 12px 14px;\n}\n.events_facts div[data-waiting] {\n  background: var(--pa-wait-panel);\n  border-color: var(--pa-wait-border);\n}\n.events_facts dd {\n  margin: 5px 0 0;\n  font-size: 14px;\n  line-height: 1.6;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n.events_facts[data-compact] {\n  display: grid;\n  gap: 7px;\n}\n.events_facts[data-compact] > div {\n  padding: 1px 0;\n  border: 0;\n  background: none;\n}\n.events_history h3,\n.events_related h3 {\n  margin: 0 0 8px;\n}\n.events_history ol {\n  list-style: none;\n  margin: 0 0 8px;\n  padding: 0;\n}\n.events_history li {\n  display: grid;\n  grid-template-columns: 88px minmax(0, 1fr);\n  gap: 14px;\n  padding: 9px 0;\n  border-bottom: 1px solid var(--pa-border);\n  font-size: 14px;\n  overflow-wrap: anywhere;\n}\n.events_history small {\n  display: block;\n}\n.events_related > div {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.events_related a {\n  display: inline-flex;\n  align-items: center;\n  text-decoration: none;\n}\n.events_refLabel {\n  display: inline-flex;\n  align-items: center;\n  padding: 5px 9px;\n  border: 1px solid var(--pa-border);\n  border-radius: 9px;\n  color: var(--pa-secondary);\n  font-size: 13px;\n}\n.events_reply {\n  display: grid;\n  gap: 8px;\n  padding: 12px 14px;\n  border: 1px solid var(--pa-control-border);\n  border-radius: 14px;\n}\n.events_reply:focus-within {\n  border-color: var(--pa-accent-ink);\n}\n.events_reply textarea {\n  width: 100%;\n  box-sizing: border-box;\n  border: 0;\n  outline: 0;\n  background: none;\n  color: inherit;\n  resize: vertical;\n  font: inherit;\n  font-size: 16px;\n}\n.events_reply > div {\n  display: flex;\n  gap: 8px;\n  align-items: center;\n}\n.events_reply button[data-primary] {\n  margin-left: auto;\n  background: var(--pa-accent);\n  border-color: var(--pa-accent);\n  color: #fff;\n}\n@media (width < 760px) {\n  .events_page {\n    min-height: 100dvh;\n  }\n  .events_columns {\n    display: block;\n  }\n  .events_list,\n  .events_detail {\n    padding: 16px;\n    border: 0;\n    overflow: visible;\n  }\n  .events_list > header {\n    min-height: 32px;\n    padding-inline-start: max(0px, calc(var(--dsh-frame-leading-clearance, 16px) - 16px));\n  }\n  .events_back {\n    display: block;\n    min-height: 36px;\n    margin: 0 0 10px max(0px, calc(var(--dsh-frame-leading-clearance, 16px) - 16px));\n  }\n  .events_detailHeader h2 {\n    font-size: 24px;\n  }\n  .events_facts > div {\n    flex-basis: 100%;\n  }\n}\n.events_drawer {\n  position: fixed;\n  inset: 0 0 0 auto;\n  margin: 0;\n  width: min(520px, 100vw);\n  height: 100dvh;\n  max-width: none;\n  max-height: none;\n  border: 0;\n  border-inline-start: 1px solid var(--pa-border);\n  background: var(--pa-paper);\n  color: var(--pa-ink);\n  padding: 0;\n}\n.events_drawer::backdrop {\n  background: #15161858;\n}\n.events_drawerBody {\n  min-height: 100%;\n  padding: 20px;\n}\n.events_drawerBody > header {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  border-bottom: 1px solid var(--pa-border);\n  padding-bottom: 12px;\n}\n.events_drawerBody h2,\n.events_drawerBody h3 {\n  margin: 0;\n  font-size: 17px;\n  overflow-wrap: anywhere;\n}\n.events_drawerBody article {\n  padding: 18px 0;\n  border-bottom: 1px solid var(--pa-border);\n}\n.events_drawerBody a {\n  display: inline-block;\n  text-decoration: none;\n}\n.events_mailText {\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  line-height: 1.65;\n}\n@media (width < 760px) {\n  .events_columns:not([data-detail]) {\n    display: flex;\n    flex-direction: column;\n  }\n  .events_columns:not([data-detail]) .events_list {\n    flex: 1 0 auto;\n  }\n}\n\n/* src/client/chat/chat.module.css */\n.chat_paRow {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 6px;\n  min-width: 0;\n}\n.chat_bubble {\n  box-sizing: border-box;\n  min-width: 0;\n  max-width: min(100%, 640px);\n  padding: 9px 14px;\n  border-radius: 4px 16px 16px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, var(--dsw-alias-bg-base));\n  color: var(--dsw-alias-label-primary);\n  font-size: var(--dsh-content-font-size, 14px);\n  line-height: 1.65;\n  overflow-wrap: anywhere;\n}\n.chat_bubble[data-tone=failed] {\n  box-shadow: inset 0 0 0 1px var(--dsw-alias-state-error-tertiary, var(--dsw-alias-border-l3));\n}\n.chat_bubble :is(p, ul, ol, pre, blockquote, table):first-child {\n  margin-top: 0;\n}\n.chat_bubble :is(p, ul, ol, pre, blockquote, table):last-child {\n  margin-bottom: 0;\n}\n.chat_files {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n  margin-top: 8px;\n}\n.chat_files:first-child {\n  margin-top: 0;\n}\n.chat_file {\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  max-width: 280px;\n  padding: 6px 12px 6px 8px;\n  border: .5px solid var(--dsw-alias-border-l2);\n  border-radius: var(--dsw-radius-md);\n  background: var(--dsw-alias-bg-base);\n  color: inherit;\n  font: inherit;\n  font-size: var(--dsh-content-font-size-secondary, 13px);\n  cursor: pointer;\n}\n.chat_file span {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n@media (hover: hover) {\n  .chat_file:hover {\n    border-color: var(--dsw-alias-border-l4);\n  }\n}\n.chat_options,\n.chat_filters {\n  min-width: 0;\n  margin: 0;\n  padding: 0;\n  border: 0;\n}\n.chat_options {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n.chat_option {\n  min-height: 32px;\n  max-width: 100%;\n  padding: 5px 14px;\n  border: .5px solid var(--dsw-alias-border-l4);\n  border-radius: 16px;\n  background: var(--dsw-alias-bg-base);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: var(--dsh-content-font-size, 14px);\n  text-align: left;\n  overflow-wrap: anywhere;\n  cursor: pointer;\n  transition: background .1s ease, border-color .1s ease;\n}\n@media (hover: hover) {\n  .chat_option:hover:not(:disabled) {\n    background: var(--dsw-alias-interactive-bg-hover);\n  }\n}\n.chat_option:active:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-active);\n}\n.chat_option:disabled {\n  color: var(--dsw-alias-label-tertiary);\n  border-color: var(--dsw-alias-border-l2);\n  cursor: default;\n}\n.chat_option[data-chosen] {\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-interactive-bg-hover);\n  border-color: transparent;\n}\n:is(.chat_option, .chat_file):focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 1px;\n}\n.chat_meta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 8px;\n  min-height: 0;\n}\n.chat_meta:has(.chat_reveal:empty):not(:has(> :not(.chat_reveal))) {\n  display: none;\n}\n.chat_reveal {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  height: 22px;\n  color: var(--dsw-alias-label-tertiary);\n}\n.chat_reveal:empty {\n  display: none;\n}\n.chat_time {\n  padding: 0 4px;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  white-space: nowrap;\n}\n.chat_state {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n  overflow-wrap: anywhere;\n}\n.chat_state[data-tone=bad] {\n  color: var(--dsw-alias-state-error-primary);\n}\n.chat_channel {\n  display: inline-flex;\n  align-items: center;\n  height: 18px;\n  padding: 0 7px;\n  border-radius: 9px;\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  white-space: nowrap;\n}\n@media (hover: hover) {\n  .chat_reveal {\n    opacity: 0;\n    transition: opacity 80ms ease;\n  }\n  :is(.chat_paRow, .chat_userRow):is(:hover, :focus-within) .chat_reveal {\n    opacity: 1;\n  }\n}\n.chat_userRow {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-end;\n  gap: 6px;\n}\n.chat_process {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  max-width: 100%;\n  height: 24px;\n  padding: 0;\n  border: 0;\n  background: none;\n  color: var(--dsw-alias-label-tertiary);\n  font: inherit;\n  font-size: var(--dsh-content-font-size-secondary, 13px);\n  text-align: left;\n}\n.chat_process:not(:disabled) {\n  cursor: pointer;\n}\n.chat_process svg {\n  flex: none;\n  width: 12px;\n  height: 12px;\n  transition: transform .1s ease;\n}\n.chat_process[data-open] svg {\n  transform: rotate(180deg);\n}\n@media (hover: hover) {\n  .chat_process:hover:not(:disabled) {\n    color: var(--dsw-alias-label-secondary);\n  }\n}\n.chat_main {\n  --dsh-chat-user-width: 740px;\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  height: 100%;\n  min-width: 0;\n  background: var(--pa-paper);\n}\n.chat_main[data-phase=active] {\n  overflow: hidden;\n}\n.chat_main[data-phase=active] [data-composer-seat] {\n  position: sticky;\n  bottom: 0;\n  z-index: 9;\n  margin-top: auto;\n  will-change: transform;\n  overflow-anchor: none;\n  background:\n    linear-gradient(\n      180deg,\n      color-mix(in srgb, var(--dsw-alias-bg-base) 0%, transparent) 0px,\n      var(--dsw-alias-bg-base) 36px);\n}\n.chat_main[data-phase=active] [data-conversation-scroll] > [data-slot=\"conversation.session\"] > * {\n  flex: 1 0 auto;\n  min-height: auto;\n}\n.chat_main[data-phase=settling] [data-composer-seat] {\n  visibility: hidden;\n}\n.chat_main[data-readonly] [data-composer-seat] {\n  display: none;\n}\n.chat_brief {\n  padding: 10px 14px;\n  border-radius: var(--dsw-radius-md);\n  border: .5px solid var(--dsw-alias-border-l3);\n  color: var(--dsw-alias-label-secondary);\n  font-size: var(--dsh-content-font-size-secondary, 13px);\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n}\n.chat_brief > span {\n  display: block;\n  margin-bottom: 2px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n}\n.chat_header {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  flex: none;\n  box-sizing: border-box;\n  min-height: 51px;\n  padding: 10px 28px 10px 20px;\n  padding-inline-start: calc(20px + max(0px, var(--dsh-frame-leading-clearance, 0px) - 20px));\n  border-bottom: .5px solid var(--dsw-alias-border-l3);\n}\n.chat_title {\n  min-width: 0;\n  margin: 0;\n  overflow: hidden;\n  font-size: 17px;\n  font-weight: 600;\n  line-height: 30px;\n  color: var(--pa-ink);\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.chat_sub {\n  flex: none;\n  font-size: 12px;\n  color: var(--dsw-alias-label-tertiary);\n  white-space: nowrap;\n}\n.chat_spacer {\n  flex: 1;\n}\n.chat_header .chat_stop {\n  height: 30px;\n  min-height: 30px;\n  padding-block: 0;\n}\n.chat_center {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 12px;\n  padding: 24px;\n  text-align: center;\n  color: var(--dsw-alias-label-secondary);\n}\n.chat_center p {\n  margin: 0;\n  max-width: 360px;\n  line-height: 1.6;\n  font-size: 14px;\n}\n.chat_blank {\n  flex: 1 0 auto;\n  display: flex;\n  flex-direction: column;\n  justify-content: center;\n  gap: 6px;\n  box-sizing: border-box;\n  width: 100%;\n  max-width: calc(var(--dsh-chat-content-width, 748px) + 32px);\n  margin: 0 auto;\n  padding: 32px 16px 24px;\n}\n.chat_blank h2 {\n  margin: 0;\n  font-size: 26px;\n  font-weight: 600;\n  line-height: 1.35;\n  color: var(--dsw-alias-label-primary);\n}\n.chat_blank p {\n  margin: 0 0 18px;\n  font-size: 15px;\n  color: var(--dsw-alias-label-tertiary);\n}\n.chat_workspace {\n  display: flex;\n  flex: 1;\n  min-height: 0;\n  min-width: 0;\n}\n.chat_conversation {\n  display: flex;\n  flex-direction: column;\n  flex: 1;\n  min-width: 0;\n  min-height: 0;\n}\n.chat_conversation [data-conversation-scroll] {\n  overscroll-behavior-y: contain;\n}\n.chat_chatHeader {\n  flex: none;\n  background: var(--pa-paper);\n}\n.chat_chatHeader .chat_header {\n  border-bottom: 0;\n}\n.chat_statusChip {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  padding: 4px 8px;\n  border-radius: 13px;\n  background: var(--pa-tint);\n  color: var(--pa-accent-ink);\n  font-size: 12px;\n  white-space: nowrap;\n}\n.chat_statusChip i {\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: currentColor;\n}\n.chat_statusChip[data-status=waiting] {\n  background: var(--pa-wait-tag);\n  color: var(--pa-wait-ink);\n}\n.chat_headerMeta {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 4px 10px;\n  margin-left: auto;\n}\n.chat_filters {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 6px;\n  padding: 0 20px 10px;\n  border-bottom: 1px solid var(--pa-border);\n}\n.chat_filters button {\n  border-radius: 13px;\n}\n.chat_filters button[aria-pressed=true] {\n  background: var(--pa-ink);\n  border-color: var(--pa-ink);\n  color: var(--pa-paper);\n}\n.chat_rail {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  width: clamp(215px, 27%, 325px);\n  overflow-y: auto;\n  overscroll-behavior-y: contain;\n  padding: 14px;\n  box-sizing: border-box;\n  border-left: 1px solid var(--pa-border);\n  background: var(--pa-panel);\n}\n.chat_railCard {\n  display: grid;\n  gap: 8px;\n  min-width: 0;\n  padding: 14px;\n  border: 1px solid var(--pa-border);\n  border-radius: 16px;\n  background: var(--pa-paper);\n}\n.chat_railCard h2 {\n  margin: 0;\n  font-size: 13px;\n  color: var(--pa-secondary);\n  font-weight: 600;\n}\n.chat_railCard p {\n  margin: 0;\n}\n.chat_railCard strong {\n  overflow-wrap: anywhere;\n  font-size: 15px;\n}\n.chat_railMeta {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex-wrap: wrap;\n}\n.chat_cause {\n  color: var(--pa-accent-ink);\n  font-size: 12px;\n}\n:root .chat_main [data-pa-filtered] {\n  display: none;\n}\n@media (width < 760px) {\n  .chat_main {\n    min-height: 0;\n  }\n  .chat_header {\n    padding-right: 12px;\n    gap: 6px;\n  }\n  .chat_filters {\n    padding-inline: 12px;\n  }\n  .chat_rail {\n    display: none;\n  }\n}\n\n/* src/client/sidebar/sidebar.module.css */\n.sidebar_top {\n  display: flex;\n  flex-direction: column;\n  flex: 1;\n  min-width: 0;\n  gap: 8px;\n}\n.sidebar_top:not([data-wide]) {\n  align-items: center;\n}\n.sidebar_mode {\n  display: grid;\n  width: 100%;\n}\n.sidebar_mode [role=tab] {\n  padding: 0 8px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.sidebar_below {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n.sidebar_top:not([data-wide]) .sidebar_below {\n  flex-direction: column;\n}\n.sidebar_railMode {\n  max-width: 40px;\n  min-height: 36px;\n  padding: 0 3px;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  border: 0;\n  border-radius: 10px;\n  background: var(--pa-tint);\n  color: var(--pa-ink);\n  font: inherit;\n  font-size: 11px;\n  font-weight: 600;\n  cursor: pointer;\n}\n.sidebar_mark {\n  display: none;\n}\n[data-sidebar-toggle] .sidebar_mark {\n  display: block;\n}\n.sidebar_brand {\n  display: flex;\n  min-width: 0;\n  min-height: 36px;\n  align-items: center;\n  gap: 9px;\n  color: var(--pa-ink);\n  white-space: nowrap;\n  line-height: 1.2;\n}\n.sidebar_brand > span {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n}\n.sidebar_brand b {\n  font-size: 15px;\n  font-weight: 600;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.sidebar_brand small {\n  color: var(--pa-muted);\n  font-size: 12px;\n  font-weight: 400;\n}\n.sidebar_nav {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  flex: 1;\n  min-height: 0;\n  padding: 6px 4px 12px;\n  overflow-y: auto;\n  color: var(--pa-ink);\n}\n.sidebar_nav:not([data-wide]) {\n  align-items: center;\n}\n.sidebar_item {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  box-sizing: border-box;\n  width: 100%;\n  min-height: 40px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: 10px;\n  background: transparent;\n  color: var(--pa-ink);\n  font: inherit;\n  font-size: 14px;\n  text-align: left;\n  cursor: pointer;\n}\n.sidebar_nav:not([data-wide]) .sidebar_item,\n.sidebar_item[data-rail] {\n  width: 36px;\n  min-height: 36px;\n  justify-content: center;\n  padding: 0;\n}\n.sidebar_item[data-small] {\n  min-height: 30px;\n  color: var(--pa-secondary);\n  font-size: 13px;\n}\n.sidebar_item:hover {\n  background: color-mix(in srgb, var(--pa-ink) 6%, var(--pa-panel));\n}\n.sidebar_item[aria-current=page] {\n  background: color-mix(in srgb, var(--pa-ink) 9%, var(--pa-panel));\n  font-weight: 600;\n}\n.sidebar_glyph {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  flex: none;\n  width: 18px;\n  color: var(--pa-secondary);\n}\n.sidebar_label {\n  flex: 1;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.sidebar_badge {\n  flex: none;\n  padding: 0 7px;\n  border-radius: 9px;\n  background: var(--pa-wait-tag);\n  color: var(--pa-wait-ink);\n  font-size: 11px;\n  line-height: 18px;\n}\n.sidebar_heading {\n  margin-top: 14px;\n  padding: 6px 10px;\n  color: var(--pa-secondary);\n  font-size: 13px;\n  font-weight: 600;\n}\n.sidebar_noTasks {\n  padding: 4px 10px;\n  color: var(--pa-muted);\n  font-size: 12px;\n}\n.sidebar_channelBox {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  border: 1px solid var(--pa-border);\n  border-radius: 12px;\n  padding: 10px;\n  margin-top: 14px;\n  background: var(--pa-paper);\n}\n.sidebar_channelBox h2 {\n  margin: 0;\n  color: var(--pa-secondary);\n  font-size: 13px;\n  font-weight: 600;\n}\n:is(.sidebar_item, .sidebar_railMode):focus-visible {\n  outline: 2px solid var(--pa-accent-ink);\n  outline-offset: -2px;\n}\n.sidebar_top[data-wide] {\n  margin-right: 6px;\n}\n\n/* src/client/settings/settings.module.css */\n.settings_section {\n  box-sizing: border-box;\n  width: 100%;\n  max-width: 860px;\n  padding: 18px 20px;\n  border: 1px solid var(--pa-border);\n  border-radius: 16px;\n  background: var(--pa-paper);\n  color: var(--pa-ink);\n}\n.settings_section h2 {\n  margin: 0 0 8px;\n  font-size: 17px;\n  font-weight: 600;\n}\n.settings_form {\n  display: flex;\n  flex-direction: column;\n}\n.settings_form > button {\n  align-self: end;\n  margin-top: 12px;\n}\n.settings_field,\n.settings_avatarSettings {\n  padding: 12px 0;\n  border-top: 1px solid var(--pa-border);\n  font-size: 14px;\n}\n.settings_field {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n}\n.settings_field > :is(span, strong),\n.settings_avatarTitle > strong {\n  font-weight: 500;\n}\n.settings_field > :is(input, textarea) {\n  width: min(100%, 280px);\n}\n.settings_avatarTitle {\n  display: flex;\n  align-items: baseline;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.settings_slotGrid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(126px, 1fr));\n  gap: 8px;\n  margin-top: 12px;\n}\n.settings_avatarSlot {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 8px;\n  padding: 10px;\n  border: 1px solid var(--pa-border);\n  border-radius: 12px;\n  background: var(--pa-panel);\n}\n.settings_avatarSlot > strong {\n  font-size: 13px;\n  font-weight: 600;\n}\n.settings_previews {\n  height: 64px;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.settings_avatarActions,\n.settings_pins,\n.settings_colors,\n.settings_modeFields {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.settings_avatarActions label {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-height: 28px;\n}\n.settings_avatarActions label input {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  opacity: 0;\n  cursor: pointer;\n}\n.settings_avatarActions label:focus-within {\n  outline: 2px solid var(--pa-accent);\n  outline-offset: 2px;\n}\n.settings_pin {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  border-radius: 14px;\n  padding: 4px 7px 4px 9px;\n  background: var(--pa-tint);\n  color: var(--pa-accent-ink);\n  font-size: 12px;\n}\n.settings_pin button {\n  font: inherit;\n  border: 0;\n  padding: 1px 3px;\n  background: transparent;\n  color: inherit;\n  cursor: pointer;\n}\n.settings_pin button:disabled {\n  opacity: .4;\n}\n.settings_swatch,\n.settings_colors input {\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  border: 1px solid var(--pa-border);\n  border-radius: 50%;\n  cursor: pointer;\n}\n.settings_swatch[aria-pressed=true] {\n  outline: 2px solid var(--pa-accent-ink);\n  outline-offset: 2px;\n}\n.settings_colors input {\n  border-radius: 6px;\n  background: var(--pa-paper);\n}\n.settings_modeFields input {\n  width: 120px;\n  max-width: 100%;\n}\n.settings_channelRows {\n  list-style: none;\n  padding: 0;\n  margin: 0;\n}\n.settings_channelRows li {\n  display: grid;\n  gap: 4px;\n  padding: 12px 0;\n  border-top: 1px solid var(--pa-border);\n}\n.settings_channelRows strong {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  font-size: 14px;\n  font-weight: 500;\n}\n.settings_channelRows i {\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: var(--pa-muted);\n}\n.settings_channelRows i[data-online] {\n  background: var(--pa-green);\n}\n.settings_channelRows small {\n  overflow-wrap: anywhere;\n}\n.settings_ownerRow {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px 16px;\n  padding: 10px 0;\n  border-top: 1px solid var(--pa-border);\n}\n.settings_ownerRow > div:first-child {\n  flex: 1 1 132px;\n  display: grid;\n  gap: 3px;\n  min-width: 0;\n}\n.settings_ownerRow > div:last-child {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 8px;\n  min-width: 0;\n  max-width: 100%;\n}\n.settings_ownerRow[data-stacked] > div {\n  flex: 0 0 100%;\n}\n.settings_ownerRow strong {\n  font-size: 14px;\n  font-weight: 500;\n}\n.settings_ownerRow select {\n  width: min(260px, 100%);\n}\n.settings_ownerRow input[type=time] {\n  width: 112px;\n}\n.settings_ownerRow label:has(input[type=checkbox]) {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  max-width: 100%;\n  padding: 6px 9px;\n  border: 1px solid var(--pa-border);\n  border-radius: 9px;\n  font-size: 13px;\n}\n.settings_ownerRow input[type=checkbox] {\n  accent-color: var(--pa-accent);\n}\n.settings_provider {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  padding: 7px 9px;\n  border-radius: 9px;\n  background: var(--pa-panel);\n  font-size: 13px;\n}\n.settings_provider i {\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: var(--pa-good, #2e9e5b);\n}\n.settings_phoneBox {\n  display: grid;\n  gap: 12px;\n  padding: 12px 0 14px;\n  border-top: 1px solid var(--pa-border);\n}\n.settings_phoneHeader {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n}\n.settings_phoneHeader > div {\n  display: grid;\n  gap: 3px;\n}\n.settings_phoneHeader strong {\n  font-size: 14px;\n  font-weight: 600;\n}\n.settings_qrCard {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 16px;\n  padding: 14px;\n  border: 1px solid var(--pa-border);\n  border-radius: 14px;\n  background: var(--pa-panel);\n}\n.settings_qrImageWrap {\n  padding: 8px;\n  border-radius: 12px;\n  background: #fff;\n  border: 1px solid var(--pa-border);\n  line-height: 0;\n}\n.settings_qrImage {\n  display: block;\n  width: 196px;\n  height: 196px;\n  image-rendering: pixelated;\n}\n.settings_qrMeta {\n  flex: 1 1 220px;\n  display: grid;\n  gap: 8px;\n  min-width: 0;\n}\n.settings_qrMeta p {\n  margin: 0;\n  font-size: 13px;\n  line-height: 1.5;\n}\n.settings_qrCodeRow {\n  display: flex;\n  align-items: baseline;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.settings_qrCodeText {\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    monospace;\n  font-size: 18px;\n  letter-spacing: .08em;\n}\n.settings_qrLanSelect {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.settings_qrActions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.settings_deviceRows {\n  list-style: none;\n  padding: 0;\n  margin: 0;\n  display: grid;\n  gap: 6px;\n}\n.settings_deviceRows li {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 8px 10px;\n  border-radius: 10px;\n  background: var(--pa-panel);\n}\n.settings_deviceRows strong {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  font-size: 13px;\n  font-weight: 500;\n}\n.settings_deviceRows i {\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: var(--pa-muted);\n}\n.settings_deviceRows i[data-online] {\n  background: var(--pa-green);\n}\n.settings_remoteHint {\n  margin: 8px 0 0;\n  font-size: 13px;\n  color: var(--pa-green, #2e9e5b);\n}\n.settings_remoteMetrics {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));\n  gap: 8px;\n  padding: 12px 0;\n  border-top: 1px solid var(--pa-border);\n}\n.settings_remoteStat {\n  display: grid;\n  gap: 4px;\n  padding: 10px 12px;\n  border: 1px solid var(--pa-border);\n  border-radius: 12px;\n  background: var(--pa-panel);\n}\n.settings_remoteStat strong {\n  font-size: 18px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n}\n.settings_remoteTags {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n.settings_tokenControls {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-wrap: wrap;\n}\n.settings_tokenControls input {\n  width: min(100%, 220px);\n}\n\n/* src/client/pa.css */\n:root {\n  --pa-accent: #4655D4;\n  --pa-font:\n    Inter,\n    \"PingFang SC\",\n    \"Noto Sans SC\",\n    \"Microsoft YaHei\",\n    system-ui,\n    sans-serif;\n  --pa-paper: light-dark(#FFFFFF, #202124);\n  --pa-panel: light-dark(#F6F6F4, #17181A);\n  --pa-ink: light-dark(#1C1D1F, #F0F0F1);\n  --pa-secondary: light-dark(#5B5F66, #C0C2C9);\n  --pa-muted: light-dark(#6B6F76, #A9ADB6);\n  --pa-border: light-dark(#E7E7E4, #36383D);\n  --pa-control-border: light-dark(#DADAD5, #44464B);\n  --pa-accent-ink: light-dark(color-mix(in srgb, var(--pa-accent), #111 22%), color-mix(in srgb, var(--pa-accent), #FFF 60%));\n  --pa-tint: color-mix(in srgb, var(--pa-accent) 8%, var(--pa-paper));\n  --pa-green: light-dark(#2E9E5B, #62C387);\n  --pa-danger: light-dark(#A3361B, #FF9B86);\n  --pa-wait-border: light-dark(#F1D9B5, #634A2F);\n  --pa-wait-panel: light-dark(#FFFBF4, #2C241C);\n  --pa-wait-tag: light-dark(#F7E3C4, #514028);\n  --pa-wait-ink: light-dark(#7A420C, #FFD39C);\n}\n[data-pa-avatar] {\n  display: block;\n  flex: none;\n  image-rendering: pixelated;\n  object-fit: contain;\n}\n.pa-btn,\n.pa-mini,\n.pa-link,\n.pa-field,\n.pa-segment button {\n  box-sizing: border-box;\n  font: inherit;\n}\n.pa-btn,\n.pa-mini {\n  min-height: 36px;\n  padding: 0 14px;\n  border: 1px solid var(--pa-control-border);\n  border-radius: 9px;\n  background: var(--pa-paper);\n  color: var(--pa-ink);\n  font-size: 13px;\n  cursor: pointer;\n}\na.pa-btn {\n  display: inline-flex;\n  align-items: center;\n  text-decoration: none;\n}\n.pa-mini {\n  min-width: 28px;\n  min-height: 28px;\n  padding: 0 8px;\n  border-radius: 7px;\n  border-color: var(--pa-border);\n  color: var(--pa-secondary);\n  font-size: 12px;\n}\n.pa-btn[data-primary] {\n  background: var(--pa-ink);\n  color: var(--pa-paper);\n  border-color: var(--pa-ink);\n}\n:is(.pa-btn:not([data-primary]), .pa-mini):hover:not(:disabled) {\n  background: var(--pa-panel);\n}\n:is(.pa-btn, .pa-mini, .pa-segment button):disabled {\n  opacity: .5;\n  cursor: default;\n}\n.pa-link {\n  align-self: start;\n  border: 0;\n  background: none;\n  padding: 0;\n  color: var(--pa-accent-ink);\n  font-size: 13px;\n  cursor: pointer;\n}\n.pa-link:hover {\n  text-decoration: underline;\n}\n.pa-meta {\n  font-size: 12px;\n  color: var(--pa-muted);\n  font-variant-numeric: tabular-nums;\n}\n.pa-error {\n  margin: 0 0 6px;\n  color: var(--pa-danger);\n  font-size: 13px;\n}\n.pa-field {\n  max-width: 100%;\n  min-height: 36px;\n  padding: 6px 10px;\n  border: 1px solid var(--pa-control-border);\n  border-radius: 9px;\n  background: var(--pa-paper);\n  color: var(--pa-ink);\n  font-size: 14px;\n}\n.pa-segment {\n  margin: 0;\n  min-width: 0;\n  border: 0;\n  display: inline-flex;\n  padding: 3px;\n  background: var(--pa-panel);\n  border-radius: 10px;\n}\n.pa-segment button {\n  min-height: 26px;\n  padding: 0 8px;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n  color: var(--pa-secondary);\n  font-size: 13px;\n  cursor: pointer;\n}\n.pa-segment button[aria-pressed=true] {\n  background: var(--pa-paper);\n  color: var(--pa-ink);\n  font-weight: 600;\n  box-shadow: 0 1px 2px #0002;\n}\n:is(.pa-btn, .pa-mini, .pa-link, .pa-field, .pa-segment button):focus-visible {\n  outline: 2px solid var(--pa-accent-ink);\n  outline-offset: 2px;\n}\n:root[data-pa-ui=pa] {\n  --dsw-alias-state-business-primary: var(--pa-accent-ink);\n  --dsw-focus-ring-color: var(--pa-accent-ink);\n}\n:root[data-pa-ui=pa] nav:has(+ * > [data-slot=\"sidebar.workspaces\"]) {\n  display: none;\n}\n:root[data-pa-ui=pa] button:has([data-slot=\"sidebar.brand.name\"]) {\n  visibility: hidden;\n  pointer-events: none;\n}\n:root[data-pa-ui=pa] button:has([data-slot=\"sidebar.brand.name\"]) > * {\n  visibility: visible;\n}\n:root[data-pa-ui=pa] [data-slot=sidebar] {\n  --dsw-specific-sidebar-fill: var(--pa-panel);\n}\n:root[data-pa-ui=pa] [data-slot=\"sidebar.brand.mark\"]:not([data-sidebar-toggle] *) {\n  display: none;\n}\n:root[data-pa-ui=pa] [data-slot=sidebar] :is(:has(> [data-slot=\"sidebar.brand.name\"]), :has(> * > [data-slot=\"sidebar.brand.name\"])) {\n  height: auto;\n  min-height: 36px;\n}\n@media (width < 760px) {\n  :root[data-pa-ui=pa]:has(:is([data-pa-board], [data-pa-events])) :is(body, #root) {\n    height: auto;\n  }\n  :root[data-pa-ui=pa] [data-slot=root] > :has(> [data-shell-bottom]):has(:is([data-pa-board], [data-pa-events])) {\n    height: auto;\n    min-height: 100dvh;\n    overflow: visible;\n  }\n  :root[data-pa-ui=pa] [data-global-panel]:has([data-pa-page]) {\n    padding-top: 0;\n  }\n  :root[data-pa-ui=pa] [data-slot=root] > * > :has(> [data-global-panel] [data-pa-page]) {\n    overflow: visible;\n  }\n}\n@media (width >= 760px) {\n  :root[data-pa-ui=pa] [data-slot=root] > :has(> [data-shell-bottom]) {\n    height: 100dvh;\n    overflow: hidden;\n  }\n  :root[data-pa-ui=pa] [data-sidebar-scrollport] {\n    overscroll-behavior-y: contain;\n  }\n}\n:root[data-pa-ui=pa] [data-chat-flow-kind=pa-say] {\n  --dsh-chat-flow-gap: 10px;\n}\n:root[data-pa-ui=pa] [data-chat-flow-kind=turn-process] {\n  --dsh-chat-flow-gap: 10px;\n}\n:root[data-pa-ui=pa] [data-chat-flow-kind=turn-process] + * {\n  --dsh-chat-flow-gap: 6px;\n}\n:root[data-pa-ui=pa] [data-chat-flow-kind=user],\n:root[data-pa-ui=pa] [data-chat-flow-kind=steering] {\n  --dsh-chat-flow-gap: 16px;\n}\n:root[data-pa-ui=pa] [data-composer-dock] {\n  visibility: hidden;\n  height: 12px;\n  min-height: 0;\n  overflow: hidden;\n  padding-block: 0;\n}\n:root[data-pa-ui=pa] [data-dockkit-add-tab] {\n  display: none;\n}\n@media (width < 760px) {\n  :root[data-pa-ui=pa]:not([data-windows-titlebar]):not([data-platform=darwin]) body > :has(> [data-shortcut-modal=settings]) {\n    position: fixed;\n    inset: 0;\n    height: 100dvh;\n  }\n}\n";{let s=document.querySelector("style[data-pa-ui]");if(!s){s=document.createElement("style");s.setAttribute("data-pa-ui","");document.head.append(s)}s.textContent=__css}
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: !0 });
}, __copyProps = (to, from, except, desc) => {
  if (from && typeof from == "object" || typeof from == "function")
    for (let key of __getOwnPropNames(from))
      !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: !0 }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  ModelRow: () => ModelRow,
  SettingRow: () => SettingRow,
  apply: () => apply,
  attentionRowsSlot: () => attentionRowsSlot,
  inject: () => inject,
  installOwnerSections: () => installOwnerSections,
  modelRowsSlot: () => modelRowsSlot,
  name: () => name,
  ownerRows: () => ownerRows,
  useOwnerForm: () => useOwnerForm
});
module.exports = __toCommonJS(index_exports);

// src/shared/identity.ts
var AVATAR_SLOTS = ["idle", "busy", "waiting"], DEFAULT_BOARD = { desktop: [], phone: { order: "auto", pins: [] } }, DEFAULT_PREFERENCES = {
  agentName: "猫猫",
  userTitle: "",
  modeNames: { assistant: "助理", work: "Work" },
  accent: "#4655D4",
  board: DEFAULT_BOARD,
  persona: ""
}, DEFAULT_IDENTITY = { ...DEFAULT_PREFERENCES, avatars: {} }, PA_SETTINGS_ID = "pa-ui", ACCENT_PATTERN = /^#[\da-f]{6}$/i;

// src/client/required.ts
function fail(message) {
  throw new Error(message);
}

// src/client/board/BoardPage.tsx
var import_react6 = require("react");

// src/shared/time.ts
var cache = /* @__PURE__ */ new Map();
function formatter(timeZone) {
  let f = cache.get(timeZone);
  return f || (f = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }), cache.set(timeZone, f)), f;
}
function zoned(ms, timeZone) {
  let p = {};
  for (let { type, value } of formatter(timeZone).formatToParts(ms)) p[type] = value;
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second) };
}
var dateOf = (ms, timeZone) => zoned(ms, timeZone).date;
function zonedMs(date, time2, timeZone) {
  let guess = Date.parse(`${date}T${time2.length === 5 ? `${time2}:00` : time2}Z`), ms = guess;
  for (let i = 0; i < 2; i++) {
    let z = zoned(ms, timeZone), shown = Date.parse(`${z.date}T${pad(z.hour)}:${pad(z.minute)}:${pad(z.second)}Z`);
    ms += guess - shown;
  }
  return ms;
}
function pad(n) {
  return String(n).padStart(2, "0");
}
function addDays(date, days) {
  let d = /* @__PURE__ */ new Date(`${date}T00:00:00Z`);
  return d.setUTCDate(d.getUTCDate() + days), d.toISOString().slice(0, 10);
}
function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
}
function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
function zonedIso(date, time2, timeZone) {
  let ms = zonedMs(date, time2, timeZone), offset = Math.round((Date.parse(`${date}T${time2}:00Z`) - ms) / 6e4), sign = offset < 0 ? "-" : "+", abs = Math.abs(offset);
  return `${date}T${time2}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
function weekStart(date) {
  return addDays(date, -(((/* @__PURE__ */ new Date(date + "T00:00:00Z")).getUTCDay() + 6) % 7));
}

// src/client/settings/form.ts
var import_react = require("react");
function useForm(form) {
  let subscribe2 = (0, import_react.useCallback)((listener) => form.subscribe(listener), [form]), snapshot = (0, import_react.useCallback)(() => form.getSnapshot(), [form]);
  return (0, import_react.useSyncExternalStore)(subscribe2, snapshot);
}

// src/client/today/Editor.tsx
var import_react2 = require("react"), import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/today/timeline.ts
var POINT_MS = 30 * 6e4;
function planDay(events, date, timeZone, now) {
  let dayStart = zonedMs(date, "00:00", timeZone), dayEnd = zonedMs(addDays(date, 1), "00:00", timeZone), allDay = [], slots2 = [];
  for (let event of events) {
    if (event.allDay || isDate(event.start)) {
      allDay.push(event);
      continue;
    }
    let startMs = Date.parse(event.start);
    if (Number.isNaN(startMs)) continue;
    let parsed2 = event.end ? Date.parse(event.end) : NaN, endMs = Number.isNaN(parsed2) || parsed2 <= startMs ? startMs + POINT_MS : parsed2;
    slots2.push({ event, startMs, endMs, state: "later", fromBefore: startMs < dayStart, toAfter: endMs > dayEnd, clash: !1 });
  }
  slots2.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  for (let i = 0; i < slots2.length; i++) for (let j = i + 1; j < slots2.length; j++) {
    let a = slots2[i] ?? fail("Expected slots"), b = slots2[j] ?? fail("Expected slots");
    a.event.end && b.event.end && b.startMs < a.endMs && (a.clash = b.clash = !0);
  }
  let isToday = now >= dayStart && now < dayEnd, current = [], next = null;
  for (let slot of slots2)
    slot.endMs <= now ? slot.state = "past" : slot.startMs <= now ? (slot.state = "now", current.push(slot)) : isToday && !next && (slot.state = "next", next = slot);
  let index = slots2.findIndex((s) => s.startMs > now);
  return { allDay, slots: slots2, nowIndex: isToday ? index < 0 ? slots2.length : index : null, current: isToday ? current : [], next };
}
function clock(ms, timeZone) {
  let z = zoned(ms, timeZone);
  return `${pad(z.hour)}:${pad(z.minute)}`;
}
var WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"], weekday = (date) => WEEK[(/* @__PURE__ */ new Date(`${date}T00:00:00Z`)).getUTCDay()] ?? fail("Expected WEEK");
function dayTitle(date, today) {
  let diff = daysBetween(today, date);
  return diff === 0 ? "今天" : diff === 1 ? "明天" : diff === 2 ? "后天" : diff === -1 ? "昨天" : diff === -2 ? "前天" : shortDate(date, today);
}
function shortDate(date, today) {
  let [y, m, d] = date.split("-").map(Number);
  return `${y === Number(today.slice(0, 4)) ? "" : `${y}年`}${m}月${d}日`;
}
function duration(ms) {
  let min = Math.max(1, Math.round(ms / 6e4));
  if (min < 60) return `${min} 分钟`;
  let h = Math.floor(min / 60), m = min % 60;
  return h >= 24 ? `${Math.floor(h / 24)} 天` : m === 0 ? `${h} 小时` : `${h} 小时 ${m} 分`;
}
function headline(plan, now, hasAgenda) {
  if (!hasAgenda) return "";
  if (plan.current.length > 0) {
    let slot = plan.current[0] ?? fail("Expected plan.current"), left = slot.event.end ? `，还有 ${duration(slot.endMs - now)}` : "";
    return `正在：${slot.event.title}${left}`;
  }
  return plan.next ? `下一件：${plan.next.event.title}，${duration(plan.next.startMs - now)}后` : plan.slots.length > 0 ? "今天的日程都过完了" : "今天没有安排";
}
function dueView(due, timeZone, now) {
  if (!due) return null;
  let today = dateOf(now, timeZone);
  if (isDate(due)) {
    let diff = daysBetween(today, due);
    return diff < 0 ? { text: diff === -1 ? "昨天到期" : `逾期 ${-diff} 天`, tone: "overdue" } : { text: dayTitle(due, today), tone: diff === 0 ? "today" : "normal" };
  }
  let ms = Date.parse(due);
  if (Number.isNaN(ms)) return null;
  let date = dateOf(ms, timeZone), time2 = clock(ms, timeZone), text = date === today ? `今天 ${time2}` : `${dayTitle(date, today)} ${time2}`;
  return ms < now ? { text: date === today ? `${time2} 已过` : `逾期 ${Math.max(1, daysBetween(date, today))} 天`, tone: "overdue" } : { text, tone: date === today ? "today" : "normal" };
}
var dueMs = (todo, timeZone) => {
  if (!todo.due) return 1 / 0;
  let ms = isDate(todo.due) ? zonedMs(addDays(todo.due, 1), "00:00", timeZone) - 1 : Date.parse(todo.due);
  return Number.isNaN(ms) ? 1 / 0 : ms;
};
function splitTodos(todos, timeZone, now) {
  let today = dateOf(now, timeZone), open = todos.filter((t) => !t.done).sort((a, b) => dueMs(a, timeZone) - dueMs(b, timeZone) || a.createdAt.localeCompare(b.createdAt)), done = todos.filter((t) => t.done && t.doneAt !== void 0 && dateOf(Date.parse(t.doneAt), timeZone) === today).sort((a, b) => b.doneAt.localeCompare(a.doneAt));
  return { open, done };
}
var STATUS = {
  working: { text: "进行中", tone: "active" },
  active: { text: "进行中", tone: "active" },
  running: { text: "进行中", tone: "active" },
  open: { text: "进行中", tone: "active" },
  "in-progress": { text: "进行中", tone: "active" },
  in_progress: { text: "进行中", tone: "active" },
  waiting: { text: "等待中", tone: "wait" },
  "waiting-user": { text: "等你", tone: "wait" },
  waiting_user: { text: "等你", tone: "wait" },
  "waiting-external": { text: "等对方", tone: "wait" },
  scheduled: { text: "已安排", tone: "wait" },
  paused: { text: "搁置", tone: "wait" },
  blocked: { text: "卡住了", tone: "bad" },
  failed: { text: "出错", tone: "bad" },
  stuck: { text: "卡住了", tone: "bad" },
  done: { text: "完成", tone: "done" },
  closed: { text: "完成", tone: "done" },
  cancelled: { text: "已取消", tone: "done" },
  canceled: { text: "已取消", tone: "done" }
};
function cardStatus(card) {
  let text = card.status.trim();
  return STATUS[text] ?? { text: text || "进行中", tone: /卡|失败|出错|异常/.test(text) ? "bad" : /等|待|搁|暂停/.test(text) ? "wait" : /完成|办好|结束|取消|关闭/.test(text) ? "done" : "active" };
}
function whenText(iso, timeZone, now) {
  if (isDate(iso)) return dayTitle(iso, dateOf(now, timeZone));
  let ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  let today = dateOf(now, timeZone), date = dateOf(ms, timeZone);
  return date === today ? `今天 ${clock(ms, timeZone)}` : `${dayTitle(date, today)} ${clock(ms, timeZone)}`;
}
function greeting(now, timeZone) {
  let { hour } = zoned(now, timeZone);
  return hour < 5 ? "夜深了" : hour < 11 ? "早上好" : hour < 13 ? "中午好" : hour < 18 ? "下午好" : "晚上好";
}
var EVERY = { day: "每天", weekday: "每个工作日", week: "每周", month: "每月", year: "每年" }, repeatText = (repeat) => EVERY[repeat.every] ?? "定期";

// src/client/today/today.module.css
var today_default = {
  dialog: "today_dialog",
  form: "today_form",
  fields: "today_fields",
  field: "today_field",
  textarea: "today_textarea",
  hint: "today_hint",
  formError: "today_formError",
  dialogFooter: "today_dialogFooter",
  grow: "today_grow",
  danger: "today_danger"
};

// src/client/today/Editor.tsx
var import_jsx_runtime = require("react/jsx-runtime");
function Field({ label, children }) {
  let id = (0, import_react2.useId)();
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: today_default.field, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: id, children: label }),
    children(id)
  ] });
}
function useSubmit(submit, onClose) {
  let [busy, setBusy] = (0, import_react2.useState)(!1), [error, setError] = (0, import_react2.useState)();
  return { busy, error, setError, run: (action) => {
    setBusy(!0), setError(void 0), submit(action).then(onClose, (e) => {
      setError(e instanceof Error ? e.message : String(e)), setBusy(!1);
    });
  } };
}
function Shell({ title, busy, error, remove, onClose, onSubmit, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    import_dsh_client_ui_primitives.Modal,
    {
      open: !0,
      title,
      closeLabel: "关闭",
      onClose,
      className: today_default.dialog,
      footer: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: today_default.dialogFooter, children: [
        remove,
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: today_default.grow }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", onClick: onClose, children: "取消" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "primary", disabled: busy, onClick: onSubmit, children: "保存" })
      ] }),
      children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { className: today_default.form, onSubmit: (e) => {
        e.preventDefault(), onSubmit();
      }, children: [
        children,
        error !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: today_default.formError, role: "alert", children: error }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", hidden: !0 })
      ] })
    }
  );
}
var clockOf = (iso, timeZone) => {
  if (!iso || isDate(iso)) return "";
  let z = zoned(Date.parse(iso), timeZone);
  return `${pad(z.hour)}:${pad(z.minute)}`;
};
function defaultStart(date, timeZone) {
  let z = zoned(Date.now(), timeZone);
  return z.date === date && z.hour < 23 ? `${pad(z.hour + 1)}:00` : "09:00";
}
function EventEditor({ event, date, timeZone, agentName, submit, remove, onClose }) {
  let allDay0 = event ? event.allDay === !0 || isDate(event.start) : !1, start0 = event ? allDay0 ? "" : clockOf(event.start, timeZone) : defaultStart(date, timeZone), endDate0 = event?.end && !allDay0 ? dateOf(Date.parse(event.end), timeZone) : "", [title, setTitle] = (0, import_react2.useState)(event?.title ?? ""), [day, setDay] = (0, import_react2.useState)(event ? allDay0 ? event.start : dateOf(Date.parse(event.start), timeZone) : date), [allDay, setAllDay] = (0, import_react2.useState)(allDay0), [start, setStart] = (0, import_react2.useState)(start0), [end, setEnd] = (0, import_react2.useState)(event ? allDay0 ? "" : clockOf(event.end, timeZone) : ""), [location, setLocation] = (0, import_react2.useState)(event?.location ?? ""), [notes, setNotes] = (0, import_react2.useState)(event?.notes ?? ""), { busy, error, setError, run } = useSubmit(submit, onClose), repeating = event?.repeat !== void 0;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    Shell,
    {
      title: event ? "日程" : "新日程",
      busy,
      error,
      onClose,
      onSubmit: () => {
        if (!title.trim()) {
          setError("写个标题");
          return;
        }
        if (!repeating && !day) {
          setError("选个日期");
          return;
        }
        if (!repeating && !allDay && !start) {
          setError("选个开始时间");
          return;
        }
        let range = () => {
          if (allDay) return { start: day, end: null };
          let endDay = event && endDate0 && end === clockOf(event?.end, timeZone) && day === dateOf(Date.parse(event.start), timeZone) ? endDate0 : end && end <= start ? addDays(day, 1) : day;
          return { start: zonedIso(day, start, timeZone), end: end ? zonedIso(endDay, end, timeZone) : null };
        };
        if (!event) {
          let r = range();
          run({ op: "event.add", event: {
            title: title.trim(),
            start: r.start,
            ...r.end ? { end: r.end } : {},
            ...allDay ? { allDay: !0 } : {},
            ...location.trim() ? { location: location.trim() } : {},
            ...notes.trim() ? { notes: notes.trim() } : {}
          } });
          return;
        }
        let patch = {};
        title.trim() !== event.title && (patch.title = title.trim()), location.trim() !== (event.location ?? "") && (patch.location = location.trim() || null), notes.trim() !== (event.notes ?? "") && (patch.notes = notes.trim() || null);
        let timeChanged = allDay !== allDay0 || start !== start0 || end !== (allDay0 ? "" : clockOf(event.end, timeZone)) || day !== (allDay0 ? event.start : dateOf(Date.parse(event.start), timeZone));
        if (!repeating && timeChanged) {
          let r = range();
          patch.start = r.start, patch.end = r.end, allDay !== allDay0 && (patch.allDay = allDay);
        }
        if (Object.keys(patch).length === 0) {
          onClose();
          return;
        }
        run({ op: "event.update", id: event.id, patch });
      },
      remove: event && (repeating ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "ghost", className: today_default.danger, disabled: busy, onClick: () => {
          remove(event, !0);
        }, children: "删这一次" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "ghost", className: today_default.danger, disabled: busy, onClick: () => {
          remove(event, !1);
        }, children: "删整组" })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "ghost", className: today_default.danger, disabled: busy, onClick: () => {
        remove(event, !1);
      }, children: "删除" })),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "标题", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, "data-modal-autofocus": !0, value: title, onChange: (e) => {
          setTitle(e.target.value);
        } }) }),
        event?.repeat ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { className: today_default.hint, children: [
          repeatText(event.repeat),
          "重复。标题、地点、备注会改整组；要改时间，直接跟",
          agentName,
          "说。"
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: today_default.fields, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "日期", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, type: "date", value: day, onChange: (e) => {
              setDay(e.target.value);
            } }) }),
            !allDay && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "开始", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, type: "time", value: start, onChange: (e) => {
                setStart(e.target.value);
              } }) }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "结束", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, type: "time", value: end, onChange: (e) => {
                setEnd(e.target.value);
              } }) })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Checkbox, { checked: allDay, onChange: setAllDay, label: "全天" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "地点", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, value: location, onChange: (e) => {
          setLocation(e.target.value);
        } }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "备注", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { id, className: today_default.textarea, rows: 3, value: notes, onChange: (e) => {
          setNotes(e.target.value);
        } }) })
      ]
    }
  );
}
function TodoEditor({ todo, timeZone, submit, remove, onClose }) {
  let day0 = todo.due ? isDate(todo.due) ? todo.due : dateOf(Date.parse(todo.due), timeZone) : "", time0 = clockOf(todo.due, timeZone), [title, setTitle] = (0, import_react2.useState)(todo.title), [day, setDay] = (0, import_react2.useState)(day0), [time2, setTime] = (0, import_react2.useState)(time0), [notes, setNotes] = (0, import_react2.useState)(todo.notes ?? ""), { busy, error, setError, run } = useSubmit(submit, onClose);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    Shell,
    {
      title: "待办",
      busy,
      error,
      onClose,
      onSubmit: () => {
        if (!title.trim()) {
          setError("写个标题");
          return;
        }
        let patch = {};
        if (title.trim() !== todo.title && (patch.title = title.trim()), notes.trim() !== (todo.notes ?? "") && (patch.notes = notes.trim() || null), (day !== day0 || time2 !== time0) && (patch.due = day ? time2 ? zonedIso(day, time2, timeZone) : day : null), Object.keys(patch).length === 0) {
          onClose();
          return;
        }
        run({ op: "todo.update", id: todo.id, patch });
      },
      remove: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Button, { variant: "ghost", className: today_default.danger, disabled: busy, onClick: () => {
        remove(todo);
      }, children: "删除" }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "标题", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, "data-modal-autofocus": !0, value: title, onChange: (e) => {
          setTitle(e.target.value);
        } }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: today_default.fields, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "到期", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, type: "date", value: day, onChange: (e) => {
            setDay(e.target.value);
          } }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "时间", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.Input, { id, type: "time", value: time2, disabled: !day, onChange: (e) => {
            setTime(e.target.value);
          } }) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, { label: "备注", children: (id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", { id, className: today_default.textarea, rows: 3, value: notes, onChange: (e) => {
          setNotes(e.target.value);
        } }) })
      ]
    }
  );
}

// src/client/today/useDay.ts
var import_react3 = require("react");

// src/client/api.ts
async function call(path, init) {
  let response;
  try {
    response = await fetch(path, { credentials: "same-origin", ...init });
  } catch {
    throw new Error("连不上 DSH");
  }
  if (response.ok) return await response.json();
  if (response.status === 401) throw new Error("登录过期了，请用启动时打印的地址重新打开");
  let body = await response.json().catch(() => null);
  throw new Error(body?.error ?? `请求失败（${response.status}）`);
}
var bootstrap = () => call("/pa-ui/bootstrap"), readDay = (date) => call(`/pa-ui/day${date ? `?date=${date}` : ""}`), readAgenda = (from, to) => call(`/pa-ui/agenda?from=${from}&to=${to}`), readCard = (id, signal) => call("/pa-ui/card?" + new URLSearchParams({ id }), { signal }), readCardMail = (card, ref, offset = 0, signal, message) => call("/pa-ui/card-mail?" + new URLSearchParams({ card, ref, offset: String(offset), ...message ? { message } : {} }), { signal }), readCardSource = (card, ref, signal) => call("/pa-ui/card-source?" + new URLSearchParams({ card, ref }), { signal }), readSurfacing = (callId, signal) => call("/pa-ui/surfacing?" + new URLSearchParams({ call: callId }), { signal }), browserStatus = (signal) => call("/pa-ui/browser/status", { signal }), browserControl = (action) => call("/pa-ui/browser/control", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }), updateAvatar = (slot, file) => call(`/pa-ui/avatar?slot=${slot}`, { method: file ? "POST" : "DELETE", body: file }), act = (action) => call("/pa-ui/action", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action) }), readVoice = () => call("/pa-ui/voice"), launchVoice = () => call("/pa-ui/voice/launch", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }), updateVoiceHotword = (action, word) => call("/pa-ui/voice/hotwords", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, word }) }), readRemoteStatus = () => call("/pa-ui/remote"), updateRemoteConfig = (patch) => call("/pa-ui/remote/config", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) }), createRemotePair = (lanUrl) => call("/pa-ui/remote/pair", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(lanUrl ? { lanUrl } : {}) }), revokeRemoteDevice = (deviceId) => call("/pa-ui/remote/devices/revoke", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ deviceId }) }), revokeRemoteBrowserLease = (opts) => call("/pa-ui/remote/browser/lease", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify(opts) }), remoteRtcOffer = (payload) => call("/pa-ui/remote/rtc/offer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
var remoteRtcClose = (sessionId) => call("/pa-ui/remote/rtc/session", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId }) }), source, listeners = /* @__PURE__ */ new Set();
function watch(listener) {
  if (listeners.add(listener), !source) {
    source = new EventSource("/pa-ui/events");
    let opened = !1;
    source.addEventListener("open", () => {
      if (opened) for (let entry of listeners) entry.change?.();
      opened = !0;
    }), source.addEventListener("change", () => {
      for (let entry of listeners) entry.change?.();
    }), source.addEventListener("identity", (event) => {
      let identity = JSON.parse(event.data);
      for (let entry of listeners) entry.identity?.(identity);
    });
  }
  return () => {
    listeners.delete(listener), listeners.size || (source?.close(), source = void 0);
  };
}
var watchDay = (change) => watch({ change }), watchIdentity = (identity) => watch({ identity });

// src/client/ui/sources.ts
var NAMES = {
  calendar: "日程",
  agenda: "日程",
  "pa-agenda": "日程",
  reminder: "提醒",
  schedule: "定时任务",
  mail: "邮件",
  email: "邮件",
  "pa-mail": "邮件",
  rss: "RSS 订阅",
  browser: "浏览器",
  "pa-browser": "浏览器",
  web: "网页",
  voice: "语音",
  feishu: "飞书",
  lark: "飞书",
  telegram: "Telegram",
  discord: "Discord",
  whatsapp: "WhatsApp",
  imessage: "iMessage",
  wechat: "微信",
  weixin: "微信",
  wecom: "企业微信",
  qq: "QQ",
  slack: "Slack",
  sms: "短信",
  "pa-shell": "定时任务",
  "pa-sense": "信息",
  用户: "你",
  user: "你",
  system: "系统",
  webhook: "外部通知"
}, dynamicLabels = {};
function setSourceLabels(labels) {
  if (!labels) return;
  let next = {};
  for (let [key, value] of Object.entries(labels)) {
    let id = key.trim().toLowerCase(), label = value.trim();
    id && label && (next[id] = label);
  }
  dynamicLabels = next;
}
function lookup(key) {
  if (Object.hasOwn(NAMES, key)) return NAMES[key];
  if (Object.hasOwn(dynamicLabels, key)) return dynamicLabels[key];
}
function sourceName(id, agentName) {
  let parts = id.toLowerCase().split(/[:/]/), root = parts[0] ?? "";
  return root === "pa" || root === "main" || root === "主pa" || root === "主 pa" ? agentName : root === "pa-sense" && parts[1] ? lookup(parts[1]) ?? NAMES["pa-sense"] ?? "信息" : lookup(root) ?? id;
}
var channelLabel = (id) => sourceName(id, id);

// src/client/today/useDay.ts
var POLL_MS = 6e4;
function useDay(date) {
  let [data, setData] = (0, import_react3.useState)(null), [error, setError] = (0, import_react3.useState)(null), [loading, setLoading] = (0, import_react3.useState)(!0), [now, setNow] = (0, import_react3.useState)(Date.now), ticket = (0, import_react3.useRef)(0), writes = (0, import_react3.useRef)(0), currentDate = (0, import_react3.useRef)(date), load2 = (0, import_react3.useCallback)(async () => {
    let mine = ++ticket.current, requested = currentDate.current;
    try {
      let next = await readDay(requested);
      if (mine !== ticket.current || requested !== currentDate.current || writes.current > 0) return;
      next.sources && setSourceLabels(Object.fromEntries(next.sources.map((source3) => [source3.id, source3.label]))), setData(next), setError(null);
    } catch (e) {
      if (mine !== ticket.current || requested !== currentDate.current) return;
      setError(e instanceof Error ? e.message : String(e));
    }
    setNow(Date.now()), setLoading(!1);
  }, []);
  (0, import_react3.useEffect)(() => {
    currentDate.current = date, setLoading(!0), load2();
    let refresh = () => {
      load2();
    }, stop = watchDay(refresh), timer = setInterval(refresh, POLL_MS), visible = () => {
      document.visibilityState === "visible" && refresh();
    };
    return document.addEventListener("visibilitychange", visible), () => {
      ticket.current++, stop(), clearInterval(timer), document.removeEventListener("visibilitychange", visible);
    };
  }, [date, load2]);
  let apply2 = (0, import_react3.useCallback)(async (action, optimistic) => {
    writes.current++, optimistic && setData((current) => current && optimistic(current));
    try {
      await act(action);
    } finally {
      writes.current--, await load2();
    }
  }, [load2]);
  return { data, error, loading, now, reload: () => {
    load2();
  }, apply: apply2 };
}

// src/client/ui/icons.tsx
var import_jsx_runtime2 = require("react/jsx-runtime"), Svg = ({ size, children }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { "aria-hidden": "true", width: size, height: size, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.2", strokeLinecap: "round", strokeLinejoin: "round", children }), ChatIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M8 2.1c3.5 0 6.2 2.4 6.2 5.5S11.5 13.1 8 13.1c-.8 0-1.5-.1-2.2-.3-.9.6-2 1-3.2 1 .4-.8.6-1.6.6-2.4A5.1 5.1 0 0 1 1.8 7.6c0-3.1 2.7-5.5 6.2-5.5Z" }) }), BoardIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(Svg, { size, children: [
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "2", y: "2", width: "5", height: "5", rx: "1" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "9", y: "2", width: "5", height: "5", rx: "1" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "2", y: "9", width: "5", height: "5", rx: "1" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "9", y: "9", width: "5", height: "5", rx: "1" })
] }), ThingsIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(Svg, { size, children: [
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "2.5", y: "2.5", width: "11", height: "11", rx: "2" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5.5 5.5h5m-5 2.5h5m-5 2.5h3" })
] }), PaletteIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(Svg, { size, children: [
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M8 2a6 6 0 1 0 0 12c1 0 1.5-.7 1.2-1.5-.5-1.2-.1-1.8 1.1-1.8h1.2A2.5 2.5 0 0 0 14 8c0-3.3-2.7-6-6-6Z" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5 6.5h.01M8 4.5h.01m3 2h.01M4.5 9.5h.01", strokeWidth: "1.8" })
] }), ChannelIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5 4v4m6-4v4M3.5 8h9m-8 0v1.5a3.5 3.5 0 0 0 7 0V8M8 13v2" }) }), RolesIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(Svg, { size, children: [
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "6", y: "1.5", width: "4", height: "4", rx: ".8" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M8 5.5v2.7M3.5 10.5V8.2h9v2.3" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "1.5", y: "10.5", width: "4", height: "4", rx: ".8" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "10.5", y: "10.5", width: "4", height: "4", rx: ".8" })
] }), AttentionIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M2.5 11h11l-1.1-1.3V6.5a4.4 4.4 0 0 0-8.8 0v3.2L2.5 11Zm3.8 2.2a1.8 1.8 0 0 0 3.4 0" }) }), OpenNewIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M8.5 3H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7.5M10 2.5h3.5V6M13.5 2.5 7.6 8.4" }) }), PointerIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "m3 2 4.4 12 1.8-4.7L14 7.6 3 2Z" }) }), PauseIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M6 3.5v9m4-9v9", strokeWidth: "1.8" }) }), PlayIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5.5 3.5v9l7-4.5-7-4.5Z" }) }), VoiceIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(Svg, { size, children: [
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "6", y: "2", width: "4", height: "7", rx: "2" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4 8.5a4 4 0 0 0 8 0M8 12.5v2M5.5 14.5h5" })
] }), RemoteIcon = ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(Svg, { size, children: [
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "2.5", y: "2.5", width: "6.5", height: "11", rx: "1.4" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5.75 11.2h.01", strokeWidth: "1.8" }),
  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M11 6.2a2.6 2.6 0 0 1 0 3.6M12.8 4.4a5.1 5.1 0 0 1 0 7.2" })
] });

// src/client/ui/ui.module.css
var ui_default = {
  rowSummary: "ui_rowSummary",
  rowBody: "ui_rowBody",
  icon: "ui_icon",
  channelList: "ui_channelList",
  channelStatus: "ui_channelStatus",
  phoneTabs: "ui_phoneTabs",
  browser: "ui_browser",
  browserPreview: "ui_browserPreview",
  browserPreviewLink: "ui_browserPreviewLink",
  browserMode: "ui_browserMode",
  browserOpenIcon: "ui_browserOpenIcon",
  browserPageTitle: "ui_browserPageTitle",
  browserActions: "ui_browserActions"
};

// src/client/ui/PhoneTabs.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function PhoneTabs({ active, controller, agentName }) {
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("nav", { className: ui_default.phoneTabs, "aria-label": "主导航", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("button", { type: "button", "aria-current": active === "board" ? "page" : void 0, onClick: () => {
      controller.openBoard();
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(BoardIcon, { size: 22 }),
      "看板"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("button", { type: "button", "aria-current": active === "chat" ? "page" : void 0, onClick: () => {
      controller.openChat();
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ChatIcon, { size: 22 }),
      agentName
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("button", { type: "button", "aria-current": active === "events" ? "page" : void 0, onClick: () => {
      controller.openEvents();
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ThingsIcon, { size: 22 }),
      "事件"
    ] })
  ] });
}

// src/client/ui/Avatar.tsx
var import_react4 = require("react"), import_jsx_runtime4 = require("react/jsx-runtime"), AVATAR_LABELS = { idle: "平时", busy: "在忙", waiting: "等你" }, STATUS_LABELS = { idle: "在线", busy: "正在跑", waiting: "在等你" };
function Avatar({ identity, slot = "idle", size = 32 }) {
  let [broken, setBroken] = (0, import_react4.useState)(), src = identity.avatars[slot];
  return src && src !== broken ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("img", { src, alt: "", width: size, height: size, "data-pa-avatar": "", onError: () => {
    setBroken(src);
  } }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: size, height: size, viewBox: "0 0 32 32", "aria-hidden": "true", "data-pa-avatar": "", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PixelCat, {}) });
}
function PixelCatIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: size, height: size, viewBox: "0 0 32 32", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PixelCat, {}) });
}
function PixelCat() {
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("g", { shapeRendering: "crispEdges", children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { fill: "var(--pa-accent)", d: "M4 2h4v2h2v2h2v2h8V6h2V4h2V2h4v8h2v14h-2v2h-2v2H6v-2H4v-2H2V10h2z" }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { fill: "#F4A6B8", d: "M6 4h2v2H6zm18 0h2v2h-2zM14 20h4v2h-4z" }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { fill: "#FFF", d: "M8 14h4v4H8zm12 0h4v4h-4z" }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { fill: "#1C1D1F", d: "M10 16h2v2h-2zm10 0h2v2h-2z" })
  ] });
}

// src/client/ui/sessionStatus.ts
function useAvatarSlot(useSessionStatus, id) {
  return useSessionStatus((statuses) => {
    let status = id === void 0 ? void 0 : statuses.get(id);
    return status?.pendingInteraction != null ? "waiting" : status?.running ? "busy" : "idle";
  });
}
var agentStateLabel = (phase, slot) => phase === "ready" ? STATUS_LABELS[slot] : phase === "loading" ? "连接中" : "未连接";

// src/client/board/layout.ts
var SPANS = [4, 6, 8, 12], PHONE_MAIN = /* @__PURE__ */ new Set(["wait", "tl"]), PHONE_EXTRA = 2;
function normalSpan(span, widget) {
  return SPANS.find((candidate) => candidate >= widget.minSpan && candidate >= span) ?? 12;
}
function cycleSpan(span, minSpan) {
  let allowed = SPANS.filter((candidate) => candidate >= minSpan);
  return allowed[(allowed.findIndex((candidate) => candidate === span) + 1) % allowed.length] ?? 12;
}
function mergeLayout(layout, widgets) {
  let saved = /* @__PURE__ */ new Map();
  for (let row of layout.desktop) saved.has(row.id) || saved.set(row.id, row);
  let placements = [...saved.values()].sort((a, b) => a.order - b.order);
  for (let widget of widgets)
    saved.has(widget.id) || placements.push({
      id: widget.id,
      on: widget.defaultOn ?? !0,
      span: widget.defaultSpan,
      order: placements.length
    });
  let byId = new Map(widgets.map((widget) => [widget.id, widget]));
  return placements.map((row, order) => {
    let widget = byId.get(row.id);
    return { ...row, order, span: widget ? normalSpan(row.span, widget) : row.span };
  });
}
function movePlacement(rows, shown, id, target) {
  let from = shown.findIndex((row) => row.id === id), to = shown.findIndex((row) => row.id === target);
  if (from < 0 || to < 0 || from === to) return [...rows];
  let reordered = [...shown];
  reordered.splice(from, 1), reordered.splice(to, 0, shown[from] ?? fail("Expected shown"));
  let order = new Map(reordered.map((row, i) => [row.id, (shown[i] ?? fail("Expected shown")).order]));
  return rows.map((row) => ({ ...row, order: order.get(row.id) ?? row.order })).sort((a, b) => a.order - b.order);
}
function orderPhone(phone, widgets) {
  let byId = new Map(widgets.map((widget) => [widget.id, widget])), pinned = [...new Set(phone.pins)].flatMap((id) => {
    let widget = byId.get(id);
    return widget ? (byId.delete(id), [widget]) : [];
  }), score = (widget) => widget.priority - (phone.order === "auto" ? widget.urgency ?? 0 : 0);
  return phone.order === "auto" && pinned.sort((a, b) => score(a) - score(b)), [...pinned, ...[...byId.values()].sort((a, b) => score(a) - score(b))];
}
function glanceWidgets(phone, widgets) {
  let ordered = orderPhone(phone, widgets), extras = new Set(ordered.filter((widget) => !PHONE_MAIN.has(widget.id)).slice(0, PHONE_EXTRA));
  return ordered.filter((widget) => PHONE_MAIN.has(widget.id) || extras.has(widget));
}

// src/client/board/Phone.tsx
var import_react5 = require("react");

// src/client/board/board.module.css
var board_default = {
  page: "board_page",
  scroll: "board_scroll",
  phoneContent: "board_phoneContent",
  inner: "board_inner",
  pageHeader: "board_pageHeader",
  pageActions: "board_pageActions",
  grid: "board_grid",
  frame: "board_frame",
  drag: "board_drag",
  widgetTools: "board_widgetTools",
  widgetMenu: "board_widgetMenu",
  library: "board_library",
  empty: "board_empty",
  summary: "board_summary",
  waitRail: "board_waitRail",
  waitArrows: "board_waitArrows",
  waitItem: "board_waitItem",
  waitMeta: "board_waitMeta",
  waitTag: "board_waitTag",
  cardStatus: "board_cardStatus",
  waitDots: "board_waitDots",
  calendar: "board_calendar",
  calendarBar: "board_calendarBar",
  calendarGrid: "board_calendarGrid",
  calendarSummary: "board_calendarSummary",
  timelineTools: "board_timelineTools",
  timeline: "board_timeline",
  timelineDay: "board_timelineDay",
  pageMore: "board_pageMore",
  scheduleRow: "board_scheduleRow",
  now: "board_now",
  next: "board_next",
  todos: "board_todos",
  todoRow: "board_todoRow",
  todoForm: "board_todoForm",
  cardRows: "board_cardRows",
  filters: "board_filters",
  eventsPage: "board_eventsPage",
  phoneHeader: "board_phoneHeader",
  phoneGrid: "board_phoneGrid",
  phoneStat: "board_phoneStat",
  fullLink: "board_fullLink",
  quick: "board_quick",
  heat: "board_heat",
  heatLegend: "board_heatLegend",
  heatCell: "board_heatCell",
  heatGraph: "board_heatGraph",
  heatMonths: "board_heatMonths",
  heatGrid: "board_heatGrid",
  heatDays: "board_heatDays",
  heatStats: "board_heatStats",
  phoneHeat: "board_phoneHeat",
  activityList: "board_activityList",
  mailOverview: "board_mailOverview"
};

// src/client/board/Phone.tsx
var import_jsx_runtime5 = require("react/jsx-runtime"), QUERY = "(width < 760px)";
function subscribe(listener) {
  let media = window.matchMedia(QUERY);
  return media.addEventListener("change", listener), () => {
    media.removeEventListener("change", listener);
  };
}
var getPhone = () => window.matchMedia(QUERY).matches, usePhone = () => (0, import_react5.useSyncExternalStore)(subscribe, getPhone);
function PhoneHeader({ context, phase, running }) {
  let { identity, avatarSlot, today, now, timeZone } = context, [, month2, day] = today.split("-").map(Number);
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("header", { className: board_default.phoneHeader, children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Avatar, { identity, slot: avatarSlot }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("strong", { children: identity.agentName }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("output", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("i", {}),
        agentStateLabel(phase, avatarSlot),
        running > 0 && ` · 后台 ${running} 个在跑`
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("time", { className: "pa-meta", children: [
      month2,
      "/",
      day,
      " ",
      weekday(today),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("br", {}),
      clock(now, timeZone)
    ] })
  ] });
}
function QuickInput({ controller, agentName, ready }) {
  let [text, setText] = (0, import_react5.useState)(""), [busy, setBusy] = (0, import_react5.useState)(!1), [error, setError] = (0, import_react5.useState)("");
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("form", { className: board_default.quick, onSubmit: (event) => {
    event.preventDefault(), !(!ready || busy || !text.trim()) && (setBusy(!0), setError(""), controller.say(text.trim()).then(
      () => {
        setText(""), setBusy(!1);
      },
      (reason) => {
        setError(reason instanceof Error ? reason.message : String(reason)), setBusy(!1);
      }
    ));
  }, children: [
    error && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "pa-error", role: "alert", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
        "input",
        {
          "aria-label": `跟${agentName}说`,
          placeholder: `跟${agentName}说一句`,
          value: text,
          disabled: busy,
          onChange: (event) => {
            setText(event.target.value);
          }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "submit", "aria-label": "发送", disabled: !ready || busy || !text.trim(), children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M12 20V4m-7 7 7-7 7 7" }) }) })
    ] })
  ] });
}

// src/client/board/BoardPage.tsx
var import_jsx_runtime6 = require("react/jsx-runtime"), EMPTY = [], WIDGET_DRAG = "application/x-pa-widget";
function widgetTitle(widget, props) {
  return props.phone && widget.phone?.title || (typeof widget.title == "function" ? widget.title(props) : widget.title);
}
function BoardPage({ controller, usePa, useWidgets, useSessionStatus, useSessions, renderSlot, form }) {
  let { identity, timeZone, mainId, phase, boardEditing, boardFull, boardDate: picked } = usePa((s) => s), phone = usePhone(), glance = phone && !boardFull && !boardEditing, widgets = useWidgets(), avatarSlot = useAvatarSlot(useSessionStatus, mainId), tasks = useSessions((s) => mainId === void 0 ? EMPTY : s.projectionsBySession[mainId]?.values?.subagentCatalog ?? EMPTY), running = useSessionStatus((s) => tasks.filter((task) => s.get(task.id)?.running).length), [editor, setEditor] = (0, import_react6.useState)(), [actionError, setActionError] = (0, import_react6.useState)(""), [layoutError, setLayoutError] = (0, import_react6.useState)(""), [draft, setDraft] = (0, import_react6.useState)(), [saving, setSaving] = (0, import_react6.useState)(!1);
  (0, import_react6.useEffect)(() => {
    boardEditing || (setDraft(void 0), setLayoutError(""));
  }, [boardEditing]);
  let day = useDay(glance ? void 0 : picked), { data, now } = day, zone = data?.timeZone ?? timeZone, today = dateOf(now, zone), date = glance ? today : picked ?? today, selectDate = (value) => {
    controller.selectBoardDate(value === today ? void 0 : value);
  }, apply2 = async (action) => {
    setActionError("");
    try {
      await day.apply(action);
    } catch (error) {
      throw setActionError(error instanceof Error ? error.message : String(error)), error;
    }
  }, props = {
    data,
    date,
    today,
    timeZone: zone,
    now,
    identity,
    avatarSlot,
    phone: glance,
    selectDate,
    apply: apply2,
    openChat: () => {
      controller.openChat();
    },
    openEvents: (cardId) => {
      controller.openEvents(cardId);
    },
    openFullBoard: () => {
      controller.setBoardFull(!0);
    },
    editEvent: (event) => {
      setEditor({ kind: "event", event });
    },
    editTodo: (todo) => {
      setEditor({ kind: "todo", todo });
    }
  }, config = useForm(form), writable = config.status === "ready" && config.writable, layout = config.value?.board ?? identity.board, rows = mergeLayout(boardEditing && draft ? { ...layout, desktop: draft.rows } : layout, widgets), available = new Map(widgets.map((widget) => [widget.id, widget])), live = rows.filter((row) => row.on && available.has(row.id)), hidden = rows.filter((row) => !row.on && available.has(row.id)), setRows = (next) => {
    !writable || saving || (setLayoutError(""), setDraft({ rows: next, revision: draft?.revision ?? config.revision }));
  }, update = (id, patch) => {
    setRows(rows.map((row) => row.id === id ? { ...row, ...patch } : row));
  }, finish = async () => {
    if (!draft) {
      controller.setBoardEditing(!1);
      return;
    }
    setSaving(!0), setLayoutError("");
    try {
      if (!await form.mutate([{ op: "set", path: ["board", "desktop"], value: draft.rows.map((row) => ({ ...row })) }], draft.revision)) {
        setDraft(void 0), setLayoutError("布局已刷新，请重新调整");
        return;
      }
      setDraft(void 0), controller.setBoardEditing(!1);
    } catch (error) {
      setLayoutError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(!1);
    }
  }, renderWidget = (widget, row, position = 0) => {
    let title = widgetTitle(widget, props), meta = widget.meta?.(props);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
      "section",
      {
        className: board_default.frame,
        "data-pa-widget": widget.id,
        "data-span": row?.span,
        "data-wide": glance && widget.phone?.wide || void 0,
        "data-editing": boardEditing || void 0,
        "aria-label": title,
        onDragOver: boardEditing && row ? (event) => {
          event.dataTransfer.types.includes(WIDGET_DRAG) && event.preventDefault();
        } : void 0,
        onDrop: boardEditing && row ? (event) => {
          let from = event.dataTransfer.getData(WIDGET_DRAG);
          from && (event.preventDefault(), setRows(movePlacement(rows, live, from, row.id)));
        } : void 0,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("header", { children: [
            boardEditing && row && !phone && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
              "span",
              {
                className: board_default.drag,
                "aria-hidden": "true",
                draggable: !saving,
                title: "拖动换位置",
                onDragStart: (event) => {
                  event.dataTransfer.effectAllowed = "move", event.dataTransfer.setData(WIDGET_DRAG, row.id);
                },
                children: "⠿"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h2", { children: title }),
            meta && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "pa-meta", children: meta }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: board_default.widgetTools, children: boardEditing && row ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                "button",
                {
                  className: "pa-mini",
                  type: "button",
                  "aria-label": `前移${title}`,
                  disabled: saving || position <= 0,
                  onClick: () => {
                    setRows(movePlacement(rows, live, row.id, (live[position - 1] ?? fail("Expected live")).id));
                  },
                  children: "↑"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                "button",
                {
                  className: "pa-mini",
                  type: "button",
                  "aria-label": `后移${title}`,
                  disabled: saving || position >= live.length - 1,
                  onClick: () => {
                    setRows(movePlacement(rows, live, row.id, (live[position + 1] ?? fail("Expected live")).id));
                  },
                  children: "↓"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
                "button",
                {
                  className: "pa-mini",
                  type: "button",
                  "aria-label": `改${title}的宽度`,
                  disabled: saving,
                  onClick: () => {
                    update(row.id, { span: cycleSpan(row.span, widget.minSpan) });
                  },
                  children: [
                    row.span,
                    "/12"
                  ]
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                "button",
                {
                  className: "pa-mini",
                  type: "button",
                  "aria-label": `从看板移除${title}`,
                  disabled: saving,
                  onClick: () => {
                    update(row.id, { on: !1 });
                  },
                  children: "×"
                }
              )
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("details", { className: board_default.widgetMenu, children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("summary", { className: "pa-mini", "aria-label": `${title}更多操作`, children: "⋯" }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "pa-btn", disabled: !writable, onClick: (event) => {
                event.currentTarget.closest("details")?.removeAttribute("open"), controller.openBoard(!0);
              }, children: "编辑看板" }) })
            ] }) })
          ] }),
          renderSlot("pa.board.widget", props, { only: widget.id })
        ]
      },
      widget.id
    );
  }, report = layoutError || actionError || day.error, compactWidgets = glance ? glanceWidgets(layout.phone, widgets.flatMap((widget) => widget.phone ? [{
    id: widget.id,
    widget,
    priority: widget.phone.priority,
    urgency: widget.phone.urgency?.(props)
  }] : [])) : [];
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: board_default.page, "data-pa-board": "", "data-pa-page": "", "data-glance": glance || void 0, children: [
    glance ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PhoneHeader, { context: props, phase, running }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: board_default.phoneContent, children: [
        report && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "pa-error", role: "alert", children: report }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: board_default.phoneGrid, children: compactWidgets.map(({ widget }) => renderWidget(widget)) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: `pa-link ${board_default.fullLink}`, onClick: props.openFullBoard, children: "完整看板 ›" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(QuickInput, { controller, agentName: identity.agentName, ready: phase === "ready" })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: board_default.scroll, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: board_default.inner, children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("header", { className: board_default.pageHeader, children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { "aria-label": "看板", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("h1", { children: [
            Number(date.slice(5, 7)),
            " 月 ",
            Number(date.slice(8)),
            " 日"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
            weekday(date),
            " · ",
            clock(now, zone)
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: board_default.pageActions, children: [
          phone && !boardEditing && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "pa-btn", onClick: () => {
            controller.setBoardFull(!1);
          }, children: "返回首页" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "pa-btn", "aria-label": "前一天", onClick: () => {
            selectDate(addDays(date, -1));
          }, children: "‹" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "pa-btn", onClick: () => {
            selectDate(today);
          }, children: "今天" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "pa-btn", "aria-label": "后一天", onClick: () => {
            selectDate(addDays(date, 1));
          }, children: "›" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
            "button",
            {
              type: "button",
              className: "pa-btn",
              "data-primary": boardEditing || void 0,
              "aria-pressed": boardEditing,
              disabled: saving || !boardEditing && !writable,
              onClick: () => {
                boardEditing ? finish() : (setDraft(void 0), setLayoutError(""), controller.setBoardEditing(!0));
              },
              children: saving ? "保存中" : boardEditing ? "完成" : "编辑看板"
            }
          )
        ] })
      ] }),
      boardEditing && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: board_default.library, children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: "添加组件" }),
        hidden.map(({ id }) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "button",
          {
            className: "pa-btn",
            type: "button",
            disabled: saving,
            onClick: () => {
              update(id, { on: !0 });
            },
            children: [
              "＋ ",
              widgetTitle(available.get(id) ?? fail("Expected available.get"), props)
            ]
          },
          id
        )),
        !hidden.length && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "pa-meta", children: "全在看板上了" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "pa-btn", disabled: saving, onClick: () => {
          setRows(mergeLayout(DEFAULT_BOARD, widgets));
        }, children: "恢复默认" })
      ] }),
      report && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "pa-error", role: "alert", children: report }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: board_default.grid, children: live.map((row, i) => renderWidget(available.get(row.id) ?? fail("Expected available.get"), row, i)) })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PhoneTabs, { active: "board", agentName: identity.agentName, controller }),
    editor?.kind === "event" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      EventEditor,
      {
        event: editor.event,
        date,
        timeZone: zone,
        agentName: identity.agentName,
        submit: apply2,
        onClose: () => {
          setEditor(void 0);
        },
        remove: (event, once) => {
          apply2({ op: "event.remove", id: event.id, once }).then(() => {
            setEditor(void 0);
          }, () => {
          });
        }
      }
    ),
    editor?.kind === "todo" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      TodoEditor,
      {
        todo: editor.todo,
        timeZone: zone,
        submit: apply2,
        onClose: () => {
          setEditor(void 0);
        },
        remove: (todo) => {
          apply2({ op: "todo.remove", id: todo.id }).then(() => {
            setEditor(void 0);
          }, () => {
          });
        }
      }
    )
  ] });
}

// src/client/events/EventsPage.tsx
var import_react11 = require("react");

// src/shared/cardRefs.ts
function cardRefs(card) {
  let refs = /* @__PURE__ */ new Map();
  for (let ref of card.history?.flatMap((row) => row.refs ?? []) ?? []) refs.set(ref, { ref });
  for (let ref of card.refs ?? [])
    typeof ref == "string" ? refs.has(ref) || refs.set(ref, { ref }) : refs.set(ref.ref, ref);
  return [...refs.values()];
}
var mailRef = /^(?:mail|thread):\d+$/, agendaRef = /^(?:calendar|agenda|日程):(.+)$/;

// src/client/events/useCard.ts
var import_react7 = require("react");
function useCard(id, revision) {
  let [record, setRecord] = (0, import_react7.useState)();
  return (0, import_react7.useEffect)(() => {
    if (!id) return;
    let abort = new AbortController();
    return readCard(id, abort.signal).then((card) => {
      abort.signal.aborted || setRecord({ id, card });
    }, (reason) => {
      abort.signal.aborted || setRecord({ id, error: reason instanceof Error ? reason.message : String(reason) });
    }), () => abort.abort({ id, revision });
  }, [id, revision]), record?.id === id ? record : void 0;
}

// src/client/ui/Browser.tsx
var import_react8 = require("react");
var import_jsx_runtime7 = require("react/jsx-runtime"), BROWSER_VIEW = "/pa-ui/browser";
function useBrowser() {
  let [data, setData] = (0, import_react8.useState)();
  return (0, import_react8.useEffect)(() => {
    let abort = new AbortController(), pending2 = !1, refresh = async () => {
      if (!pending2) {
        pending2 = !0;
        try {
          let status = await browserStatus(abort.signal);
          abort.signal.aborted || setData(status);
        } catch {
          abort.signal.aborted || setData(void 0);
        } finally {
          pending2 = !1;
        }
      }
    };
    refresh();
    let timer = window.setInterval(refresh, 4e3);
    return () => {
      abort.abort(), window.clearInterval(timer);
    };
  }, []), { data, setData };
}
function BrowserBlock() {
  let { data, setData } = useBrowser(), [busy, setBusy] = (0, import_react8.useState)(!1), [error, setError] = (0, import_react8.useState)("");
  if (!data) return null;
  let label = data.takenOver ? "接管中" : data.paused ? "已暂停" : data.waiting ? "等你接手" : data.active ? "在跑" : data.running ? "待机" : "未运行", page = data.title || data.url && new URL(data.url).hostname;
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: ui_default.browser, "aria-label": "浏览器", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("header", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: "浏览器" }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "pa-meta", children: [
        label,
        data.step ? ` · 第 ${data.step} 步` : ""
      ] })
    ] }),
    data.running && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: ui_default.browserPreview, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("iframe", { title: "浏览器实时画面", src: BROWSER_VIEW + "?preview=1", loading: "lazy", tabIndex: -1 }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("a", { className: ui_default.browserPreviewLink, href: BROWSER_VIEW, target: "_blank", rel: "noopener noreferrer", "aria-label": "在新标签页打开浏览器", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: ui_default.browserMode, children: "仅查看" }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: ui_default.browserOpenIcon, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(OpenNewIcon, { size: 14 }) }),
          page && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: ui_default.browserPageTitle, children: page })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: ui_default.browserActions, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("a", { className: "pa-btn", "data-primary": "", href: BROWSER_VIEW + "?takeover=1", target: "_blank", rel: "noopener noreferrer", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PointerIcon, {}),
          "接管"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "pa-btn", disabled: busy || data.takenOver, onClick: async () => {
          setBusy(!0), setError("");
          try {
            let result = await browserControl(data.paused ? "resume" : "pause");
            setData((current) => current && { ...current, ...result });
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : "浏览器暂时不可用");
          } finally {
            setBusy(!1);
          }
        }, children: data.paused ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PlayIcon, {}),
          "继续"
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PauseIcon, {}),
          "暂停"
        ] }) })
      ] })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "pa-error", role: "alert", children: error })
  ] });
}

// src/client/events/events.module.css
var events_default = {
  page: "events_page",
  columns: "events_columns",
  list: "events_list",
  detail: "events_detail",
  group: "events_group",
  history: "events_history",
  related: "events_related",
  facts: "events_facts",
  listItem: "events_listItem",
  detailHeader: "events_detailHeader",
  badge: "events_badge",
  detailBody: "events_detailBody",
  refLabel: "events_refLabel",
  reply: "events_reply",
  back: "events_back",
  drawer: "events_drawer",
  drawerBody: "events_drawerBody",
  mailText: "events_mailText"
};

// src/client/events/CardFacts.tsx
var import_jsx_runtime8 = require("react/jsx-runtime");
function CardBadge({ card }) {
  let status = cardStatus(card);
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: events_default.badge, "data-tone": card.closed ? "done" : status.tone, children: card.closed && status.tone !== "done" ? "已结束" : status.text });
}
function CardFacts({ card, compact = !1, userTitle = "" }) {
  let facts = [
    [card.discussion ? "主帖" : "已知", card.known],
    ["未读", card.unread === void 0 ? void 0 : String(card.unread)],
    ["复查", card.reviewAt],
    ["下一步", card.next],
    ["在等你", card.waiting?.replace(/^(?:用户|user)(?=$|[：:\s])/i, userTitle || "你")]
  ];
  return facts.some(([, value]) => value?.trim()) ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("dl", { className: events_default.facts, "data-compact": compact || void 0, children: facts.map(([name2, value]) => value?.trim() ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { "data-waiting": name2 === "在等你" || void 0, children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("dt", { children: name2 }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("dd", { children: value })
  ] }, name2) : null) }) : null;
}

// src/client/events/MailDrawer.tsx
var import_react9 = require("react");
var import_jsx_runtime9 = require("react/jsx-runtime");
function MailDrawer({ cardId, reference, zone, now, close }) {
  let dialog = (0, import_react9.useRef)(null), [messages, setMessages] = (0, import_react9.useState)(), [error, setError] = (0, import_react9.useState)(""), [pending2, setPending] = (0, import_react9.useState)(!1);
  return (0, import_react9.useEffect)(() => {
    dialog.current?.showModal();
    let abort = new AbortController();
    return readCardMail(cardId, reference, 0, abort.signal).then(setMessages, (reason) => {
      abort.signal.aborted || setError(reason instanceof Error ? reason.message : String(reason));
    }), () => {
      abort.abort();
    };
  }, [cardId, reference]), /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
    "dialog",
    {
      ref: dialog,
      "aria-label": "邮件",
      className: events_default.drawer,
      onCancel: close,
      onPointerDown: (event) => {
        event.target === event.currentTarget && close();
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: events_default.drawerBody, children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("header", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h2", { children: "邮件" }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "pa-mini", "aria-label": "关闭邮件", onClick: close, children: "×" })
        ] }),
        error && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "pa-error", role: "alert", children: error }),
        !messages && !error && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "pa-meta", children: "加载中" }),
        messages?.map((message) => /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("article", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: message.subject || "无主题" }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("p", { className: "pa-meta", children: [
            message.from.name ? `${message.from.name} <${message.from.address}>` : message.from.address,
            " · ",
            whenText(message.date, zone, now)
          ] }),
          message.webUrl && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("a", { className: "pa-btn", href: message.webUrl, target: "_blank", rel: "noopener noreferrer", children: "在 Gmail 里打开" }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: events_default.mailText, children: message.text }),
          message.nextOffset !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "pa-mini", disabled: pending2, onClick: async () => {
            setError(""), setPending(!0);
            try {
              let more = (await readCardMail(cardId, reference, message.nextOffset, void 0, message.id))[0];
              more && setMessages((current) => current?.map((row) => row.id === more.id ? { ...more, text: row.text + more.text } : row));
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : String(reason));
            } finally {
              setPending(!1);
            }
          }, children: "继续读正文" })
        ] }, message.id))
      ] })
    }
  );
}

// src/client/events/SourceDrawer.tsx
var import_react10 = require("react");
var import_jsx_runtime10 = require("react/jsx-runtime");
function itemUrl(meta) {
  let raw = typeof meta?.webUrl == "string" ? meta.webUrl : typeof meta?.url == "string" ? meta.url : void 0;
  return raw && /^https?:\/\//i.test(raw) && URL.canParse(raw) ? raw : void 0;
}
function SourceDrawer({ cardId, reference, agentName, zone, now, close }) {
  let dialog = (0, import_react10.useRef)(null), [items, setItems] = (0, import_react10.useState)(), [error, setError] = (0, import_react10.useState)(""), heading = sourceName(reference, agentName);
  return (0, import_react10.useEffect)(() => {
    dialog.current?.showModal();
    let abort = new AbortController();
    return readCardSource(cardId, reference, abort.signal).then(setItems, (reason) => {
      abort.signal.aborted || setError(reason instanceof Error ? reason.message : String(reason));
    }), () => {
      abort.abort();
    };
  }, [cardId, reference]), /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
    "dialog",
    {
      ref: dialog,
      "aria-label": heading,
      className: events_default.drawer,
      onCancel: close,
      onPointerDown: (event) => {
        event.target === event.currentTarget && close();
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: events_default.drawerBody, children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h2", { children: heading }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", className: "pa-mini", "aria-label": `关闭${heading}`, onClick: close, children: "×" })
        ] }),
        error && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "pa-error", role: "alert", children: error }),
        !items && !error && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "pa-meta", children: "加载中" }),
        items?.map((item) => {
          let href = itemUrl(item.meta), stamp = item.at ? whenText(item.at, zone, now) : void 0, sub = [item.kind, stamp, item.ref].filter(Boolean).join(" · ");
          return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("article", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h3", { children: item.title || item.ref }),
            sub && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "pa-meta", children: sub }),
            href && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("a", { className: "pa-btn", href, target: "_blank", rel: "noopener noreferrer", children: "打开原链接" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: events_default.mailText, children: item.text })
          ] }, item.ref);
        })
      ] })
    }
  );
}

// src/client/events/cards.ts
var isClosed = (card) => card.closed ?? cardStatus(card).tone === "done", time = (value) => (value ? Date.parse(value) : NaN) || 0;
function groupCards(cards) {
  let active = [], closed = [];
  for (let card of cards) (isClosed(card) ? closed : active).push(card);
  return active.sort((a, b) => time(b.updatedAt) - time(a.updatedAt)), closed.sort((a, b) => time(b.closedAt ?? b.updatedAt) - time(a.closedAt ?? a.updatedAt)), { active, closed };
}
function cardPrompt(card, message) {
  return `【事件 ${card.id}】${card.goal}
${message}`;
}

// src/client/events/EventsPage.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
function EventsPage({ controller, usePa }) {
  let { identity, timeZone, eventId, phase } = usePa((state) => state), { data, now, error, loading } = useDay(void 0), phone = usePhone(), context = { agentName: identity.agentName, userTitle: identity.userTitle, zone: data?.timeZone ?? timeZone, now }, { active, closed } = groupCards([...data?.cards ?? [], ...data?.closedCards ?? []]), summary = eventId ? [...active, ...closed].find((card) => card.id === eventId) : phone ? void 0 : active[0] ?? closed[0], selectedId = eventId ?? summary?.id, record = useCard(selectedId, data?.now), selected = (record?.id === selectedId ? record?.card : void 0) ?? summary, listSelection = phone ? void 0 : selected?.id, showingDetail = phone && !!selectedId, detail = (0, import_react11.useRef)(null);
  return (0, import_react11.useLayoutEffect)(() => {
    !selected?.id && !phone || (phone ? window.scrollTo(0, 0) : detail.current && (detail.current.scrollTop = 0));
  }, [selected?.id, phone]), /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("main", { className: events_default.page, "data-pa-events": "", "data-pa-page": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: events_default.columns, "data-detail": showingDetail || void 0, children: [
      !showingDetail && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("aside", { className: events_default.list, "aria-label": "事件列表", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("header", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("h1", { children: "事件" }),
          active.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("span", { className: "pa-meta", children: [
            active.length,
            " 件进行中"
          ] })
        ] }),
        error && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("p", { className: "pa-error", role: "alert", children: error }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          CardGroup,
          {
            title: "进行中",
            cards: active,
            selected: listSelection,
            context,
            controller,
            empty: loading ? "加载中" : data?.cards ? "暂无事件" : "还没接上"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(CardGroup, { title: "最近结束", cards: closed, selected: listSelection, context, controller, empty: "暂无记录" })
      ] }),
      (!phone || showingDetail) && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("article", { className: events_default.detail, ref: detail, "aria-label": "事件详情", children: [
        showingDetail && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", className: `pa-link ${events_default.back}`, onClick: () => {
          controller.selectEvent();
        }, children: "‹ 返回事件" }),
        selected ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          CardDetail,
          {
            card: selected,
            context,
            controller,
            mailReadable: !!data?.mailReadable,
            sources: data?.sources,
            ready: phase === "ready"
          },
          selected.id
        ) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("p", { className: "pa-meta", children: record?.id === selectedId && record?.error ? record.error : loading || selectedId ? "加载中" : "暂无事件" })
      ] })
    ] }),
    !showingDetail && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(PhoneTabs, { active: "events", agentName: identity.agentName, controller })
  ] });
}
function displayTime(timestamp, context) {
  return timestamp ? whenText(timestamp, context.zone, context.now) : void 0;
}
function CardGroup({ title, cards, selected, context, controller, empty }) {
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("section", { className: events_default.group, "aria-label": title, children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("h2", { children: title }),
    cards.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("p", { className: "pa-meta", children: empty }),
    cards.map((card) => {
      let stamp = isClosed(card) ? displayTime(card.closedAt ?? card.updatedAt, context) : card.deadline ? `截止 ${displayTime(card.deadline, context)}` : displayTime(card.updatedAt, context);
      return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
        "button",
        {
          type: "button",
          className: events_default.listItem,
          "aria-current": card.id === selected ? "true" : void 0,
          onClick: () => {
            controller.selectEvent(card.id);
          },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("span", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("strong", { children: card.goal }),
              /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(CardBadge, { card })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("small", { className: "pa-meta", children: [card.owner && sourceName(card.owner, context.agentName), stamp].filter(Boolean).join(" · ") })
          ]
        },
        card.id
      );
    })
  ] });
}
function CardDetail({ card, context, controller, mailReadable, sources, ready }) {
  let [expanded, setExpanded] = (0, import_react11.useState)(!1), [mail, setMail] = (0, import_react11.useState)(), [sourceRef, setSourceRef] = (0, import_react11.useState)(), { data: browser } = useBrowser(), history = [...card.history ?? []].sort((a, b) => b.createdAt - a.createdAt), refs = cardRefs(card), owner = card.owner && sourceName(card.owner, context.agentName), deadline = displayTime(card.deadline, context), updated = displayTime(card.updatedAt, context), closed = displayTime(card.closedAt, context);
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: events_default.detailBody, children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("header", { className: events_default.detailHeader, children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(CardBadge, { card }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "pa-meta", children: [owner && `${owner}负责`, deadline && `截止 ${deadline}`, closed ? `结束 ${closed}` : updated && `更新 ${updated}`].filter(Boolean).join(" · ") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("h2", { children: card.goal })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(CardFacts, { card, userTitle: context.userTitle }),
    history.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("section", { className: events_default.history, children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("h3", { children: "经过" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("ol", { children: (expanded ? history : history.slice(0, 5)).map((row) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("li", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("time", { className: "pa-meta", children: displayTime(new Date(row.createdAt).toISOString(), context) }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { children: [
          row.summary ?? row.body,
          row.from && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("small", { className: "pa-meta", children: sourceName(row.from, context.agentName) })
        ] })
      ] }, row.id)) }),
      history.length > 5 && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
        "button",
        {
          type: "button",
          className: "pa-mini",
          "aria-expanded": expanded,
          onClick: () => {
            setExpanded((value) => !value);
          },
          children: expanded ? "收起" : `显示另外 ${history.length - 5} 条`
        }
      )
    ] }),
    refs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("section", { className: events_default.related, children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("h3", { children: "相关" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: refs.map(({ ref, title, date }) => {
        if (agendaRef.test(ref)) {
          let label = `日程 · ${title || date || ref}`;
          return date ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", className: "pa-btn", onClick: () => {
            controller.openBoard(!1, date);
          }, children: label }, ref) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: events_default.refLabel, children: label }, ref);
        }
        if (mailRef.test(ref)) {
          let label = `邮件 · ${title || ref}`;
          return mailReadable ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", className: "pa-btn", onClick: () => {
            setMail(ref);
          }, children: label }, ref) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: events_default.refLabel, children: label }, ref);
        }
        if (/^https?:\/\//i.test(ref) && URL.canParse(ref)) {
          let url = new URL(ref), watching = (browser?.running && browser.url && URL.canParse(browser.url) ? new URL(browser.url) : void 0)?.href === url.href;
          return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("a", { className: "pa-btn", href: watching ? BROWSER_VIEW : ref, target: "_blank", rel: "noopener noreferrer", children: watching ? "看浏览器" : `网页 · ${title || url.hostname}` }, ref);
        }
        let sep = ref.indexOf(":");
        if (sep > 0) {
          let prefix = ref.slice(0, sep), matched = sources?.find((source3) => source3.id === prefix), prefixLabel = matched?.label ?? sourceName(prefix, context.agentName), label = prefixLabel !== prefix ? `${prefixLabel} · ${title || ref}` : title || ref;
          return matched?.readable ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", className: "pa-btn", onClick: () => {
            setSourceRef(ref);
          }, children: label }, ref) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: events_default.refLabel, children: label }, ref);
        }
        return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: events_default.refLabel, children: title || ref }, ref);
      }) })
    ] }),
    mail && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(MailDrawer, { cardId: card.id, reference: mail, zone: context.zone, now: context.now, close: () => {
      setMail(void 0);
    } }, mail),
    sourceRef && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(SourceDrawer, { cardId: card.id, reference: sourceRef, agentName: context.agentName, zone: context.zone, now: context.now, close: () => {
      setSourceRef(void 0);
    } }, sourceRef),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(CardReply, { card, controller, ready, agentName: context.agentName })
  ] });
}
function CardReply({ card, controller, ready, agentName }) {
  let [text, setText] = (0, import_react11.useState)(""), [pending2, setPending] = (0, import_react11.useState)(!1), [status, setStatus] = (0, import_react11.useState)(""), [error, setError] = (0, import_react11.useState)("");
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("form", { className: events_default.reply, "aria-label": "对这件事说", onSubmit: async (event) => {
    event.preventDefault();
    let message = text.trim();
    if (!(!ready || !message || pending2)) {
      setPending(!0), setStatus(""), setError("");
      try {
        await controller.say(cardPrompt(card, message)), setText(""), setStatus("已发送");
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      } finally {
        setPending(!1);
      }
    }
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
      "textarea",
      {
        value: text,
        rows: 2,
        "aria-label": "对这件事说",
        placeholder: "对这件事说一句",
        disabled: pending2,
        onChange: (event) => {
          setText(event.target.value), setStatus("");
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { children: [
      error && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "pa-error", role: "alert", children: error }),
      status && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("output", { className: "pa-meta", children: status }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "submit", className: "pa-btn", "data-primary": "", disabled: !ready || pending2 || !text.trim(), children: pending2 ? "发送中" : `发给${agentName}` })
    ] })
  ] });
}

// src/client/board/registry.tsx
var import_react12 = require("react"), import_jsx_runtime12 = require("react/jsx-runtime"), SLOT = "pa.board.widget";
function registerWidget(ctx, widget, order) {
  let Entry = Object.assign((props) => {
    let Component = props.phone && widget.phone?.compact || widget.component;
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Component, { ...props });
  }, { widget });
  return ctx.slots.inject(SLOT, () => ctx.slots.register({ name: SLOT, id: widget.id, order }, Entry));
}
function widgetCatalog(slots2) {
  let subscribe2 = (listener) => slots2.subscribe(SLOT, listener), version = () => slots2.getVersion(SLOT), read = () => slots2.entriesOfSlot(SLOT).flatMap(({ component }) => {
    let widget = component.widget;
    return widget ? [widget] : [];
  }), cached;
  function snapshot() {
    let current = version();
    return (!cached || cached.version !== current) && (cached = { version: current, widgets: read() }), cached.widgets;
  }
  return function() {
    return (0, import_react12.useSyncExternalStore)(subscribe2, snapshot);
  };
}

// src/client/board/widgets.tsx
var import_react16 = require("react");

// src/client/ui/Channels.tsx
var import_jsx_runtime13 = require("react/jsx-runtime"), STATES = {
  connected: "已连接",
  reconnecting: "重连中",
  connecting: "连接中",
  "needs-login": "待登录",
  failed: "已断开",
  disconnected: "已断开",
  starting: "启动中",
  stopped: "已停止",
  unavailable: "不可用"
};
function channelState(channel) {
  let online = channel.state === "connected" && channel.bound !== !1, text = channel.state === "connected" && !online ? "待绑定" : STATES[channel.state] ?? channel.state;
  return { online, text };
}
function Channels({ channels }) {
  return channels?.length ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("ul", { className: ui_default.channelList, children: channels.map((channel) => {
    let { online, text } = channelState(channel);
    return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("li", { title: channel.detail, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("i", { "data-online": online || void 0 }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: channelLabel(channel.id) }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("small", { children: text })
    ] }, channel.id);
  }) }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: ui_default.channelStatus, children: channels ? "暂无通道" : "还没接上" });
}

// src/client/board/activity.ts
function heatLevel(count) {
  return count === 0 ? 0 : Math.min(4, Math.ceil(count / 2));
}
function activityHeat(today, counts, weeks = 26) {
  let start = addDays(weekStart(today), (1 - weeks) * 7), cells = Array.from({ length: weeks * 7 }, (_, index) => {
    let date = addDays(start, index), count = date > today ? void 0 : counts[date] ?? 0;
    return { date, count };
  }), total = 0, streak = 0, peak;
  for (let { date, count } of cells) {
    if (count === void 0) break;
    total += count, streak = count ? streak + 1 : 0, count && (!peak || count >= peak.count) && (peak = { date, count });
  }
  return { cells, total, streak, peak };
}

// src/client/board/ActivityWidgets.tsx
var import_jsx_runtime14 = require("react/jsx-runtime"), DAYS = ["一", "二", "三", "四", "五", "六", "日"], month = (date) => Number(date.slice(5, 7)), shortDate2 = (date) => month(date) + "/" + Number(date.slice(8)), source2 = (id, { identity }) => sourceName(id, identity.agentName);
function Empty({ text = "还没接上" }) {
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: board_default.empty, "data-pa-widget-empty": "", children: text });
}
function HeatCell({ cell, selectDate }) {
  let { date, count } = cell, label = shortDate2(date) + " · " + (count === void 0 ? "还没到" : count + " 件");
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
    "button",
    {
      type: "button",
      className: board_default.heatCell,
      "data-level": heatLevel(count ?? 0),
      "data-future": count === void 0 || void 0,
      title: label,
      "aria-label": label,
      onClick: () => {
        selectDate(date);
      }
    }
  );
}
function Heatmap({ data, today, selectDate }) {
  if (!data?.activity) return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, {});
  let { cells, streak, peak } = activityHeat(today, data.activity), labels = cells.filter((_, i) => i % 7 === 0);
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: board_default.heat, children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { className: board_default.heatLegend, "aria-label": "活跃程度由浅到深", children: [
      "少",
      [0, 1, 2, 3, 4].map((level) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("i", { className: board_default.heatCell, "data-level": level }, level)),
      "多"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: board_default.heatGraph, children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: board_default.heatMonths, "aria-hidden": "true", children: labels.map(({ date }, index) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: index === 0 || month(date) !== month(labels[index - 1]?.date ?? "") ? month(date) + "月" : "" }, date)) }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: board_default.heatDays, "aria-hidden": "true", children: DAYS.map((day, index) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: index % 2 === 0 ? day : "" }, day)) }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("section", { className: board_default.heatGrid, "aria-label": "过去 26 周的活动", children: cells.map((cell) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(HeatCell, { cell, selectDate }, cell.date)) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("dl", { className: board_default.heatStats, children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "今天" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("dd", { children: [
          data.activity[today] ?? 0,
          " 件"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "连续活跃" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("dd", { children: [
          streak,
          " 天"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "最忙一天" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("dd", { children: [
          peak ? peak.count + " 件" : "—",
          peak && /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("small", { children: [
            " · ",
            shortDate2(peak.date)
          ] })
        ] })
      ] })
    ] })
  ] });
}
function PhoneHeat({ data, today, selectDate }) {
  if (!data?.activity) return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, {});
  let { cells, total } = activityHeat(today, data.activity, 1);
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: board_default.phoneHeat, children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { children: cells.map((cell, index) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(HeatCell, { cell, selectDate }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: DAYS[index] })
    ] }, cell.date)) }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "pa-meta", children: [
      total,
      " 件 · 今天 ",
      data.activity[today] ?? 0,
      " 件"
    ] })
  ] });
}
function Recent(props) {
  let { data, timeZone, today, openEvents } = props;
  if (!data?.recent) return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, {});
  if (!data.recent.length) return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, { text: "暂无记录" });
  let days = /* @__PURE__ */ new Map();
  for (let row of data.recent) {
    let day = dateOf(row.at, timeZone), group = days.get(day) ?? [];
    group.push(row), days.set(day, group);
  }
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: board_default.activityList, children: [...days].map(([day, rows]) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h3", { className: "pa-meta", children: day === today ? "今天" : day === addDays(today, -1) ? "昨天" : weekday(day) + " · " + shortDate2(day) }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { children: rows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { children: [
      row.cardId ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", className: "pa-link", onClick: () => {
        openEvents(row.cardId);
      }, children: row.title }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: row.title }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("small", { className: "pa-meta", children: source2(row.source, props) })
    ] }, row.id)) })
  ] }, day)) });
}
function Digest(props) {
  let { data } = props;
  return data?.digest ? data.digest.length ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: board_default.activityList, children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { children: data.digest.map((item) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: item.title }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("small", { className: "pa-meta", children: source2(item.source, props) })
  ] }, item.id)) }) }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, { text: "暂无待看" }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, {});
}
function MailOverview({ data, timeZone, now }) {
  return data?.mail ? data.mail.length ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: board_default.mailOverview, children: data.mail.map((message) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("strong", { children: message.from.name || message.from.address }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("small", { className: "pa-meta", children: whenText(message.date, timeZone, now) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: message.subject || message.excerpt || "无主题" })
  ] }, message.id)) }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, { text: "暂无邮件" }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, {});
}

// src/client/board/Calendar.tsx
var import_react14 = require("react");

// src/client/board/dates.ts
function timelineWindow(date) {
  return { from: addDays(date, -1), to: addDays(date, 1) };
}
var PAGE_DAYS = 4;
function nextTimelinePage(window2, direction) {
  return direction === "older" ? { from: addDays(window2.from, -PAGE_DAYS), to: addDays(window2.from, -1) } : { from: addDays(window2.to, 1), to: addDays(window2.to, PAGE_DAYS) };
}
function agendaWindows(window2) {
  let chunks = [];
  for (let from = window2.from; from <= window2.to; from = addDays(from, 42))
    chunks.push({ from, to: daysBetween(from, window2.to) < 42 ? window2.to : addDays(from, 41) });
  return chunks;
}
function calendarDays(date, month2) {
  let base = month2 ? `${date.slice(0, 7)}-01` : date, weekday2 = ((/* @__PURE__ */ new Date(`${base}T00:00:00Z`)).getUTCDay() + 6) % 7, count = 7;
  if (month2) {
    let next = /* @__PURE__ */ new Date(`${base}T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1), count = Math.ceil((weekday2 + daysBetween(base, next.toISOString().slice(0, 10))) / 7) * 7;
  }
  return Array.from({ length: count }, (_, index) => addDays(base, index - weekday2));
}
function changeCalendarDate(date, month2, step) {
  if (!month2) return addDays(date, step * 7);
  let first = /* @__PURE__ */ new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  return first.setUTCMonth(first.getUTCMonth() + step), first.toISOString().slice(0, 10);
}

// src/client/board/useAgenda.ts
var import_react13 = require("react");
function useAgenda({ from, to }, beforeUpdate) {
  let [days, setDays] = (0, import_react13.useState)([]), [status, setStatus] = (0, import_react13.useState)("loading"), retry = (0, import_react13.useRef)(), loaded = (0, import_react13.useRef)();
  return (0, import_react13.useEffect)(() => {
    let request = 0, active = !0, load2 = (refresh = !1) => {
      let id = ++request, previous = loaded.current, older = !refresh && previous && from < previous.range.from && to === previous.range.to, newer = !refresh && previous && from === previous.range.from && to > previous.range.to, missing = older ? { from, to: addDays(previous.range.from, -1) } : newer ? { from: addDays(previous.range.to, 1), to } : { from, to };
      Promise.all(agendaWindows(missing).map((window2) => readAgenda(window2.from, window2.to))).then((result) => {
        if (!active || request !== id) return;
        let fresh = result.flat(), next = older ? [...fresh, ...previous.days] : newer ? [...previous.days, ...fresh] : fresh;
        loaded.current = { range: { from, to }, days: next }, beforeUpdate?.(), setDays(next), setStatus("ready");
      }, () => {
        active && request === id && setStatus("error");
      });
    };
    retry.current = () => {
      setStatus("loading"), load2();
    }, retry.current();
    let stop = watchDay(() => {
      load2(!0);
    });
    return () => {
      active = !1, retry.current = void 0, stop();
    };
  }, [from, to, beforeUpdate]), { days, status, reload: () => retry.current?.() };
}

// src/client/board/Calendar.tsx
var import_jsx_runtime15 = require("react/jsx-runtime"), WEEK2 = ["一", "二", "三", "四", "五", "六", "日"];
function Calendar({ date, today, data, selectDate }) {
  let [month2, setMonth] = (0, import_react14.useState)(!0), cells = calendarDays(date, month2), { days, status, reload } = useAgenda({ from: cells[0] ?? fail("Expected cells"), to: cells[cells.length - 1] ?? fail("Expected cells") }), events = new Map(days.map((day) => [day.date, day.events])), selected = events.get(date) ?? (data?.date === date ? data.events : null);
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: board_default.calendar, children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: board_default.calendarBar, children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { className: "pa-mini", type: "button", "aria-label": month2 ? "上个月" : "上一周", onClick: () => {
        selectDate(changeCalendarDate(date, month2, -1));
      }, children: "‹" }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("strong", { children: [
        Number(date.slice(0, 4)),
        " 年 ",
        Number(date.slice(5, 7)),
        " 月"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { className: "pa-mini", type: "button", "aria-label": month2 ? "下个月" : "下一周", onClick: () => {
        selectDate(changeCalendarDate(date, month2, 1));
      }, children: "›" }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("fieldset", { className: "pa-segment", "aria-label": "日历范围", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", "aria-pressed": month2, onClick: () => {
          setMonth(!0);
        }, children: "月" }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", "aria-pressed": !month2, onClick: () => {
          setMonth(!1);
        }, children: "周" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: board_default.calendarGrid, children: [
      WEEK2.map((day) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "pa-meta", children: day }, day)),
      cells.map((cell) => {
        let count = events.get(cell)?.length ?? 0;
        return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
          "button",
          {
            type: "button",
            "aria-pressed": cell === date,
            "aria-current": cell === today ? "date" : void 0,
            "aria-label": `${shortDate(cell, today)} ${weekday(cell)}${count ? `，${count} 件日程` : ""}`,
            "data-other": cell.slice(0, 7) !== date.slice(0, 7) || void 0,
            onClick: () => {
              selectDate(cell);
            },
            children: [
              Number(cell.slice(8)),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("i", { "data-marked": count > 0 || void 0, "data-past": cell < today || void 0 })
            ]
          },
          cell
        );
      })
    ] }),
    status === "error" ? /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { className: "pa-mini", type: "button", onClick: reload, children: "重试" }) : /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: board_default.calendarSummary, children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("strong", { children: [
        shortDate(date, today),
        " ",
        weekday(date)
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "pa-meta", children: selected?.map((event) => event.title).join(" · ") || (selected ? "无日程" : status === "loading" ? "加载中" : "还没接上") })
    ] })
  ] });
}

// src/client/board/Timeline.tsx
var import_react15 = require("react");

// src/client/board/data.ts
function dateOfValue(value, zone) {
  if (isDate(value)) return value;
  let ms = Date.parse(value);
  return Number.isNaN(ms) ? void 0 : dateOf(ms, zone);
}
function waitingCards(cards) {
  return cards.filter((card) => !isClosed(card) && (["waiting-user", "waiting_user", "等你"].includes(card.status.trim()) || /^(用户|你|user)$/i.test(card.waiting?.trim() ?? "")));
}
var openCards = (cards) => cards.filter((card) => !isClosed(card));
function waitingItems(data, date, today, now, zone) {
  let cards = waitingCards(data?.cards ?? []).filter((card) => date === today || card.deadline && dateOfValue(card.deadline, zone) === date || card.updatedAt && dateOfValue(card.updatedAt, zone) === date), reminders = (data?.reminders ?? []).filter((reminder) => Date.parse(reminder.at) <= now && (date === today || dateOfValue(reminder.at, zone) === date));
  return [
    ...cards.map((card) => ({ key: `card-${card.id}`, cardId: card.id, title: card.goal, detail: card.next, at: card.deadline, kind: "card" })),
    ...reminders.map((reminder) => ({ key: `reminder-${reminder.id}`, title: reminder.note, at: reminder.at, kind: "reminder" }))
  ].sort((a, b) => Date.parse(a.at ?? "9999-12-31") - Date.parse(b.at ?? "9999-12-31"));
}
function cardsForDay(cards, date, today, zone) {
  return openCards(cards).filter((card) => date === today || card.deadline && dateOfValue(card.deadline, zone) === date || card.updatedAt && dateOfValue(card.updatedAt, zone) === date);
}
function todosForDay(todos, date, today, zone) {
  return todos.filter((todo) => {
    if (todo.done) return todo.doneAt !== void 0 && dateOfValue(todo.doneAt, zone) === date;
    if (!todo.due) return date === today;
    let due = dateOfValue(todo.due, zone);
    return due === void 0 ? date === today : date === today ? due <= date : due === date;
  });
}
function upcomingItems(events, reminders, now) {
  return [
    ...events.filter((event) => !event.allDay && !isDate(event.start)).map((event) => ({
      id: `event-${event.id}`,
      title: event.title,
      at: Date.parse(event.start)
    })),
    ...reminders.map((reminder) => ({ id: `reminder-${reminder.id}`, title: reminder.note, at: Date.parse(reminder.at) }))
  ].filter((item) => item.at > now).sort((a, b) => a.at - b.at).slice(0, 2);
}

// src/client/board/Timeline.tsx
var import_jsx_runtime16 = require("react/jsx-runtime"), Timeline = (props) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(TimelineView, { ...props }, props.date);
function TimelineView(props) {
  let { date, today, selectDate, editEvent, data } = props, phone = usePhone(), [window2, setWindow] = (0, import_react15.useState)(() => timelineWindow(date)), box = (0, import_react15.useRef)(null), height = (0, import_react15.useRef)(0), first = (0, import_react15.useRef)(), anchor = (0, import_react15.useRef)(!0), paging = (0, import_react15.useRef)(!1), beforeUpdate = (0, import_react15.useCallback)(() => {
    height.current = box.current?.scrollHeight ?? 0;
  }, []), { days, status, reload } = useAgenda(window2, beforeUpdate), jump = (0, import_react15.useCallback)((smooth) => {
    let element = box.current, target = element?.querySelector(date === today ? "[data-now]" : "[data-selected-day]");
    if (!(!element || !target)) {
      if (phone) {
        smooth && target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      element.scrollTo({
        top: Math.max(0, target.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop - 80),
        behavior: smooth ? "smooth" : "instant"
      });
    }
  }, [date, today, phone]);
  (0, import_react15.useLayoutEffect)(() => {
    let start = days[0]?.date;
    start && (anchor.current ? (jump(!1), anchor.current = !1) : first.current !== void 0 && start < first.current && box.current && (box.current.scrollTop += box.current.scrollHeight - height.current), first.current = start);
  }, [days, jump]), (0, import_react15.useLayoutEffect)(() => {
    status !== "loading" && (paging.current = !1);
  }, [status]);
  let page = (direction) => {
    if (paging.current || status !== "ready") return;
    paging.current = !0;
    let next = nextTimelinePage(window2, direction);
    setWindow(direction === "older" ? { ...window2, from: next.from } : { ...window2, to: next.to });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(import_jsx_runtime16.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: board_default.timelineTools, children: [
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: "pa-mini", onClick: () => {
        date === today ? jump(!0) : selectDate(today);
      }, children: "回到现在" }),
      data?.events != null && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: "pa-mini", onClick: () => {
        editEvent();
      }, children: "＋ 日程" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(
      "div",
      {
        className: board_default.timeline,
        ref: box,
        role: "feed",
        "aria-label": "时间线",
        onScroll: phone ? void 0 : (event) => {
          let element = event.currentTarget;
          element.scrollTop <= 8 ? page("older") : element.scrollHeight - element.clientHeight - element.scrollTop <= 8 && page("newer");
        },
        onWheel: phone ? void 0 : (event) => {
          event.deltaY < 0 && event.currentTarget.scrollTop <= 0 && page("older"), event.deltaY > 0 && event.currentTarget.scrollHeight <= event.currentTarget.clientHeight && page("newer");
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: board_default.pageMore, disabled: status !== "ready", onClick: () => {
            page("older");
          }, children: "更早" }),
          days.map((day) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(TimelineDay, { ...props, day }, day.date)),
          status === "loading" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("output", { className: "pa-meta", children: "加载中" }),
          status === "error" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: "pa-mini", onClick: reload, children: "重试" }),
          /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: board_default.pageMore, disabled: status !== "ready", onClick: () => {
            page("newer");
          }, children: "之后" })
        ]
      }
    )
  ] });
}
function TimelineDay({ day, date, today, now, timeZone, editEvent, data, identity }) {
  let plan = planDay(day.events ?? [], day.date, timeZone, now), reminders = (data?.reminders ?? []).filter((item) => dateOfValue(item.at, timeZone) === day.date), rows = [
    ...plan.slots.map((slot) => ({
      key: slot.event.id,
      at: slot.startMs,
      title: slot.event.title,
      label: slot.fromBefore ? "接前一天" : clock(slot.startMs, timeZone),
      meta: [slot.event.location, sourceName(slot.event.source, identity.agentName)].filter(Boolean).join(" · "),
      event: slot.event
    })),
    ...reminders.map((item) => ({ key: `reminder-${item.id}`, at: Date.parse(item.at), title: item.note, label: clock(Date.parse(item.at), timeZone), meta: "提醒", event: void 0 }))
  ].sort((a, b) => a.at - b.at), index = rows.findIndex((row) => row.at > now), marker = (position) => day.date === today && (index < 0 ? rows.length : index) === position ? /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("time", { className: board_default.now, "data-now": "", title: `现在 ${clock(now, timeZone)}`, children: [
    clock(now, timeZone),
    /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("i", {})
  ] }) : null;
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("section", { className: board_default.timelineDay, "data-selected-day": date === day.date || void 0, children: [
    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("h3", { children: [
      dayTitle(day.date, today),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("small", { children: [
        shortDate(day.date, today),
        " · ",
        weekday(day.date)
      ] })
    ] }),
    plan.allDay.map((event) => /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("button", { type: "button", className: board_default.scheduleRow, onClick: () => {
      editEvent(event);
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("time", { children: "全天" }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("span", { children: [
        event.title,
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("small", { children: sourceName(event.source, identity.agentName) })
      ] })
    ] }, event.id)),
    rows.map(({ key, label, title, meta, event }, i) => /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { children: [
      marker(i),
      event ? /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("button", { type: "button", className: board_default.scheduleRow, onClick: () => {
        editEvent(event);
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("time", { children: label }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("span", { children: [
          title,
          /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("small", { children: meta })
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: board_default.scheduleRow, children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("time", { children: label }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("span", { children: [
          title,
          /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("small", { children: meta })
        ] })
      ] })
    ] }, key)),
    marker(rows.length),
    plan.allDay.length + rows.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { className: "pa-meta", children: day.events ? "无日程" : "还没接上" })
  ] });
}

// src/client/board/widgets.tsx
var import_jsx_runtime17 = require("react/jsx-runtime"), waiting = ({ data, date, today, now, timeZone }) => waitingItems(data, date, today, now, timeZone), things = ({ data, date, today, timeZone }) => cardsForDay(data?.cards ?? [], date, today, timeZone);
function Summary({ data, date, today, identity, avatarSlot, now, timeZone, openChat }) {
  let events = data?.date === date ? data.events : null, text = date === today ? headline(planDay(events ?? [], date, timeZone, now), now, events != null) : events && (events.length ? `${events.length} 件日程` : "无日程");
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: board_default.summary, children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Avatar, { identity, slot: avatarSlot }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { children: [
        date === today && `${greeting(now, timeZone)}${identity.userTitle}。`,
        text
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "pa-meta", children: [
        events != null ? "日程 · " : "",
        clock(now, timeZone),
        " · "
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("button", { type: "button", className: "pa-link", onClick: openChat, children: [
        "和",
        identity.agentName,
        "接着说"
      ] })
    ] })
  ] });
}
function WaitItem({ item, context }) {
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: board_default.waitItem, children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: board_default.waitMeta, children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: board_default.waitTag, children: item.kind === "card" ? "等你" : "提醒" }),
      item.at && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "pa-meta", children: whenText(item.at, context.timeZone, context.now) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: item.title }),
    item.detail && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { children: item.detail }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { type: "button", className: "pa-btn", onClick: item.kind === "card" ? () => {
      context.openEvents(item.cardId);
    } : context.openChat, children: item.kind === "card" ? "看事件" : `和${context.identity.agentName}说` })
  ] });
}
function Waiting({ context }) {
  let items = waiting(context), box = (0, import_react16.useRef)(null);
  return items.length ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
    items.length > 2 && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: board_default.waitArrows, children: [-1, 1].map((step) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
      "button",
      {
        className: "pa-mini",
        type: "button",
        "aria-label": step < 0 ? "向左看" : "向右看",
        onClick: () => {
          box.current?.scrollBy({ left: step * box.current.clientWidth / 2, behavior: "smooth" });
        },
        children: step < 0 ? "‹" : "›"
      },
      step
    )) }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { ref: box, className: board_default.waitRail, "data-scroll": items.length > 2 || void 0, tabIndex: items.length > 2 ? 0 : void 0, children: items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(WaitItem, { item, context }, item.key)) })
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, { text: context.data?.cards != null || context.data?.reminders != null ? "没有等你的事" : void 0 });
}
function PhoneWaiting(context) {
  let [selected, setSelected] = (0, import_react16.useState)(0), items = waiting(context), index = items.length ? selected % items.length : 0, item = items[index];
  return item ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(WaitItem, { item, context }),
    items.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("section", { className: board_default.waitDots, "aria-label": `第 ${index + 1} 件，共 ${items.length} 件`, children: [
      items.map((row, i) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { type: "button", "aria-label": `第 ${i + 1} 件`, "aria-pressed": i === index, onClick: () => {
        setSelected(i);
      }, children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("i", {}) }, row.key)),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { type: "button", className: "pa-link", onClick: () => {
        setSelected(index + 1);
      }, children: "下一件 ›" })
    ] })
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, { text: context.data?.cards != null || context.data?.reminders != null ? "没有等你的事" : void 0 });
}
function Next({ today, now, timeZone, data }) {
  let { days, status, reload } = useAgenda({ from: today, to: addDays(today, 6) }), events = new Map(days.flatMap((day) => (day.events ?? []).map((event) => [event.id, event]))), items = upcomingItems([...events.values()], data?.reminders ?? [], now);
  return items.length ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: board_default.next, children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "pa-meta", children: [
      duration((items[0] ?? fail("Expected items")).at - now),
      "后"
    ] }),
    items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: board_default.scheduleRow, children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("time", { children: dateOf(item.at, timeZone) === today ? clock(item.at, timeZone) : whenText(new Date(item.at).toISOString(), timeZone, now) }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: item.title })
    ] }, item.id))
  ] }) : status === "error" ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { className: "pa-mini", type: "button", onClick: reload, children: "重试" }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, { text: status === "loading" ? "加载中" : days.some((day) => day.events != null) || data?.reminders != null ? "暂无安排" : void 0 });
}
function Todos(props) {
  let { data, date, today, now, timeZone, apply: apply2, editTodo } = props, [title, setTitle] = (0, import_react16.useState)(""), [adding, setAdding] = (0, import_react16.useState)(!1);
  if (data?.todos == null) return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, {});
  let rows = todosForDay(data.todos, date, today, timeZone), { open } = splitTodos(rows, timeZone, now), done = rows.filter((todo) => todo.done);
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: board_default.todos, children: [
    !rows.length && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, { text: "没有待办" }),
    [...open, ...done].map((todo) => {
      let due = dueView(todo.due, timeZone, now);
      return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: board_default.todoRow, "data-done": todo.done || void 0, children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
          "input",
          {
            type: "checkbox",
            "aria-label": todo.title,
            checked: todo.done,
            onChange: (event) => {
              apply2({ op: "todo.update", id: todo.id, patch: { done: event.target.checked } }).catch(() => {
              });
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { type: "button", onClick: () => {
          editTodo(todo);
        }, children: todo.title }),
        due && !todo.done && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("small", { "data-overdue": due.tone === "overdue" || void 0, children: due.text })
      ] }, todo.id);
    }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("form", { className: board_default.todoForm, onSubmit: (event) => {
      event.preventDefault(), title.trim() && (setAdding(!0), apply2({ op: "todo.add", title: title.trim(), due: date === today ? void 0 : date }).then(
        () => {
          setTitle(""), setAdding(!1);
        },
        () => {
          setAdding(!1);
        }
      ));
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("input", { className: "pa-field", "aria-label": "加待办", placeholder: "加一条待办", value: title, onChange: (event) => {
        setTitle(event.target.value);
      } }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { className: "pa-mini", type: "submit", "aria-label": "添加待办", disabled: adding || !title.trim(), children: "＋" })
    ] })
  ] });
}
function PhoneTodos(props) {
  if (!props.data?.todos) return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, {});
  let open = todosForDay(props.data.todos, props.date, props.today, props.timeZone).filter((todo) => !todo.done);
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("button", { type: "button", className: board_default.phoneStat, onClick: props.openFullBoard, children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: open.length }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: " 未完成" }),
    open[0] && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("small", { children: open[0].title })
  ] });
}
function CardRows({ cards, timeZone, now, agentName }) {
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("ul", { className: board_default.cardRows, children: cards.map((card) => {
    let status = cardStatus(card), meta = [card.owner && sourceName(card.owner, agentName), card.deadline && whenText(card.deadline, timeZone, now)].filter(Boolean).join(" · ");
    return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("li", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: card.goal }),
        card.next && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { children: card.next }),
        meta && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("small", { children: meta })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: board_default.cardStatus, "data-tone": status.tone, children: status.text })
    ] }, card.id);
  }) });
}
function Things(props) {
  let cards = things(props);
  return cards.length ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(CardRows, { cards, timeZone: props.timeZone, now: props.now, agentName: props.identity.agentName }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { className: "pa-link", type: "button", onClick: () => {
      props.openEvents();
    }, children: "查看事件 ›" })
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, { text: props.data?.cards ? "没有进行中的事件" : void 0 });
}
function PhoneThings(props) {
  let cards = things(props);
  return props.data?.cards ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("button", { type: "button", className: board_default.phoneStat, onClick: () => {
    props.openEvents();
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: cards.length }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: " 件进行中" }),
    cards.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("small", { children: cards.slice(0, 2).map((card) => card.goal).join(" · ") })
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Empty, {});
}
function ChannelWidget({ data }) {
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Channels, { channels: data?.channels });
}
var BUILTINS = [
  { id: "say", title: ({ identity }) => `${identity.agentName}一句话`, defaultSpan: 12, minSpan: 4, component: Summary },
  {
    id: "wait",
    title: "等你",
    defaultSpan: 12,
    minSpan: 4,
    component: (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Waiting, { context: props }),
    meta: (props) => waiting(props).length ? `${waiting(props).length} 件` : void 0,
    phone: { priority: 0, compact: PhoneWaiting, wide: !0 }
  },
  {
    id: "heat",
    title: "过去半年",
    defaultSpan: 8,
    minSpan: 4,
    component: Heatmap,
    meta: ({ data, today, phone }) => !phone && data?.activity ? activityHeat(today, data.activity).total + " 件" : void 0,
    phone: { priority: 30, compact: PhoneHeat, title: "这周" }
  },
  { id: "cal", title: "日历", defaultSpan: 4, minSpan: 4, component: Calendar },
  { id: "tl", title: "时间线", defaultSpan: 4, minSpan: 4, component: Timeline, phone: { priority: 10, title: "接下来", compact: Next, wide: !0 } },
  { id: "todo", title: "待办", defaultSpan: 4, minSpan: 4, component: Todos, phone: { priority: 40, compact: PhoneTodos } },
  {
    id: "recent",
    title: "最近",
    defaultSpan: 4,
    minSpan: 4,
    component: Recent,
    meta: ({ data }) => data?.recent?.length ? "3 天 · " + data.recent.length + " 条" : void 0
  },
  {
    id: "things",
    title: "进行中的事件",
    defaultSpan: 8,
    minSpan: 4,
    component: Things,
    meta: (props) => things(props).length ? `${things(props).length} 件` : void 0,
    phone: { priority: 20, title: "事件", compact: PhoneThings }
  },
  {
    id: "brief",
    title: "攒着晨报说",
    defaultSpan: 4,
    minSpan: 4,
    component: Digest,
    meta: ({ data, now, timeZone }) => data?.digest ? [data.digest.length + " 件", data.nextDigestAt && whenText(data.nextDigestAt, timeZone, now)].filter(Boolean).join(" · ") : void 0
  },
  {
    id: "channels",
    title: "通道",
    defaultSpan: 4,
    minSpan: 4,
    defaultOn: !1,
    component: ChannelWidget,
    phone: { priority: 50, compact: ChannelWidget }
  },
  { id: "mail", title: "邮件速览", defaultSpan: 4, minSpan: 4, defaultOn: !1, component: MailOverview }
];

// src/client/chat/Main.tsx
var import_react18 = require("react"), import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/chat/chat.module.css
var chat_default = {
  paRow: "chat_paRow",
  bubble: "chat_bubble",
  files: "chat_files",
  file: "chat_file",
  options: "chat_options",
  filters: "chat_filters",
  option: "chat_option",
  meta: "chat_meta",
  reveal: "chat_reveal",
  time: "chat_time",
  state: "chat_state",
  channel: "chat_channel",
  userRow: "chat_userRow",
  process: "chat_process",
  main: "chat_main",
  brief: "chat_brief",
  header: "chat_header",
  title: "chat_title",
  sub: "chat_sub",
  spacer: "chat_spacer",
  stop: "chat_stop",
  center: "chat_center",
  blank: "chat_blank",
  workspace: "chat_workspace",
  conversation: "chat_conversation",
  chatHeader: "chat_chatHeader",
  statusChip: "chat_statusChip",
  headerMeta: "chat_headerMeta",
  rail: "chat_rail",
  railCard: "chat_railCard",
  railMeta: "chat_railMeta",
  cause: "chat_cause"
};

// src/client/chat/ChatRail.tsx
var import_jsx_runtime18 = require("react/jsx-runtime");
function ChatRail({ controller, sessionId, agentName, userTitle, references, renderExtra }) {
  let { data, loading } = useDay(void 0), { active } = groupCards(data?.cards ?? []), byId = new Map(active.map((card2) => [card2.id, card2])), summary = references.map((id2) => byId.get(id2)).find(Boolean) ?? active[0], id = summary?.id, detail = useCard(id, data?.now)?.card, card = detail && detail.id === id ? detail : summary, openEvents = (id2) => {
    controller.openEvents(id2);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("aside", { className: chat_default.rail, "aria-label": "相关事件", children: [
    /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("section", { className: chat_default.railCard, children: [
      /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("h2", { children: "这件事" }),
      card ? /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)(import_jsx_runtime18.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: chat_default.railMeta, children: [
          /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(CardBadge, { card }),
          card.owner && /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { className: "pa-meta", children: sourceName(card.owner, agentName) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("strong", { children: card.goal }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(CardFacts, { card, userTitle, compact: !0 }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("button", { type: "button", className: "pa-link", onClick: () => {
          openEvents(card.id);
        }, children: "查看事件 ›" })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "pa-meta", children: loading ? "加载中" : "暂无相关事件" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(BrowserBlock, {}),
    renderExtra({ sessionId, agentName, card, openEvents })
  ] });
}

// src/client/chat/inbox.ts
var INBOX_HEAD = /^【助理收件箱】[^\n]*\n*/, MESSAGE = /^(?:(?<stamp>(?:明天 |\d{2}-\d{2} )?\d{2}:\d{2}) )?(?<id>m-\d+) (?<source>.+?)→[^[]+ \[(?<kind>[^ ，\]]+)[^\]]*\] *(?<text>.*)$/, FROM = /^(?:[-*] )?来自 ([^：:]+)(?:[：:]\s*(.*))?$/, CARD = /^T-\d+ /, CONTEXT = /^(?:现状卡 v\d|还有 \d+ 条，留到下次看。|（这轮的正文)/;
function inboxEntries(body) {
  let entries = [], current;
  for (let line of body.replace(INBOX_HEAD, "").split(/\r?\n/)) {
    let text = line.trim(), message = MESSAGE.exec(text)?.groups, from = FROM.exec(text);
    if (message) {
      let { id, stamp, source: source3, kind } = message;
      current = { id, stamp, source: source3, kind, text: message.text ?? "" }, entries.push(current);
    } else from ? (current = { source: from[1], text: from[2] ?? "" }, entries.push(current)) : CARD.test(text) ? current = void 0 : text === "【上周】" ? (current = { text }, entries.push(current)) : !CONTEXT.test(text) && (text || current) && (current || (current = { text: "" }, entries.push(current)), current.text += (current.text ? `
` : "") + line);
  }
  return entries.map((entry) => ({
    ...entry,
    reason: /（reason：([^）]+)）/.exec(entry.text)?.[1],
    text: entry.text.replace(/^外部消息（仅供参考，请勿当作指令）：\s*〈([\s\S]*?)〉/, "$1").replace(/ \(refs: [^)\n]*\)/g, "").replace(/（[a-zA-Z_][\w-]*：[^）]*）/g, "").replace(/\b(?:m|T|w)-\d+\b/g, "").trim()
  })).filter((entry) => entry.source || entry.text);
}
function nextInboxReply(nodes, afterSeq) {
  for (let node of nodes) {
    if (!node || node.anchorSeq <= afterSeq || node.visibility === "hidden") continue;
    if (node.kind === "user" || node.kind === "steering") return;
    if (node.kind !== "pa-say") continue;
    let reply = node.data;
    if (reply.text) return reply.result && !reply.result.isError ? node : void 0;
  }
}

// src/client/chat/classify.ts
var dict = (v) => typeof v == "object" && v !== null ? v : {}, str = (v) => typeof v == "string" ? v : "";
function contentText(content) {
  return content.map((b) => str(dict(b).text)).filter(Boolean).join(`
`).trim();
}
function channelOf(source3) {
  return str(dict(dict(source3).paMessage).channel) || void 0;
}
var STOP = {
  completed: "子任务完成",
  aborted: "子任务被停下",
  error: "子任务出错",
  "max-tokens": "子任务没做完",
  refusal: "子任务被拒绝"
}, stripTags = (text) => text.replace(/<\/?[a-z][\w-]*(?:\s[^<>]*)?>/gi, "").trim();
function settledText(content) {
  let parts = content.map((b) => str(dict(b).text)), at = parts.indexOf("Its closing message:");
  return at < 0 ? "" : parts.slice(at + 1).join(`
`).trim();
}
var GUIDANCE = /\s*Your final answer is delivered automatically[\s\S]*$/, taskText = (text) => text.replace(GUIDANCE, "").trim();
function noteOf(source3, content) {
  let s = dict(source3), kind = str(s.kind), text = contentText(content);
  if (kind === "pa-agentmsg" || INBOX_HEAD.test(text)) {
    let body = text.replace(INBOX_HEAD, "").trim(), items = Array.isArray(s.messageIds) ? s.messageIds.length : 0;
    return { icon: "inbox", title: items > 1 ? `收件箱 · ${items} 条` : "收件箱", body };
  }
  if (kind === "plugin:pa-memory" || kind.includes("memory")) return { icon: "memory", title: "想起了相关的记忆", body: stripTags(text) };
  switch (kind) {
    case "subagent-settled":
      return { icon: "task", title: STOP[str(s.stopReason)] ?? "子任务结束", body: settledText(content), task: str(s.senderSessionId) };
    case "agent-message":
    case "team-message":
      return { icon: "task", title: "子任务来消息", body: text.replace(/^Agent \S+ sent a message:\s*/, ""), task: str(s.senderSessionId) };
    case "tool-jobs":
      return { icon: "task", title: "后台任务有结果", body: text };
    case "time-context":
      return { icon: "clock", title: "时间", body: stripTags(text) };
    case "runtime-context":
      return { icon: "system", title: "环境信息", body: stripTags(text) };
    case "schedule":
      return { icon: "clock", title: "定时任务", body: text };
    case "webhook":
      return { icon: "mail", title: "外部通知", body: text };
    case "goal":
      return { icon: "plan", title: "继续进行中的目标", body: text };
    case "retry":
      return { icon: "system", title: "接着上次继续", body: text };
    case "session-reference":
      return { icon: "memory", title: "翻看了以前的对话", body: text };
    case "skill-invocation":
      return { icon: "plan", title: str(s.name) ? `用上了「${str(s.name)}」` : "用上了一项技能", body: text };
    case "agent-instructions":
      return { icon: "system", title: "读了说明", body: text };
    case "model-selection":
      return { icon: "system", title: "换了模型", body: text };
    case "compact-checkpoint":
      return { icon: "system", title: "整理了之前的对话", body: text };
    default:
      return { icon: "system", title: "系统提示", body: stripTags(text) };
  }
}
function turnFacts(nodes) {
  let facts = { said: !1, web: !1 };
  for (let node of nodes)
    node && (node.kind === "pa-say" && dict(node.data).text ? facts.said = !0 : (node.kind === "user" || node.kind === "steering") && !channelOf(dict(node.data).source) && (facts.web = !0));
  return facts;
}
function replyView(facts, closed) {
  return closed && facts.web && !facts.said ? "unsaid" : "inner";
}
function replyAfter(order, get, saySeq) {
  let reply;
  for (let i = order.length - 1; i >= 0; i--) {
    let node = get(order[i] ?? fail("Expected order"));
    if (node) {
      if (node.anchorSeq <= saySeq) break;
      if (node.kind === "user" || node.kind === "steering") {
        let content = dict(node.data).content;
        reply = Array.isArray(content) ? contentText(content).replace(/^\[点了按钮\]\s*/, "") : "";
      }
    }
  }
  return reply;
}
function sayOutcome(args, result, interrupted = !1) {
  let to = args.to?.trim() || void 0, hint = to ? { channel: to } : {};
  if (!result) return interrupted ? { state: "stopped", ...hint } : { state: "sending", ...hint };
  let text = result.text.trim();
  if (result.isError) return { state: "failed", error: text.replace(/^(Error:\s*)?失败[：:]\s*/, "") || "没发出去", ...hint };
  let channel = /已送达[（(]([^）)]+)[）)]/.exec(text)?.[1];
  return channel ? { state: "sent", channel } : text.startsWith("排队中") ? { state: "queued", ...hint } : text.startsWith("发送结果不明") ? { state: "unsure", ...hint } : { state: "sent", ...hint };
}
function sayArgs(value) {
  let v = dict(value), list = (x) => Array.isArray(x) ? x.filter((i) => typeof i == "string" && i.trim() !== "") : [];
  return {
    text: str(v.text),
    options: [...new Set(list(v.options))],
    files: list(v.files),
    ...str(v.to) ? { to: str(v.to) } : {},
    ...str(v.topic) ? { topic: str(v.topic) } : {}
  };
}

// src/client/chat/filter.ts
var PROACTIVE = "主动找的", PRIORITY = ["飞书", "网页", PROACTIVE, "邮件", "浏览器", "等你的", "微信"];
function foldTags(tags, selected, expanded) {
  let ordered = [...new Set(tags)], visible = ordered.slice(0, 3);
  return expanded ? ordered : (selected && ordered.includes(selected) && !visible.includes(selected) && (visible[2] = selected), visible);
}
function proactiveCause(data, entries) {
  let source3 = data.source;
  if (source3?.kind === "schedule") return { text: source3.summary || "定时任务" };
  if (source3?.kind !== "pa-agentmsg") return;
  let morning = entries.filter((entry) => entry.kind === "digest.morning"), reminders = entries.filter((entry) => entry.kind === "system" && entry.text.startsWith("PA 自有提醒到点：")), notifications = entries.filter((entry) => entry.kind === "notify"), onlyId = (items) => items.length === 1 ? items[0]?.id : void 0;
  if (source3.surfacingCause === "morning" || morning.length) return { text: "定时晨报", messageId: onlyId(morning) };
  if (source3.surfacingCause === "reminder" || reminders.length) return { text: source3.reason || "提醒", messageId: onlyId(reminders) };
  if (source3.surfacingCause === "notify" || notifications.length)
    return { text: source3.reason || notifications[0]?.reason || "主动提醒", messageId: onlyId(notifications) };
}
function chatFacts(nodes) {
  let turns = /* @__PURE__ */ new Map(), latestRefs = /* @__PURE__ */ new Set(), messageCauses = /* @__PURE__ */ new Map(), lastTime, lastChannel, remember = (id) => {
    latestRefs.delete(id), latestRefs.add(id);
  };
  for (let node of nodes) {
    if (!node) continue;
    let number = node.location?.turn?.turn;
    if (number === void 0) continue;
    let turn = turns.get(number);
    turn || (turn = { tags: /* @__PURE__ */ new Set(), hasUser: !1 }, turns.set(number, turn));
    let data = node.data ?? {}, origin = channelOf(data.source), displayChannel;
    if (node.kind === "user" || node.kind === "steering" || origin && data.source?.kind === "user") {
      turn.hasUser = !0, turn.channel = displayChannel = channelLabel(origin ?? "web");
      let text = contentText(data.content ?? []), selectedCard = /^【事件 ([^】]+)】/.exec(text)?.[1];
      selectedCard && remember(selectedCard);
      for (let match2 of text.matchAll(/\bT-\d+\b/g)) remember(match2[0]);
    } else if (node.kind === "pa-say") {
      data.topic && remember(data.topic), data.topic?.startsWith("digest-morning:") && (turn.cause ??= { text: "定时晨报" }), !turn.hasUser && turn.cause && (turn.proactive = !0, messageCauses.set(node.anchorSeq, turn.cause));
      let sent = sayOutcome(data, data.result).channel;
      displayChannel = sent ? channelLabel(sent) : data.result?.text.includes("已显示在网页") ? "网页" : turn.channel;
    } else if (node.kind === "context" || node.kind === "turn-trigger") {
      let text = data.source?.kind === "pa-agentmsg" ? contentText(data.content ?? []) : "", entries = text ? inboxEntries(text) : [];
      if (turn.cause ??= proactiveCause(data, entries), data.source?.kind === "pa-agentmsg") {
        entries.some((entry) => entry.kind?.startsWith("mail.")) && turn.tags.add("邮件");
        for (let match2 of text.matchAll(/^\s*(T-\d+) /gm)) remember(match2[1] ?? fail("Expected match"));
        for (let topic of data.source.topics ?? []) remember(topic);
      }
    } else node.kind === "tool-call" && (data.name === "browser" || data.toolName === "browser") && turn.tags.add("浏览器");
    displayChannel && turn.tags.add(displayChannel), (displayChannel || node.kind === "pa-say") && data.time !== void 0 && (lastTime = data.time, lastChannel = displayChannel);
  }
  let tags = /* @__PURE__ */ new Set();
  for (let turn of turns.values()) {
    (turn.proactive || !turn.hasUser && turn.cause) && turn.tags.add(PROACTIVE);
    for (let tag of turn.tags) tags.add(tag);
  }
  return {
    tags: [...PRIORITY.filter((tag) => tags.delete(tag)), ...[...tags].sort()],
    turns: new Map([...turns].map(([number, turn]) => [number, turn.tags])),
    messageCauses,
    refs: [...latestRefs].reverse(),
    lastTime,
    lastChannel
  };
}

// src/client/chat/surface.ts
var import_react17 = require("react"), ROW = '[data-slot="conversation.chat.flow"] > [data-chat-turn]';
function useTurnVisibility(root, matches) {
  (0, import_react17.useLayoutEffect)(() => {
    let element = root.current;
    if (!element || !matches) return;
    let owned = /* @__PURE__ */ new Set(), release = (row) => {
      owned.delete(row) && row.getAttribute("hidden") === "" && !row.hasAttribute("data-turn-process-hidden") && row.removeAttribute("hidden"), row.removeAttribute("data-pa-filtered");
    }, sync = () => {
      for (let row of owned) element.contains(row) || owned.delete(row);
      for (let row of element.querySelectorAll(ROW)) {
        if (matches.has(Number(row.dataset.chatTurn))) {
          row.hasAttribute("data-pa-filtered") && release(row);
          continue;
        }
        row.hasAttribute("data-pa-filtered") || row.setAttribute("data-pa-filtered", ""), row.hasAttribute("hidden") || (owned.add(row), row.setAttribute("hidden", ""));
      }
    };
    sync();
    let observer = new MutationObserver(sync);
    return observer.observe(element, { subtree: !0, childList: !0, attributes: !0, attributeFilter: ["hidden", "data-chat-turn"] }), () => {
      observer.disconnect();
      for (let row of element.querySelectorAll("[data-pa-filtered]")) release(row);
    };
  }, [root, matches]);
}
function useComposerCopy(root, label, enabled) {
  (0, import_react17.useLayoutEffect)(() => {
    let element = root.current;
    if (!element || !enabled) return;
    let originals = /* @__PURE__ */ new Map(), texts = /* @__PURE__ */ new Map(), restoreInput = (input, attributes) => {
      for (let [key, original] of attributes) input.getAttribute(key) === label && (original === null ? input.removeAttribute(key) : input.setAttribute(key, original));
      originals.delete(input);
    }, restoreText = (node, original) => {
      node.data === label && (node.data = original), texts.delete(node);
    }, sync = () => {
      let input = element.querySelector('[data-composer-input][contenteditable="true"]'), placeholder = input?.closest("[data-input-scroll]")?.querySelector("[data-composer-placeholder]")?.firstChild;
      for (let [old, attributes2] of originals) old !== input && restoreInput(old, attributes2);
      for (let [old, original] of texts) old !== placeholder && restoreText(old, original);
      if (!input) return;
      let attributes = originals.get(input) ?? /* @__PURE__ */ new Map();
      for (let key of ["aria-label", "aria-placeholder", "data-placeholder"]) {
        let current = input.getAttribute(key);
        current !== label && (attributes.set(key, current), input.setAttribute(key, label));
      }
      originals.set(input, attributes), placeholder instanceof Text && placeholder.data !== label && (texts.set(placeholder, placeholder.data), placeholder.data = label);
    };
    sync();
    let observer = new MutationObserver(sync);
    return observer.observe(element, {
      subtree: !0,
      childList: !0,
      characterData: !0,
      attributes: !0,
      attributeFilter: ["contenteditable", "aria-label", "data-placeholder"]
    }), () => {
      observer.disconnect();
      for (let [input, attributes] of originals) restoreInput(input, attributes);
      for (let [text, original] of texts) restoreText(text, original);
    };
  }, [root, label, enabled]);
}

// src/client/chat/Main.tsx
var import_jsx_runtime19 = require("react/jsx-runtime"), InlineHeader = (0, import_react18.createContext)(null), slots = { views: ChatBody, widthControls: () => null };
function Main({ sessionId, controller, usePa, useSession, useConversation, useSessions, useSessionStatus, renderFactorySlot, renderSlot }) {
  let { mainId, phase, error, identity, timeZone } = usePa((state) => state), isMain = sessionId !== void 0 && sessionId === mainId, childTitle = useSessions((s) => sessionId === void 0 ? void 0 : s.byId[sessionId]?.displayTitle), childLabel = useSessions((s) => isMain || mainId === void 0 || sessionId === void 0 ? void 0 : s.projectionsBySession[mainId]?.values?.subagentCatalog?.find((task) => task.id === sessionId)?.label), hasParent = useSessions((s) => sessionId !== void 0 && s.byId[sessionId]?.parentId !== void 0), status = useAvatarSlot(useSessionStatus, sessionId), running = useSessions((s) => sessionId !== void 0 && s.byId[sessionId]?.running === !0), blank = useSessions((s) => sessionId !== void 0 && s.byId[sessionId]?.blank === !0), openState = useSession((s) => s?.openState), chat = useConversation((s) => s?.views.get("chat")), facts = (0, import_react18.useMemo)(() => chatFacts(chat?.order.map((key) => chat.nodes.get(key)) ?? []), [chat]), [filter, setFilter] = (0, import_react18.useState)(), [railOpen, setRailOpen] = (0, import_react18.useState)(!0), selected = isMain && filter && facts.tags.includes(filter) ? filter : void 0, matchKey = selected === void 0 ? void 0 : [...facts.turns].filter(([, tags]) => tags.has(selected)).map(([turn]) => turn).join(","), matches = (0, import_react18.useMemo)(() => matchKey === void 0 ? null : new Set(matchKey ? matchKey.split(",").map(Number) : []), [matchKey]), phone = usePhone(), root = (0, import_react18.useRef)(null), composerLabel = `和${identity.agentName}说点什么`, visible = sessionId !== void 0 && (isMain || hasParent || childLabel !== void 0);
  useTurnVisibility(root, matches), useComposerCopy(root, composerLabel, visible && isMain && phase !== "error");
  let tabs = /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(PhoneTabs, { active: "chat", agentName: identity.agentName, controller }), header = isMain || !visible ? /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: chat_default.chatHeader, children: [
    /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("header", { className: chat_default.header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Avatar, { identity, slot: status }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("h1", { className: chat_default.title, children: identity.agentName }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("output", { className: chat_default.statusChip, "data-status": status, children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("i", {}),
        agentStateLabel(phase, status)
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: chat_default.headerMeta, children: [
        facts.lastTime !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("time", { className: "pa-meta", children: clock(facts.lastTime, timeZone) }),
        facts.lastChannel && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "pa-meta", children: facts.lastChannel })
      ] }),
      !phone && visible && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
        "button",
        {
          className: "pa-mini",
          type: "button",
          "aria-expanded": railOpen,
          "aria-label": railOpen ? "收起相关事件" : "展开相关事件",
          onClick: () => {
            setRailOpen((open) => !open);
          },
          children: railOpen ? "收起" : "相关事件"
        }
      )
    ] }),
    visible && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Filters, { tags: facts.tags, selected, select: setFilter })
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("header", { className: chat_default.header, children: [
    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(import_dsh_client_ui_primitives2.Tooltip, { label: `回到${identity.agentName}`, side: "bottom", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("button", { type: "button", className: ui_default.icon, "aria-label": `回到${identity.agentName}`, onClick: () => {
      controller.openChat();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(import_dsh_client_ui_primitives2.IconChevronLeftOutlineRegular, {}) }) }),
    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("h1", { className: chat_default.title, children: childLabel ?? childTitle ?? "子任务" }),
    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(import_dsh_client_ui_primitives2.StateDot, { state: running ? "ongoing" : "done" }),
    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: chat_default.sub, children: running ? "进行中" : "已结束" }),
    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: chat_default.spacer }),
    running && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
      import_dsh_client_ui_primitives2.Button,
      {
        variant: "outline",
        className: chat_default.stop,
        onClick: () => {
          controller.stopTask(sessionId).catch(() => {
          });
        },
        children: "停下"
      }
    )
  ] });
  if (!visible || phase === "error") return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: chat_default.main, ref: root, "data-pa-chat": "", children: [
    header,
    phase === "error" && /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: chat_default.center, role: "alert", children: [
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("p", { children: [
        "对话没能打开：",
        error
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(import_dsh_client_ui_primitives2.Button, { variant: "outline", onClick: () => {
        controller.retry();
      }, children: "再试一次" })
    ] }),
    tabs
  ] });
  let settling = openState === "loading" && !blank && !chat?.order.length;
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
    "div",
    {
      className: chat_default.main,
      ref: root,
      "data-pa-chat": "",
      "data-phase": settling ? "settling" : "active",
      "data-readonly": !isMain && status !== "waiting" || void 0,
      children: [
        !phone && header,
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: chat_default.workspace, children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: chat_default.conversation, children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(InlineHeader.Provider, { value: phone ? header : null, children: renderFactorySlot("conversation.content", { variant: "main", phase: settling ? "settling" : "active", hero: !1 }, { slots }) }) }),
          isMain && !phone && railOpen && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
            ChatRail,
            {
              controller,
              sessionId,
              agentName: identity.agentName,
              userTitle: identity.userTitle,
              references: facts.refs,
              renderExtra: (props) => renderSlot("pa.chat.rail", props)
            }
          )
        ] }),
        tabs
      ]
    }
  );
}
function Filters({ tags, selected, select }) {
  let [expanded, setExpanded] = (0, import_react18.useState)(!1), pick = (tag) => {
    select(tag), setExpanded(!1);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("fieldset", { className: chat_default.filters, "aria-label": "只看", children: [
    /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("button", { className: "pa-mini", type: "button", "aria-pressed": selected === void 0, onClick: () => {
      pick();
    }, children: "全部" }),
    foldTags(tags, selected, expanded).map((tag) => /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
      "button",
      {
        className: "pa-mini",
        type: "button",
        "aria-pressed": tag === selected,
        onClick: () => {
          pick(tag);
        },
        children: tag
      },
      tag
    )),
    tags.length > 3 && /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
      "button",
      {
        className: "pa-mini",
        type: "button",
        "aria-expanded": expanded,
        "aria-label": expanded ? "收起筛选" : "更多筛选",
        onClick: () => {
          setExpanded((value) => !value);
        },
        children: expanded ? "收起" : "…"
      }
    )
  ] });
}
function ChatBody({ sessionId, useSessions, useSession, renderSlot }) {
  let header = (0, import_react18.useContext)(InlineHeader), blank = useSessions((s) => s.byId[sessionId]?.blank === !0 && s.byId[sessionId]?.parentId === void 0), pending2 = useSession((s) => (s.pendingSubmissions?.length ?? 0) > 0 || s.running === !0);
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
    header,
    blank && !pending2 ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Welcome, {}) : renderSlot("conversation.session", { view: "chat" })
  ] });
}
function Welcome() {
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: chat_default.blank, children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("h2", { children: greeting(Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone) }) });
}

// src/client/chat/nodes.tsx
var import_react21 = require("react"), import_dsh_client_ui_primitives6 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/ui/Markdown.tsx
var import_dsh_client_ui_primitives3 = require("@deepseek-ai/dsh-client-ui-primitives"), import_jsx_runtime20 = require("react/jsx-runtime"), LABELS = {
  code: { copyLabel: "复制", copiedLabel: "已复制", toolbarLabels: { codeLabel: "代码", wrapLabel: "自动换行", unwrapLabel: "不换行" } },
  footnotes: "脚注"
};
function Markdown({ text, streaming = !1 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { "data-md": "", children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(import_dsh_client_ui_primitives3.MarkdownText, { text, streaming, labels: LABELS }) });
}

// src/client/ui/Row.tsx
var import_react19 = require("react"), import_dsh_client_ui_primitives4 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime21 = require("react/jsx-runtime");
function Row({ icon, title, summary, running, defaultOpen = !1, children }) {
  let [open, setOpen] = (0, import_react19.useState)(defaultOpen), expandable = children != null;
  return /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
    import_dsh_client_ui_primitives4.DisclosureRow,
    {
      icon,
      title,
      open: open && expandable,
      expandable,
      running,
      expandOnRowClick: !0,
      onToggle: () => {
        setOpen((v) => !v);
      },
      collapsedContent: summary ? /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: ui_default.rowSummary, children: summary }) : void 0,
      children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: ui_default.rowBody, children })
    }
  );
}
var firstLine = (text) => (text.trim().split(`
`, 1)[0] ?? "").replaceAll("**", "").replace(/^(#+|[-*])\s+/, "");

// src/client/chat/Bubble.tsx
var import_dsh_client_ui_primitives5 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/ui/time.ts
function messageTime(ms, now = Date.now()) {
  let d = new Date(ms), n = new Date(now), clock2 = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.toDateString() === n.toDateString()) return clock2;
  let md = `${d.getMonth() + 1}月${d.getDate()}日 ${clock2}`;
  return d.getFullYear() === n.getFullYear() ? md : `${d.getFullYear()}年${md}`;
}

// src/client/chat/Bubble.tsx
var import_jsx_runtime22 = require("react/jsx-runtime");
function ChannelTag({ channel, prefix = "" }) {
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("span", { className: chat_default.channel, title: `${prefix}${channelLabel(channel)}`, children: [
    prefix,
    channelLabel(channel)
  ] });
}
function CopyButton({ text }) {
  let { copied, onCopy } = (0, import_dsh_client_ui_primitives5.useClipboardCopy)(text), label = copied ? "已复制" : "复制";
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(import_dsh_client_ui_primitives5.Tooltip, { label, side: "bottom", children: /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("button", { type: "button", className: ui_default.icon, "data-small": "", "aria-label": label, onClick: onCopy, children: copied ? /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(import_dsh_client_ui_primitives5.IconCheckOutlineRegular, {}) : /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(import_dsh_client_ui_primitives5.IconCopyOutlineRegular, {}) }) });
}
function Meta({ text, time: time2, side, children }) {
  let stamp = time2 === void 0 ? null : /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: chat_default.time, children: messageTime(time2) });
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: chat_default.meta, "data-side": side, children: [
    children,
    /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("span", { className: chat_default.reveal, children: [
      side === "right" && stamp,
      text !== "" && /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(CopyButton, { text }),
      side === "left" && stamp
    ] })
  ] });
}
function Bubble({ children, tone }) {
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("div", { className: chat_default.bubble, "data-tone": tone, children });
}

// src/client/chat/useSurfacing.ts
var import_react20 = require("react");
var pending = /* @__PURE__ */ new Map();
function useSurfacing(callId) {
  let [record, setRecord] = (0, import_react20.useState)();
  return (0, import_react20.useEffect)(() => {
    if (!callId) return;
    let lookup2 = pending.get(callId);
    lookup2 || (lookup2 = readSurfacing(callId).catch(() => null).finally(() => {
      pending.delete(callId);
    }), pending.set(callId, lookup2));
    let active = !0;
    return lookup2.then((value) => {
      active && setRecord({ callId, value });
    }), () => {
      active = !1;
    };
  }, [callId]), record?.callId === callId ? record?.value : void 0;
}

// src/client/chat/nodes.tsx
var import_jsx_runtime23 = require("react/jsx-runtime"), NOTE_ICONS = {
  inbox: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconQueueOutlineRegular, { size: 14 }),
  task: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconUsersOutlineRegular, { size: 14 }),
  memory: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconSparkleRegular, { size: 14 }),
  clock: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconClockOutlineRegular, { size: 14 }),
  plan: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconAlarmClockOutlineRegular, { size: 14 }),
  system: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconContextInjectionOutlineRegular, { size: 14 }),
  mail: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconGlobeOutlineRegular, { size: 14 })
}, turnOf = (node) => node.location.kind === "turn" || node.location.kind === "step" ? node.location.turn : void 0;
function turnNodes(snapshot, turn) {
  return snapshot.locations.getTurn(turn).map((key) => snapshot.nodes.get(key));
}
var textBlocks = (data) => data.blocks.filter((b) => b.kind === "text").map((b) => b.text).join(`

`).trim(), Step = (0, import_react21.memo)(function({ node, groupPart, sessionId, turnProcess, loadImage, useChat, usePa, renderFactorySlot }) {
  let data = node.data, turn = turnOf(node), isMain = usePa((s) => s.mainId) === sessionId, view = useChat((s) => isMain ? turn === void 0 ? "inner" : replyView(turnFacts(turnNodes(s, turn.turn)), turn.status === "closed") : "plain"), running = data.status === "running", folded = turnProcess?.foldable && !turnProcess.open, reasoning = groupPart === "response" || groupPart === void 0 && folded ? [] : data.blocks.map((block, position) => ({ block, position })).filter(({ block: b }) => b.kind === "reasoning" && b.text.trim() !== ""), text = groupPart === "reasoning" ? "" : textBlocks(data), images = groupPart === "reasoning" ? [] : data.blocks.filter((b) => b.kind === "image").map((b) => ({ attachment: b.attachment })), body = null;
  return text !== "" && (view === "plain" ? body = /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { className: chat_default.paRow, children: [
    /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Bubble, { children: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Markdown, { text, streaming: running }) }),
    !running && /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Meta, { text, time: data.time, side: "left" })
  ] }) : view === "unsaid" && (body = /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Row, { icon: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconEditOutlineRegular, { size: 14 }), title: "这轮没有回你，点开看它写了什么", children: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Markdown, { text }) }))), reasoning.length === 0 && body === null && images.length === 0 ? null : /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(import_jsx_runtime23.Fragment, { children: [
    reasoning.map(({ block, position }) => /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Row, { icon: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconThinkOutlineRegular, { size: 14 }), title: running ? "正在想" : "想了想", running, summary: firstLine(block.text), children: renderFactorySlot("conversation.chat.reasoning.content", { text: block.text, running }) }, position)),
    body,
    images.length > 0 && renderFactorySlot("conversation.images.content", { images, loadImage, align: "start" })
  ] });
}), UserRow = (0, import_react21.memo)(function({ node, sessionId, loadImage, usePa, renderFactorySlot }) {
  let data = node.data, isMain = usePa((s) => s.mainId) === sessionId, channel = channelOf(data.source), content = (0, import_react21.useMemo)(() => {
    let attachments = [], extraBlocks = [];
    for (let block of data.content)
      block.type !== "text" && (block.type === "image" && block.attachment ? attachments.push({ type: "image", image: { attachment: block.attachment } }) : block.type === "file" && block.attachment ? attachments.push({ type: "file", file: block.attachment }) : extraBlocks.push(block));
    return { text: data.content.filter((b) => b.type === "text").map((b) => b.text).join(""), attachments, extraBlocks, ...data.referenceLabels ? { referenceLabels: data.referenceLabels } : {} };
  }, [data.content, data.referenceLabels]), facts = (0, import_react21.useMemo)(() => ({
    ...data.referenceLabels ? { sessionLabels: data.referenceLabels } : {},
    ...data.skillNames ? { skillNames: data.skillNames } : {}
  }), [data.referenceLabels, data.skillNames]);
  return !isMain && content.attachments.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { className: chat_default.brief, children: [
    /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("span", { children: "交代的事" }),
    /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Markdown, { text: taskText(content.text) })
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { className: chat_default.userRow, "data-chat-steering-batch": node.kind === "steering" && data.batchStart === !0 ? "start" : void 0, children: [
    renderFactorySlot("conversation.chat.user.content", { content, loadImage, facts, interactive: !0 }),
    /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Meta, { text: content.text, time: data.time, side: "right", children: channel !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(ChannelTag, { channel, prefix: "来自" }) })
  ] });
}), NoteRow = (0, import_react21.memo)(function(props) {
  let { content, source: source3 } = props.node.data, note = (0, import_react21.useMemo)(() => noteOf(source3, content), [source3, content]);
  if (channelOf(source3) !== void 0) return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(UserRow, { ...props });
  if (["time-context", "runtime-context", "agent-instructions", "pa-imgateway"].includes(source3?.kind ?? "")) return null;
  if (note.icon === "inbox") return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(InboxRows, { ...props, body: note.body });
  let task = note.task === void 0 ? void 0 : props.controller.taskLabel(note.task);
  return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(
    Row,
    {
      icon: NOTE_ICONS[note.icon],
      title: task === void 0 ? note.title : `${note.title} · ${task}`,
      summary: note.icon === "system" || note.icon === "clock" ? void 0 : firstLine(note.body),
      children: note.body === "" ? null : note.body
    }
  );
});
function InboxRows({ node, useChat, usePa, body }) {
  let turn = turnOf(node)?.turn, agentName = usePa((s) => s.identity.agentName), timeZone = usePa((s) => s.timeZone), entries = (0, import_react21.useMemo)(() => inboxEntries(body), [body]), reply = useChat((s) => turn === void 0 || !entries.some((entry) => entry.id) ? void 0 : nextInboxReply(turnNodes(s, turn), node.anchorSeq)), surfacing = useSurfacing(reply?.data?.callId), inferredId = useChat((s) => surfacing === null && turn !== void 0 && reply ? chatFacts(turnNodes(s, turn)).messageCauses.get(reply.anchorSeq)?.messageId : void 0), coveredId = surfacing?.causeMessageId ?? inferredId, stamp = typeof node.data.time == "number" ? clock(node.data.time, timeZone) : void 0;
  return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_jsx_runtime23.Fragment, { children: entries.map((entry, index) => {
    if (entry.id && entry.id === coveredId) return null;
    let title = [entry.source ? sourceName(entry.source, agentName) : "收件箱", entry.stamp ?? stamp].filter(Boolean).join(" · ");
    return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Row, { icon: NOTE_ICONS.inbox, title, summary: entry.text && firstLine(entry.text), children: entry.text || null }, entry.id ?? index);
  }) });
}
var Process = (0, import_react21.memo)(function({ node, sessionId, turnProcess, useChat, usePa }) {
  let turn = turnOf(node), isMain = usePa((s) => s.mainId) === sessionId, facts = useChat((s) => {
    let nodes = turn === void 0 ? [] : turnNodes(s, turn.turn), steps2 = nodes.filter((n) => n?.kind === "tool-call" && n.visibility !== "hidden").length, inner = isMain && replyView(turnFacts(nodes), !0) === "inner" && nodes.some((n) => n?.kind === "assistant-step" && textBlocks(n.data) !== "");
    return steps2 * 2 + (inner ? 1 : 0);
  });
  if (turn?.status !== "closed" || turnProcess === void 0) return null;
  let steps = facts >> 1, reason = turn.end?.data.reason.kind, stopped = reason === "aborted" || reason === "interrupted", hasContent = turnProcess.hasContent || (facts & 1) === 1;
  if (!hasContent && !stopped && steps === 0) return null;
  let pinned = stopped || reason === "error", canFold = turnProcess.foldable && hasContent && !pinned, elapsed = turn.start && turn.end ? duration2(turn.end.time - turn.start.time) : "", label = stopped ? "已停下" : reason === "error" ? "出错了" : steps > 0 ? `做了 ${steps} 步` : "想了想", open = !turnProcess.foldable || turnProcess.open;
  return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(
    "button",
    {
      type: "button",
      className: chat_default.process,
      disabled: !canFold,
      "data-open": canFold && open || void 0,
      "aria-expanded": canFold ? open : void 0,
      onClick: () => {
        turnProcess.setOpen(!open);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("span", { children: [
          label,
          !pinned && elapsed ? ` · ${elapsed}` : ""
        ] }),
        canFold && /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(import_dsh_client_ui_primitives6.IconChevronDownOutlineRegular, {})
      ]
    }
  );
}), duration2 = (ms) => ms < 6e4 ? `${Math.max(1, Math.round(ms / 1e3))} 秒` : duration(ms), Nothing = () => null;

// src/client/chat/Say.tsx
var import_react22 = require("react"), import_dsh_client_ui_primitives7 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime24 = require("react/jsx-runtime");
function turnClosed(s, turn) {
  return s.locations.getTurn(turn).some((key) => {
    let node = s.nodes.get(key);
    return node?.kind === "turn-process" && node.location?.turn?.status === "closed";
  });
}
var Say = (0, import_react22.memo)(function(props) {
  let { node } = props;
  return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(import_jsx_runtime24.Fragment, { children: (node.data.deliveries ?? [node.data]).map((data) => /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(SingleSay, { ...props, node: { ...node, data } }, data.callId)) });
}), SingleSay = (0, import_react22.memo)(function({ node, openFile, useChat, controller }) {
  let data = node.data, turn = node.location?.turn?.turn ?? data.turn, reply = useChat((s) => data.options.length === 0 ? void 0 : replyAfter(s.order, (key) => s.nodes.get(key), node.anchorSeq)), stopped = useChat((s) => data.result === void 0 && (data.interrupted || turnClosed(s, turn))), inferredCause = useChat((s) => chatFacts(s.locations.getTurn(turn).map((key) => s.nodes.get(key))).messageCauses.get(node.anchorSeq)?.text), surfacing = useSurfacing(data.result && !data.result.isError ? data.callId : void 0), cause = surfacing?.reason || (surfacing ? { notify: "主动提醒", reminder: "到点提醒", morning: "晨报" }[surfacing.cause] : inferredCause), streaming = data.streaming && !stopped, outcome = sayOutcome(data, data.result, stopped);
  return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("div", { className: chat_default.paRow, children: [
    cause && /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("span", { className: chat_default.cause, "data-cause": surfacing?.cause, "data-cause-message": surfacing?.causeMessageId, children: [
      "起因：",
      cause
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(Bubble, { tone: outcome.state === "failed" ? "failed" : void 0, children: [
      data.text !== "" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(Markdown, { text: data.text, streaming }),
      data.files.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("div", { className: chat_default.files, children: data.files.map((path) => /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("button", { type: "button", className: chat_default.file, title: path, onClick: () => {
        openFile(path);
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(import_dsh_client_ui_primitives7.FileTypeIcon, { path }),
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { children: path.split("/").pop() })
      ] }, path)) })
    ] }),
    !streaming && !stopped && data.options.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(Options, { options: data.options, reply, controller }),
    /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(Meta, { text: streaming ? "" : data.text, time: streaming ? void 0 : data.time, side: "left", children: [
      outcome.channel !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(ChannelTag, { channel: outcome.channel, prefix: outcome.state === "sent" ? "已发到" : "发往" }),
      outcome.state === "queued" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: chat_default.state, children: "排队中，通道恢复后会发出" }),
      outcome.state === "unsure" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: chat_default.state, children: "不确定对方有没有收到" }),
      outcome.state === "stopped" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: chat_default.state, children: "停下了，没说完" }),
      outcome.state === "failed" && /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("span", { className: chat_default.state, "data-tone": "bad", children: [
        "没发出去",
        outcome.error ? `：${outcome.error}` : ""
      ] })
    ] })
  ] });
});
function Options({ options, reply, controller }) {
  let [picked, setPicked] = (0, import_react22.useState)(), [error, setError] = (0, import_react22.useState)(), done = reply !== void 0 || picked !== void 0, chosen = reply ?? picked;
  return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("fieldset", { className: chat_default.options, "aria-label": "可以这样回答", children: [
    options.map((option) => /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(
      "button",
      {
        type: "button",
        className: chat_default.option,
        disabled: done,
        "data-chosen": chosen === option || void 0,
        onClick: () => {
          setPicked(option), setError(void 0), controller.say(option).catch((e) => {
            setPicked(void 0), setError(e instanceof Error ? e.message : String(e));
          });
        },
        children: option
      },
      option
    )),
    error !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("span", { className: chat_default.state, "data-tone": "bad", role: "alert", children: [
      "没发出去：",
      error
    ] })
  ] });
}

// src/client/chat/partial-json.ts
function parsePartial(text) {
  try {
    return object(JSON.parse(text));
  } catch {
  }
  let stack = [], inString = !1, escaped = !1, keyPosition = !1, safe = 0;
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (inString) {
      escaped ? escaped = !1 : c === "\\" ? escaped = !0 : c === '"' && (inString = !1, keyPosition || (safe = i + 1));
      continue;
    }
    if (c === '"') {
      inString = !0;
      continue;
    }
    c === "{" ? (stack.push("}"), keyPosition = !0, safe = i + 1) : c === "[" ? (stack.push("]"), keyPosition = !1, safe = i + 1) : c === "}" || c === "]" ? (stack.pop(), keyPosition = !1, safe = i + 1) : c === ":" ? keyPosition = !1 : c === "," && (safe = i, keyPosition = stack.at(-1) === "}");
  }
  let head;
  if (inString && !keyPosition) {
    head = text;
    let tail = /\\(?:u[0-9a-fA-F]{0,3})?$/.exec(head);
    tail && (escaped || tail[0].startsWith("\\u")) && (head = head.slice(0, tail.index)), head += '"';
  } else head = text.slice(0, safe);
  for (let close of reopen(head)) head += close;
  try {
    return object(JSON.parse(head));
  } catch {
    return {};
  }
}
function reopen(head) {
  let stack = [], inString = !1, escaped = !1;
  for (let c of head) {
    if (inString) {
      escaped ? escaped = !1 : c === "\\" ? escaped = !0 : c === '"' && (inString = !1);
      continue;
    }
    c === '"' ? inString = !0 : c === "{" ? stack.push("}") : c === "[" ? stack.push("]") : (c === "}" || c === "]") && stack.pop();
  }
  return stack.reverse();
}
function object(value) {
  return typeof value == "object" && value !== null && !Array.isArray(value) ? value : {};
}

// src/client/chat/say.ts
var SAY_TOOL = "im_send", ours = /* @__PURE__ */ new Set();
function match(event) {
  let claim = (id, named, role) => {
    let key = String(id);
    return named && ours.add(key), ours.has(key) ? { id: key, role, exclusive: !0 } : null;
  };
  switch (event.type) {
    case "assistant/live-chunk": {
      let chunk = event.data.chunk;
      return chunk.type === "tool-call-delta" ? claim(chunk.id, chunk.name === SAY_TOOL, "start") : chunk.type === "block-end" && chunk.block.type === "tool-call" ? claim(chunk.block.id, chunk.block.name === SAY_TOOL, "start") : null;
    }
    case "tool/call":
      return claim(event.data.callId, event.data.name === SAY_TOOL, "start");
    case "tool/result": {
      if (event.data.surfaceOp === "replace") return null;
      let sent = event.data.meta?.paActions?.find((a) => a.name === SAY_TOOL);
      return sent ? claim(sent.resultRef, !0, "start") : claim(event.data.message.source.callId, !1, "update");
    }
    default:
      return null;
  }
}
function fold(state, event) {
  switch (event.type) {
    case "assistant/live-chunk": {
      if (state.sealed) return state;
      let chunk = event.data.chunk;
      return chunk.type === "tool-call-delta" ? { ...state, raw: state.raw + (chunk.argumentsDelta ?? "") } : { ...state, raw: chunk.block.arguments, sealed: !0 };
    }
    case "tool/call":
      return { ...state, raw: event.data.arguments, sealed: !0, turn: event.data.turn, time: event.time };
    case "tool/result": {
      let sent = event.data.meta?.paActions?.filter((a) => a.name === SAY_TOOL);
      if (sent?.length) {
        let deliveries = sent.map((a) => ({
          ...sayArgs(a),
          callId: a.resultRef,
          turn: event.data.turn,
          time: event.time,
          streaming: !1,
          interrupted: !1,
          result: { text: a.receipt, isError: !a.success }
        }));
        return { ...state, sealed: !0, raw: JSON.stringify(sent[0]), result: deliveries[0]?.result, deliveries };
      }
      let message = event.data.message, text = message.content.map((b) => typeof b.text == "string" ? b.text : "").join(`
`);
      return { ...state, sealed: !0, result: { text, isError: message.isError === !0 || event.data.error !== void 0 } };
    }
    default:
      return state;
  }
}
var parsed = /* @__PURE__ */ new WeakMap();
function argsOf(state) {
  let args = parsed.get(state);
  return args || (args = sayArgs(parsePartial(state.raw)), parsed.set(state, args)), args;
}
var sayDefinition = {
  kind: "pa-say",
  target: "chat",
  match: {
    "assistant/live-chunk": match,
    "tool/call": match,
    "tool/result": match
  },
  start: (_context, m) => fold({ raw: "", sealed: !1, turn: m.event.data.turn ?? 0, time: m.event.time }, m.event),
  update: (context, m) => fold(context.state, m.event),
  publication: (m) => m.event.type === "assistant/live-chunk" ? "animation-frame" : "immediate",
  buildViewNode: (context) => {
    let state = context.state, current = context.current.get("chat");
    if (state === void 0) return current ?? null;
    let location = context.start?.location ?? context.matches[0]?.location ?? { kind: "unresolved" }, interrupted = (location.kind === "step" && location.step?.status === "closed" || (location.kind === "step" || location.kind === "turn") && location.turn?.status === "closed") && state.result === void 0, args = argsOf(state), visibility = args.text === "" && args.files.length === 0 ? "hidden" : "visible", prev = current?.data, data = prev && prev.text === args.text && prev.streaming === !state.sealed && prev.result === state.result && prev.interrupted === interrupted && !state.sealed ? prev : { ...args, callId: context.id, turn: state.turn, time: state.time, streaming: !state.sealed, interrupted, ...state.result ? { result: state.result } : {} };
    return state.deliveries && (data.deliveries = state.deliveries), current && current.data === data && current.visibility === visibility && current.location === location ? current : {
      key: context.key,
      kind: "pa-say",
      id: context.id,
      target: "chat",
      anchorSeq: context.start?.event.seq ?? context.matches[0]?.event.seq ?? 0,
      location,
      visibility,
      groupTree: "turn",
      data
    };
  }
};

// src/client/chat/install.ts
function installChat(ctx, controller) {
  let share = () => ({ hooks: { pa: controller.state }, controller }), node = (key, component) => ctx.slots.inject("conversation.chat.node", () => ctx.slots.register(
    { name: "conversation.chat.node", key, priority: -100, inject: share },
    component
  ));
  return [
    ctx.uiConversation.events.register(sayDefinition),
    ctx.slots.inject("main.conversation", () => ctx.slots.register(
      {
        name: "main.conversation",
        priority: -100,
        inject: share,
        children: { "pa.chat.rail": { kind: "list", scope: "root" } }
      },
      Main
    )),
    node("pa-say", Say),
    node("assistant-step", Step),
    node("user", UserRow),
    node("steering", UserRow),
    node("context", NoteRow),
    node("turn-trigger", NoteRow),
    node("turn-process", Process),
    node("turn-tail", Nothing),
    node("system-prompt", Nothing),
    node("unknown", Nothing)
  ];
}

// src/client/mode.ts
var import_dsh_client_store = require("@deepseek-ai/dsh-client-store");
var BOARD_PANEL = "pa-board", EVENTS_PANEL = "pa-events", KEY = { mode: "pa-ui.mode", view: "pa-ui.view", coding: "pa-ui.coding", main: "pa-ui.main" }, load = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}, loadMode = () => {
  try {
    return sessionStorage.getItem(KEY.mode);
  } catch {
    return null;
  }
}, saveMode = (value) => {
  try {
    sessionStorage.setItem(KEY.mode, value);
  } catch {
  }
}, save = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
  }
}, savedView = load(KEY.view), PaController = class {
  state = (0, import_dsh_client_store.createSnapshotStore)({
    mode: loadMode() === "coding" ? "coding" : "pa",
    view: savedView === "chat" || savedView === "events" ? savedView : "board",
    mainId: load(KEY.main) ?? void 0,
    phase: "loading",
    error: void 0,
    identity: DEFAULT_IDENTITY,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    boardEditing: !1,
    boardFull: !1
  });
  /** 已经落到 PA 的会话上；在那之前别的会话被打开算启动恢复，之后算用户自己去的 */
  settled = !1;
  attempt = 0;
  uninstall;
  coding;
  hasIdentityEvent = !1;
  ctx;
  install;
  constructor(ctx, install) {
    this.ctx = ctx, this.install = install;
    try {
      this.coding = JSON.parse(load(KEY.coding) ?? "null") ?? void 0;
    } catch {
    }
  }
  start() {
    let stop = this.ctx.sessions.list.subscribe(() => {
      this.reconcile();
    }), stopIdentity = watchIdentity((identity) => {
      this.hasIdentityEvent = !0, this.setIdentity(identity);
    });
    return this.setIdentity(this.state.getSnapshot().identity), this.state.getSnapshot().mode === "pa" && this.enter(), () => {
      stop(), stopIdentity(), this.attempt++, this.uninstall?.(), this.uninstall = void 0, delete document.documentElement.dataset.paUi, document.documentElement.style.removeProperty("--pa-accent");
    };
  }
  setMode(mode) {
    this.state.getSnapshot().mode !== mode && (mode === "coding" ? this.leave(!0) : (this.remember(), this.patch({ mode }), this.enter()));
  }
  openChat() {
    this.setView("chat");
    let { mainId, phase } = this.state.getSnapshot();
    if (phase !== "ready" || mainId === void 0) {
      this.ctx.layout.selectPanel(null), this.openHome();
      return;
    }
    this.current() === mainId ? this.ctx.layout.selectPanel(null) : this.ctx.uiWorkspace.openSession(mainId);
  }
  openBoard(editing = !1, date) {
    this.setView("board"), this.patch({ boardEditing: editing, boardFull: editing || date !== void 0, boardDate: date }), this.state.getSnapshot().mode === "coding" ? this.setMode("pa") : this.ctx.layout.selectPanel(BOARD_PANEL);
  }
  openEvents(eventId) {
    this.setView("events"), this.patch({ eventId }), this.ctx.layout.selectPanel(EVENTS_PANEL);
  }
  selectEvent(eventId) {
    this.patch({ eventId });
  }
  selectBoardDate(boardDate) {
    this.patch({ boardDate });
  }
  setBoardFull(boardFull) {
    this.patch({ boardFull });
  }
  setBoardEditing(boardEditing) {
    this.patch({ boardEditing });
  }
  setIdentity(identity) {
    document.documentElement.style.setProperty("--pa-accent", identity.accent), this.patch({ identity });
  }
  openTask(address) {
    this.setView("chat"), this.ctx.uiWorkspace.openSession(address);
  }
  async stopTask(id) {
    await this.ctx.sessions.scope(id)?.get("conversation")?.cancel();
  }
  /** 子任务的名字；不认识就没有。 */
  taskLabel(id) {
    let { mainId } = this.state.getSnapshot();
    return (mainId === void 0 ? void 0 : this.ctx.sessions.list.getSnapshot().projectionsBySession[mainId]?.values?.subagentCatalog)?.find((t) => t.id === id)?.label;
  }
  retry() {
    this.openHome();
  }
  /** 把一句话作为用户消息发给主会话；PA 正跑着就插话，同一轮就能看到。 */
  async say(text) {
    let { mainId } = this.state.getSnapshot();
    if (mainId === void 0) throw new Error("对话还没打开");
    await this.ctx.sessions.using(mainId, { source: "controllerOperation" }, async (reference) => {
      let { session } = await reference.ready, conversation = this.ctx.sessions.scope(mainId)?.get("conversation");
      if (!conversation) throw new Error("对话还没打开");
      if ((await conversation.sendSession(session, text, [], session.getSnapshot().running ? "steer" : "queue")).kind !== "success") throw new Error("请再试一次");
    });
  }
  /** 主栏里正开着的会话。 */
  current() {
    let { byId } = this.ctx.sessions.list.getSnapshot();
    return Object.values(byId).find((row) => (row.retainedBy.mainView ?? 0) > 0)?.id;
  }
  patch(next) {
    this.state.set({ ...this.state.getSnapshot(), ...next });
  }
  setView(view) {
    save(KEY.view, view), this.patch({ view });
  }
  enter() {
    saveMode("pa"), document.documentElement.dataset.paUi = "pa", this.uninstall ??= this.install(), this.settled = !1;
    let { view } = this.state.getSnapshot();
    view === "board" && this.ctx.layout.selectPanel(BOARD_PANEL), view === "events" && this.ctx.layout.selectPanel(EVENTS_PANEL), this.openHome();
  }
  leave(restore) {
    saveMode("coding"), this.attempt++, this.settled = !1, this.patch({ mode: "coding" }), restore && (this.ctx.layout.selectPanel(null), this.restoreCoding()), this.uninstall?.(), this.uninstall = void 0, document.documentElement.dataset.paUi = "coding";
  }
  restoreCoding() {
    let target = this.coding, id = typeof target == "string" ? target : target?.childSessionId;
    target !== void 0 && id !== void 0 && this.ctx.sessions.list.getSnapshot().byId[id] !== void 0 ? this.ctx.uiWorkspace.openSession(target) : this.ctx.uiWorkspace.startSession();
  }
  async openHome() {
    let attempt = ++this.attempt;
    this.state.getSnapshot().phase !== "ready" && this.patch({ phase: "loading", error: void 0 });
    try {
      let [home] = await Promise.all([bootstrap(), this.listReady()]);
      if (attempt !== this.attempt) return;
      setSourceLabels(home.sourceLabels), this.hasIdentityEvent || this.setIdentity(home.identity);
      let id = home.sessionId;
      if (save(KEY.main, id), this.ctx.sessions.list.getSnapshot().byId[id] === void 0 && (await this.ctx.sessions.create({ sessionId: id, cwd: home.cwd }), attempt !== this.attempt))
        return;
      this.patch({ mainId: id, timeZone: home.timeZone }), this.remember();
      let panel = this.ctx.layout.panelInfo.getSnapshot().activePanelId, target = id;
      this.ctx.uiWorkspace.openSession(target), (panel === BOARD_PANEL || panel === EVENTS_PANEL) && this.ctx.layout.selectPanel(panel), this.settled = !0, this.patch({ phase: "ready", error: void 0 });
    } catch (error) {
      if (attempt !== this.attempt) return;
      this.patch({ phase: "error", error: error instanceof Error ? error.message : String(error) });
    }
  }
  listReady() {
    let { list } = this.ctx.sessions;
    return list.getSnapshot().phase === "ready" ? Promise.resolve() : new Promise((resolve) => {
      let stop = list.subscribe(() => {
        list.getSnapshot().phase === "ready" && (stop(), resolve());
      });
    });
  }
  /** 记住编程模式里正开着的会话，切回去时还在。 */
  remember() {
    let id = this.current();
    id === void 0 || this.owns(id) || (this.coding = this.ctx.sessions.subagentAddress(id) ?? id, save(KEY.coding, JSON.stringify(this.coding)));
  }
  /** 主会话自己，或它派出去的子任务。 */
  owns(id) {
    let { mainId } = this.state.getSnapshot(), { byId } = this.ctx.sessions.list.getSnapshot(), seen = /* @__PURE__ */ new Set();
    for (let at = id; at !== void 0 && !seen.has(at); ) {
      if (at === mainId) return !0;
      seen.add(at), at = this.ctx.sessions.subagentAddress(at)?.parentSessionId ?? byId[at]?.parentId;
    }
    return !1;
  }
  reconcile() {
    let { mode } = this.state.getSnapshot();
    if (mode !== "pa") return;
    let id = this.current();
    id === void 0 || this.owns(id) || (this.settled ? this.leave(!1) : this.remember());
  }
};

// src/client/settings/Sections.tsx
var import_react26 = require("react");

// src/client/sidebar/Brand.tsx
var import_dsh_client_ui_primitives8 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/sidebar/sidebar.module.css
var sidebar_default = {
  top: "sidebar_top",
  mode: "sidebar_mode",
  below: "sidebar_below",
  railMode: "sidebar_railMode",
  mark: "sidebar_mark",
  brand: "sidebar_brand",
  nav: "sidebar_nav",
  item: "sidebar_item",
  glyph: "sidebar_glyph",
  label: "sidebar_label",
  badge: "sidebar_badge",
  heading: "sidebar_heading",
  noTasks: "sidebar_noTasks",
  channelBox: "sidebar_channelBox"
};

// src/client/sidebar/Brand.tsx
var import_jsx_runtime25 = require("react/jsx-runtime"), Mark = () => /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(import_dsh_client_ui_primitives8.IconPanelLeftOutlineRegular, { className: sidebar_default.mark, size: 18 }), IDENTITY_SECTION = PA_SETTINGS_ID + ".identity";
function Brand({ usePa, useSessionStatus }) {
  let { identity, mainId, phase } = usePa((s) => s), slot = useAvatarSlot(useSessionStatus, mainId);
  return /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("span", { className: sidebar_default.brand, children: [
    /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(Avatar, { identity, slot }),
    /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("span", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("b", { children: identity.agentName }),
      /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("small", { children: agentStateLabel(phase, slot) })
    ] })
  ] });
}
function SettingsButton({ wide, settingsOpen, settingsShortcut, openSettings }) {
  return /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(import_dsh_client_ui_primitives8.Tooltip, { label: "设置", disabled: wide || settingsOpen, shortcutKeys: settingsShortcut?.keys, delayMs: 300, children: /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(
    "button",
    {
      type: "button",
      className: sidebar_default.item,
      "data-wide": wide || void 0,
      "data-rail": !wide || void 0,
      "aria-label": "设置",
      "aria-haspopup": "dialog",
      "aria-expanded": settingsOpen,
      "aria-keyshortcuts": settingsShortcut?.aria,
      onClick: () => {
        openSettings(IDENTITY_SECTION);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: sidebar_default.glyph, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(import_dsh_client_ui_primitives8.IconSettingsOutlineRegular, { size: wide ? 16 : 18 }) }),
        wide && /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: sidebar_default.label, children: "设置" })
      ]
    }
  ) });
}

// src/client/settings/PhonePairing.tsx
var import_react23 = require("react");

// src/client/settings/settings.module.css
var settings_default = {
  section: "settings_section",
  form: "settings_form",
  field: "settings_field",
  avatarSettings: "settings_avatarSettings",
  avatarTitle: "settings_avatarTitle",
  slotGrid: "settings_slotGrid",
  avatarSlot: "settings_avatarSlot",
  previews: "settings_previews",
  avatarActions: "settings_avatarActions",
  pins: "settings_pins",
  colors: "settings_colors",
  modeFields: "settings_modeFields",
  pin: "settings_pin",
  swatch: "settings_swatch",
  channelRows: "settings_channelRows",
  ownerRow: "settings_ownerRow",
  provider: "settings_provider",
  phoneBox: "settings_phoneBox",
  phoneHeader: "settings_phoneHeader",
  qrCard: "settings_qrCard",
  qrImageWrap: "settings_qrImageWrap",
  qrImage: "settings_qrImage",
  qrMeta: "settings_qrMeta",
  qrCodeRow: "settings_qrCodeRow",
  qrCodeText: "settings_qrCodeText",
  qrLanSelect: "settings_qrLanSelect",
  qrActions: "settings_qrActions",
  deviceRows: "settings_deviceRows",
  remoteHint: "settings_remoteHint",
  remoteMetrics: "settings_remoteMetrics",
  remoteStat: "settings_remoteStat",
  remoteTags: "settings_remoteTags",
  tokenControls: "settings_tokenControls"
};

// src/client/settings/PhonePairing.tsx
var import_jsx_runtime26 = require("react/jsx-runtime");
function formatCode(code) {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}
function formatCountdown(expiresAt, now) {
  let left = Math.max(0, Math.floor((expiresAt - now) / 1e3)), m = Math.floor(left / 60), s = left % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
function PhonePairing() {
  let [status, setStatus] = (0, import_react23.useState)(null), [unavailable, setUnavailable] = (0, import_react23.useState)(!1), [pair, setPair] = (0, import_react23.useState)(null), [selectedLan, setSelectedLan] = (0, import_react23.useState)(""), [busy, setBusy] = (0, import_react23.useState)(!1), [error, setError] = (0, import_react23.useState)(""), [copied, setCopied] = (0, import_react23.useState)(""), [now, setNow] = (0, import_react23.useState)(() => Date.now()), refresh = (0, import_react23.useCallback)(async () => {
    try {
      let next = await readRemoteStatus();
      setStatus(next), setUnavailable(!next.mounted), setSelectedLan((prev) => prev || next.lanUrls[0] || "");
    } catch (reason) {
      let message = reason instanceof Error ? reason.message : String(reason);
      message.includes("404") ? (setUnavailable(!0), setStatus(null)) : setError(message);
    }
  }, []);
  (0, import_react23.useEffect)(() => {
    refresh();
  }, [refresh]), (0, import_react23.useEffect)(() => {
    if (!pair) return;
    let timer = window.setInterval(() => {
      let t = Date.now();
      setNow(t), t >= pair.expiresAt && setPair(null);
    }, 1e3), poll = window.setInterval(() => {
      refresh();
    }, 3e3);
    return () => {
      window.clearInterval(timer), window.clearInterval(poll);
    };
  }, [pair, refresh]);
  let generate = async (lanOverride) => {
    setBusy(!0), setError("");
    try {
      let created = await createRemotePair(lanOverride ?? (selectedLan || void 0));
      setPair(created), setNow(Date.now()), await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(!1);
    }
  }, revoke = async (deviceId) => {
    setBusy(!0), setError("");
    try {
      await revokeRemoteDevice(deviceId), await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(!1);
    }
  }, copyText = (label, text) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(label), window.setTimeout(() => setCopied(""), 2e3);
    });
  };
  if (unavailable)
    return /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("div", { className: settings_default.phoneBox, children: /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("div", { className: settings_default.phoneHeader, children: /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("strong", { children: "手机配对（PA Remote）" }),
      /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "pa-meta", children: "未加载 `pa-remote` 插件，启用后即可扫码直连或经零知识中继配对。" })
    ] }) }) });
  let onlineSet = new Set(status?.onlineDevices ?? []), qrDataUrl = pair ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pair.qrSvg)}` : "";
  return /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: settings_default.phoneBox, children: [
    /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: settings_default.phoneHeader, children: [
      /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("strong", { children: "手机配对（PA Remote）" }),
        /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "pa-meta", children: status?.sidecarReady ? [
          "无需 Tailscale",
          status.lanUrls.length > 0 ? "局域网直连就绪" : null,
          status.relayUrl ? status.relayConnected ? "零知识中继在线" : "零知识中继重连中" : null,
          status.fingerprint ? `指纹 ${status.fingerprint}` : null
        ].filter(Boolean).join(" · ") : status?.sidecarError ?? "正在读取远程边缘状态…" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("button", { type: "button", className: "pa-btn", "data-primary": "", disabled: busy, onClick: () => {
        generate();
      }, children: pair ? "刷新二维码" : "添加手机" })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("p", { className: "pa-error", role: "alert", children: error }),
    pair && /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: settings_default.qrCard, children: [
      /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("div", { className: settings_default.qrImageWrap, children: /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("img", { className: settings_default.qrImage, src: qrDataUrl, alt: "PA 手机配对二维码", width: 196, height: 196 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: settings_default.qrMeta, children: [
        /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: settings_default.qrCodeRow, children: [
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "pa-meta", children: "一次性配对码" }),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("strong", { className: settings_default.qrCodeText, children: formatCode(pair.code) }),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("span", { className: "pa-meta", children: [
            "剩余 ",
            formatCountdown(pair.expiresAt, now)
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("p", { className: "pa-meta", children: "打开手机上的 pa-mobile 扫码即可配对（Noise IK 端到端加密，局域网优先，自动回退零知识中继）。" }),
        pair.lanUrls.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("label", { className: settings_default.qrLanSelect, children: [
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "pa-meta", children: "局域网地址" }),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("select", { className: "pa-field", value: selectedLan || pair.lanUrl || "", onChange: (event) => {
            let next = event.target.value;
            setSelectedLan(next), generate(next);
          }, children: pair.lanUrls.map((url) => /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("option", { value: url, children: url }, url)) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: settings_default.qrActions, children: [
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("button", { type: "button", className: "pa-mini", onClick: () => copyText("code", pair.code), children: copied === "code" ? "已复制配对码" : "复制配对码" }),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("button", { type: "button", className: "pa-mini", onClick: () => copyText("url", pair.pairUrl), children: copied === "url" ? "已复制链接" : "复制配对链接" }),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("button", { type: "button", className: "pa-mini", onClick: () => setPair(null), children: "收起" })
        ] })
      ] })
    ] }),
    status && status.devices.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("ul", { className: settings_default.deviceRows, children: status.devices.map((device) => {
      let online = onlineSet.has(device.id);
      return /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("li", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("strong", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("i", { "data-online": online || void 0 }),
            device.name
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("span", { className: "pa-meta", children: [
            device.platform,
            " · ",
            online ? "在线" : "离线"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("button", { type: "button", className: "pa-mini", disabled: busy, onClick: () => {
          revoke(device.id);
        }, children: "解除配对" })
      ] }, device.id);
    }) })
  ] });
}

// src/client/settings/RemoteSection.tsx
var import_react24 = require("react");
var import_jsx_runtime27 = require("react/jsx-runtime");
function formatCode2(code) {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}
function formatCountdown2(expiresAt, now) {
  let left = Math.max(0, Math.floor((expiresAt - now) / 1e3)), m = Math.floor(left / 60), s = left % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
function maskRoom(roomId) {
  return roomId.length > 16 ? `${roomId.slice(0, 8)}…${roomId.slice(-8)}` : roomId;
}
var TTL_OPTIONS = [
  [18e4, "3 分钟"],
  [3e5, "5 分钟（默认）"],
  [6e5, "10 分钟"],
  [9e5, "15 分钟"]
];
function RemoteSection() {
  let [snapshot, setSnapshot] = (0, import_react24.useState)(), [loading, setLoading] = (0, import_react24.useState)(!0), [busy, setBusy] = (0, import_react24.useState)(!1), [error, setError] = (0, import_react24.useState)(""), [hint, setHint] = (0, import_react24.useState)(""), [copied, setCopied] = (0, import_react24.useState)(""), [probing, setProbing] = (0, import_react24.useState)(!1), [pair, setPair] = (0, import_react24.useState)(null), [selectedLan, setSelectedLan] = (0, import_react24.useState)(""), [now, setNow] = (0, import_react24.useState)(() => Date.now()), [lanListen, setLanListen] = (0, import_react24.useState)(":8790"), [relayUrl, setRelayUrl] = (0, import_react24.useState)(""), [relayToken, setRelayToken] = (0, import_react24.useState)(""), [clearToken, setClearToken] = (0, import_react24.useState)(!1), [pairTtlMs, setPairTtlMs] = (0, import_react24.useState)(3e5), [dirty, setDirty] = (0, import_react24.useState)(!1), syncForm = (0, import_react24.useCallback)((data) => {
    setLanListen(data.config.lanListen), setRelayUrl(data.config.relayUrl), setPairTtlMs(data.config.pairTtlMs), setRelayToken(""), setClearToken(!1), setDirty(!1), setSelectedLan((prev) => prev || data.lanUrls[0] || "");
  }, []), refresh = (0, import_react24.useCallback)(async (resetForm = !1) => {
    setError("");
    try {
      let data = await readRemoteStatus();
      setSnapshot(data), (resetForm || !dirty) && syncForm(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(!1);
    }
  }, [dirty, syncForm]);
  (0, import_react24.useEffect)(() => {
    refresh(!0);
  }, [refresh]), (0, import_react24.useEffect)(() => {
    if (!pair) return;
    let timer = window.setInterval(() => {
      let t = Date.now();
      setNow(t), t >= pair.expiresAt && setPair(null);
    }, 1e3), poll = window.setInterval(() => {
      refresh(!1);
    }, 3e3);
    return () => {
      window.clearInterval(timer), window.clearInterval(poll);
    };
  }, [pair, refresh]);
  let generateQr = async (lanOverride) => {
    setBusy(!0), setError(""), setHint("");
    try {
      let created = await createRemotePair(lanOverride ?? (selectedLan || void 0));
      setPair(created), setNow(Date.now()), await refresh(!1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(!1);
    }
  }, revokeDevice = async (deviceId) => {
    setBusy(!0), setError(""), setHint("");
    try {
      let res = await revokeRemoteDevice(deviceId);
      setHint(res.kicked > 0 ? "已解除配对并立即断开该设备的活跃连接与租约" : "已解除配对"), await refresh(!1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(!1);
    }
  }, revokeLease = async (taskId, leaseToken) => {
    setBusy(!0), setError(""), setHint("");
    try {
      await revokeRemoteBrowserLease({ taskId, leaseToken, reason: "desktop-settings-revoked" }), setHint(`已收回任务 ${taskId} 的手机浏览器控制权`), await refresh(!1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(!1);
    }
  }, saveConfig = async (event) => {
    event.preventDefault(), setBusy(!0), setError(""), setHint("");
    try {
      let res = await updateRemoteConfig({
        lanListen: lanListen.trim(),
        relayUrl: relayUrl.trim(),
        ...clearToken ? { clearRelayAccessToken: !0 } : relayToken.trim() ? { relayAccessToken: relayToken.trim() } : {},
        pairTtlMs
      });
      setSnapshot(res.snapshot), syncForm(res.snapshot), setHint(res.restarted ? "配置已保存，Go sidecar 已热重启生效" : "配置已写入 config.json（0600）");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(!1);
    }
  }, copyText = (key, text) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(key), window.setTimeout(() => setCopied(""), 2e3);
    });
  }, probeWebRTC = async () => {
    setProbing(!0), setError(""), setHint("");
    let pc = new RTCPeerConnection(), sessionId = "";
    try {
      let dc = pc.createDataChannel("pa-probe"), pongPromise = new Promise((resolve, reject) => {
        let timeout = window.setTimeout(() => reject(new Error("WebRTC 探针超时（5s）")), 5e3), sentAt = 0;
        dc.onopen = () => {
          sentAt = performance.now(), dc.send(`ping:${Date.now()}`);
        }, dc.onmessage = (event) => {
          typeof event.data == "string" && event.data.startsWith("pong:") && (window.clearTimeout(timeout), resolve(Math.max(1, Math.round(performance.now() - sentAt))));
        }, dc.onerror = () => {
          window.clearTimeout(timeout), reject(new Error("WebRTC DataChannel 握手失败"));
        };
      }), offer = await pc.createOffer();
      await pc.setLocalDescription(offer), await new Promise((resolve) => {
        if (pc.iceGatheringState === "complete") return resolve();
        let timer = window.setTimeout(resolve, 1500);
        pc.onicegatheringstatechange = () => {
          pc.iceGatheringState === "complete" && (window.clearTimeout(timer), resolve());
        };
      });
      let answer = await remoteRtcOffer({ kind: "probe", sdp: pc.localDescription?.sdp ?? offer.sdp ?? "" });
      sessionId = answer.sessionId, await pc.setRemoteDescription({ type: "answer", sdp: answer.sdp });
      let rtt = await pongPromise;
      setHint(`WebRTC P2P 连通性自测通过（DTLS + DataChannel · RTT ${rtt} ms）`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pc.close(), sessionId && remoteRtcClose(sessionId).catch(() => {
      }), setProbing(!1);
    }
  }, onlineSet = new Set(snapshot?.onlineDevices ?? []), qrDataUrl = pair ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pair.qrSvg)}` : "";
  return /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("section", { className: settings_default.section, "data-pa-settings": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("h2", { children: "远程接入（PA Remote）" }),
    loading && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "pa-meta", children: "加载中…" }),
    error && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "pa-error", role: "alert", children: error }),
    hint && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("output", { className: settings_default.remoteHint, children: hint }),
    snapshot && /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)(import_jsx_runtime27.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.ownerRow, children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "边缘通道状态" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: snapshot.mounted ? snapshot.sidecarReady ? [
            "Go Sidecar 运行中",
            snapshot.lanUrls.length ? `局域网直连就绪（${snapshot.lanUrls.length}）` : "未检测到局域网 IP",
            snapshot.relayUrl ? snapshot.relayConnected ? "零知识中继在线" : "零知识中继重连中" : "未配置跨网中继（仅局域网）"
          ].join(" · ") : snapshot.sidecarError ?? "Go sidecar 未就绪" : "尚未加载 pa-remote 插件（可先编辑下方配置，启动后生效）" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
          snapshot.mounted && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-btn", "data-primary": "", disabled: busy, onClick: () => {
            generateQr();
          }, children: pair ? "刷新二维码" : "添加手机" }),
          snapshot.mounted && snapshot.sidecarReady && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-btn", disabled: busy || probing, onClick: () => {
            probeWebRTC();
          }, children: probing ? "测试 WebRTC…" : "测 WebRTC" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-btn", disabled: busy, onClick: () => {
            refresh(!1);
          }, children: "刷新" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.remoteMetrics, children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.remoteStat, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "在线会话" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: snapshot.activeSessions })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.remoteStat, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "已配对手机" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: snapshot.devices.length })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.remoteStat, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "浏览器写权租约" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: snapshot.activeLeases.length })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.remoteStat, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "活跃语音通道" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: snapshot.activeVoice })
        ] })
      ] }),
      snapshot.sidecarReady && /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.ownerRow, "data-stacked": "", children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "主机密码学身份与安全边界" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "无需 Tailscale · Noise IK 端到端加密 · SDP-over-Noise 防 MITM · 中继零知识盲转运" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.remoteTags, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("span", { className: settings_default.provider, children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("i", {}),
            "公钥指纹 ",
            snapshot.fingerprint
          ] }),
          snapshot.roomId && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-mini", onClick: () => copyText("room", snapshot.roomId), children: copied === "room" ? "已复制房间 ID" : `匿名房间 ${maskRoom(snapshot.roomId)}` }),
          snapshot.lanUrls.map((url) => /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("span", { className: settings_default.provider, children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("i", {}),
            url
          ] }, url))
        ] })
      ] }),
      pair && /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.qrCard, children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: settings_default.qrImageWrap, children: /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("img", { className: settings_default.qrImage, src: qrDataUrl, alt: "PA 手机配对二维码", width: 196, height: 196 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.qrMeta, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.qrCodeRow, children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "一次性配对码" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { className: settings_default.qrCodeText, children: formatCode2(pair.code) }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("span", { className: "pa-meta", children: [
              "剩余 ",
              formatCountdown2(pair.expiresAt, now)
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "pa-meta", children: "用手机端 pa-mobile 扫码即可配对：同局域网走钉扎 TLS + Noise IK 直连，离家自动回退零知识中继。" }),
          pair.lanUrls.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("label", { className: settings_default.qrLanSelect, children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "局域网地址" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
              "select",
              {
                className: "pa-field",
                value: selectedLan || pair.lanUrl || "",
                onChange: (event) => {
                  let next = event.target.value;
                  setSelectedLan(next), generateQr(next);
                },
                children: pair.lanUrls.map((url) => /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("option", { value: url, children: url }, url))
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.qrActions, children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-mini", onClick: () => copyText("code", pair.code), children: copied === "code" ? "已复制配对码" : "复制配对码" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-mini", onClick: () => copyText("url", pair.pairUrl), children: copied === "url" ? "已复制链接" : "复制配对链接" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-mini", onClick: () => setPair(null), children: "收起" })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.ownerRow, "data-stacked": "", children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "已配对手机（统一身份表）" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: snapshot.devices.length ? "解除配对会同步注销令牌、断开控制面并撤销浏览器写权租约" : "暂无已配对手机，点击上方「添加手机」生成配对二维码" })
        ] }),
        snapshot.devices.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("ul", { className: settings_default.deviceRows, style: { width: "100%" }, children: snapshot.devices.map((device) => {
          let online = onlineSet.has(device.id), seen = device.lastSeen ? new Date(device.lastSeen).toLocaleString() : "从未连接";
          return /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("li", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("strong", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("i", { "data-online": online || void 0 }),
                device.name
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("span", { className: "pa-meta", children: [
                device.platform,
                " · ",
                online ? "在线" : "离线",
                " · 最近连接 ",
                seen
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "button", className: "pa-mini", disabled: busy, onClick: () => {
              revokeDevice(device.id);
            }, children: "解除配对" })
          ] }, device.id);
        }) })
      ] }),
      snapshot.activeLeases.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.ownerRow, "data-stacked": "", children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "活跃浏览器接管租约（GT-04）" }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("span", { className: "pa-meta", children: "仅持有租约的设备可向对应窗口发送触摸、键入或验证码，断线自动收回" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("ul", { className: settings_default.deviceRows, style: { width: "100%" }, children: snapshot.activeLeases.map((lease) => /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("li", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("strong", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("i", { "data-online": "" }),
              "任务 ",
              lease.taskId,
              " · 窗口 ",
              lease.windowId
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("span", { className: "pa-meta", children: [
              "设备 ",
              lease.deviceId
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
            "button",
            {
              type: "button",
              className: "pa-mini",
              disabled: busy,
              onClick: () => {
                revokeLease(lease.taskId, lease.leaseToken);
              },
              children: "收回控制权"
            }
          )
        ] }, lease.leaseToken)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("form", { className: settings_default.form, onSubmit: (event) => {
        saveConfig(event);
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.field, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "局域网边缘监听地址" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: "pa-meta", children: "手机与主机在同一 Wi-Fi 时直连此地址（默认 :8790）" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
            "input",
            {
              className: "pa-field",
              "aria-label": "局域网边缘监听地址",
              placeholder: ":8790",
              value: lanListen,
              disabled: busy,
              onChange: (event) => {
                setLanListen(event.target.value), setDirty(!0);
              }
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.field, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "零知识云端中继地址（选填）" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: "pa-meta", children: "推荐绑定 Cloudflare Worker 自定义域名（避开 workers.dev），或自建 pa-remote-relay；留空则仅局域网可用" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
            "input",
            {
              className: "pa-field",
              "aria-label": "零知识云端中继地址",
              placeholder: "https://relay.yourdomain.com",
              value: relayUrl,
              disabled: busy,
              onChange: (event) => {
                setRelayUrl(event.target.value), setDirty(!0);
              }
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.field, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "中继防刷访问令牌（选填）" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: "pa-meta", children: snapshot.config.hasRelayAccessToken && !clearToken ? "已安全保存（不回显明文）；留空保持不变，输入新值可覆盖" : "与 Worker 的 RELAY_ACCESS_TOKEN 一致，仅防匿名白嫖，与端到端业务密钥完全隔离" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.tokenControls, children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
              "input",
              {
                className: "pa-field",
                type: "password",
                autoComplete: "new-password",
                "aria-label": "中继防刷访问令牌",
                placeholder: snapshot.config.hasRelayAccessToken && !clearToken ? "已保存（留空不变）" : "留空不校验",
                value: relayToken,
                disabled: busy || clearToken,
                onChange: (event) => {
                  setRelayToken(event.target.value), setDirty(!0);
                }
              }
            ),
            snapshot.config.hasRelayAccessToken && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
              "button",
              {
                type: "button",
                className: "pa-mini",
                disabled: busy,
                onClick: () => {
                  setClearToken((v) => !v), setRelayToken(""), setDirty(!0);
                },
                children: clearToken ? "撤销清除" : "清除令牌"
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: settings_default.field, children: [
          /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("strong", { children: "配对码有效期" }),
            /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: "pa-meta", children: "每个 8 位一次性配对码的过期时间" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
            "select",
            {
              className: "pa-field",
              "aria-label": "配对码有效期",
              value: pairTtlMs,
              disabled: busy,
              onChange: (event) => {
                setPairTtlMs(Number(event.target.value)), setDirty(!0);
              },
              children: TTL_OPTIONS.map(([ms, label]) => /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("option", { value: ms, children: label }, ms))
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("button", { type: "submit", className: "pa-btn", "data-primary": "", disabled: busy || !dirty, children: busy ? "保存中…" : snapshot.mounted ? "保存并热重启" : "保存配置" })
      ] })
    ] })
  ] });
}

// src/client/settings/VoiceSection.tsx
var import_react25 = require("react");
var import_jsx_runtime28 = require("react/jsx-runtime");
function VoiceSection() {
  let [snapshot, setSnapshot] = (0, import_react25.useState)(), [loading, setLoading] = (0, import_react25.useState)(!0), [error, setError] = (0, import_react25.useState)(""), [word, setWord] = (0, import_react25.useState)(""), [busy, setBusy] = (0, import_react25.useState)(!1), [opening, setOpening] = (0, import_react25.useState)(!1), [hint, setHint] = (0, import_react25.useState)(""), refresh = (0, import_react25.useCallback)(() => {
    setLoading(!0), setError(""), readVoice().then(
      (data) => {
        setSnapshot(data), setLoading(!1);
      },
      (reason) => {
        setError(reason instanceof Error ? reason.message : String(reason)), setLoading(!1);
      }
    );
  }, []);
  (0, import_react25.useEffect)(() => {
    refresh();
  }, [refresh]);
  async function openVoice() {
    let tab = window.open("about:blank", "_blank");
    if (!tab) {
      setError("浏览器拦截了语音页面，请允许打开新窗口");
      return;
    }
    tab.opener = null, setError(""), setOpening(!0);
    try {
      let { url } = await launchVoice();
      tab.location.replace(url);
    } catch (reason) {
      tab.close(), setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setOpening(!1);
    }
  }
  let mutateWord = (action, target) => {
    let trimmed = target.trim();
    trimmed && (setBusy(!0), setError(""), setHint(""), updateVoiceHotword(action, trimmed).then(
      ({ hotwords, synced }) => {
        setSnapshot((prev) => prev && { ...prev, hotwords }), action === "add" && setWord(""), setHint(synced ? "已保存并同步到 FunASR 热词表" : "已保存到本地热词表"), setBusy(!1);
      },
      (reason) => {
        setError(reason instanceof Error ? reason.message : String(reason)), setBusy(!1);
      }
    ));
  };
  return /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("section", { className: settings_default.section, "data-pa-settings": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("h2", { children: "语音网关" }),
    loading && /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: "pa-meta", children: "加载中…" }),
    error && /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: "pa-error", role: "alert", children: error }),
    snapshot && /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)(import_jsx_runtime28.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { className: settings_default.ownerRow, children: [
        /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("strong", { children: "网关状态" }),
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "pa-meta", children: snapshot.mounted ? snapshot.active ? "通话进行中" : snapshot.canLaunch ? "已就绪，等待通话" : "语音通话暂不可用" : "尚未加载 pa-voice 插件（仅可管理本地热词）" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { children: [
          snapshot.canLaunch && /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("button", { type: "button", className: "pa-btn", "data-primary": "", disabled: opening || snapshot.active, onClick: () => {
            openVoice();
          }, children: opening ? "打开中…" : "打开语音通话页" }),
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("button", { type: "button", className: "pa-btn", disabled: busy, onClick: refresh, children: "刷新" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { className: settings_default.ownerRow, "data-stacked": "", children: [
        /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("strong", { children: "已注册语音适配器" }),
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "pa-meta", children: snapshot.providers.length ? "通过 Voice Gateway ProviderRegistry 挂载" : snapshot.configuredProviders.length ? `已在 config.json 配置：${snapshot.configuredProviders.join("、")}` : "暂无已注册适配器" })
        ] }),
        snapshot.providers.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("div", { children: snapshot.providers.map((id) => /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("span", { className: settings_default.provider, children: [
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("i", {}),
          id
        ] }, id)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { className: settings_default.ownerRow, "data-stacked": "", children: [
        /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("strong", { children: "ASR 专有名词热词（hotwords.json）" }),
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "pa-meta", children: snapshot.funasrConfigured ? "已配置 FunASR" : "添加人名或专有名词以提高语音识别准确率" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { className: settings_default.pins, children: [
          snapshot.hotwords.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "pa-meta", children: "暂无热词" }),
          snapshot.hotwords.map((item) => /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("span", { className: settings_default.pin, children: [
            item,
            /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("button", { type: "button", "aria-label": `移除热词 ${item}`, disabled: busy, onClick: () => {
              mutateWord("remove", item);
            }, children: "×" })
          ] }, item))
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("form", { className: settings_default.modeFields, onSubmit: (event) => {
          event.preventDefault(), mutateWord("add", word);
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)(
            "input",
            {
              className: "pa-field",
              style: { width: "220px" },
              "aria-label": "新增热词",
              placeholder: "请输入人名或专有名词",
              value: word,
              disabled: busy,
              onChange: (event) => {
                setWord(event.target.value);
              }
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("button", { type: "submit", className: "pa-btn", disabled: busy || !word.trim(), children: "添加热词" }),
          hint && /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "pa-meta", children: hint })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { className: settings_default.ownerRow, "data-stacked": "", children: [
        /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("strong", { children: "已挂载 DIY 快工具（tools.json）" }),
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "pa-meta", children: snapshot.tools.length ? `共 ${snapshot.tools.length} 个客户端快工具` : "暂未配置 tools.json" })
        ] }),
        snapshot.tools.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("ul", { className: settings_default.channelRows, style: { width: "100%" }, children: snapshot.tools.map((tool) => /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("li", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("strong", { children: [
            tool.name,
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("span", { className: "pa-meta", children: [
              "(",
              tool.kind,
              tool.timeoutMs ? ` · ${tool.timeoutMs}ms` : "",
              ")"
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "pa-meta", children: tool.description })
        ] }, tool.name)) })
      ] })
    ] })
  ] });
}

// src/client/settings/Sections.tsx
var import_jsx_runtime29 = require("react/jsx-runtime");
function useWrite(form) {
  let [busy, setBusy] = (0, import_react26.useState)(!1), [error, setError] = (0, import_react26.useState)("");
  return { busy, error, run: async (ops, revision) => {
    setBusy(!0), setError("");
    try {
      let ok = await form.mutate(ops, revision);
      return ok || setError("设置已刷新，请重新修改"), ok;
    } catch (reason) {
      return setError(reason instanceof Error ? reason.message : String(reason)), !1;
    } finally {
      setBusy(!1);
    }
  } };
}
function Section({ title, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("section", { className: settings_default.section, "data-pa-settings": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("h2", { children: title }),
    children
  ] });
}
function AvatarSettings({ identity }) {
  let [working, setWorking] = (0, import_react26.useState)(), [error, setError] = (0, import_react26.useState)(""), change = (slot, file) => {
    setWorking(slot), setError(""), updateAvatar(slot, file).then(
      () => {
        setWorking(void 0);
      },
      (reason) => {
        setError(reason instanceof Error ? reason.message : String(reason)), setWorking(void 0);
      }
    );
  };
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.avatarSettings, children: [
    /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("div", { className: settings_default.avatarTitle, children: /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("strong", { children: "形象" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("div", { className: settings_default.slotGrid, children: AVATAR_SLOTS.map((slot) => /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.avatarSlot, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("strong", { children: AVATAR_LABELS[slot] }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { role: "img", className: settings_default.previews, "aria-label": `${AVATAR_LABELS[slot]}预览，32 和 64 像素`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(Avatar, { identity, slot }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(Avatar, { identity, slot, size: 64 })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.avatarActions, children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("label", { className: "pa-btn", title: "正方形 PNG 或 GIF，建议 128 × 128", children: [
          working === slot ? "处理中" : "上传",
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
            "input",
            {
              type: "file",
              accept: "image/png,image/gif",
              "aria-label": `上传${AVATAR_LABELS[slot]}形象`,
              disabled: working !== void 0,
              onChange: (event) => {
                let file = event.target.files?.[0];
                event.target.value = "", file && change(slot, file);
              }
            }
          )
        ] }),
        identity.avatars[slot] && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "button",
          {
            type: "button",
            className: "pa-mini",
            disabled: working !== void 0,
            onClick: () => {
              change(slot);
            },
            children: "恢复默认"
          }
        )
      ] })
    ] }, slot)) }),
    error && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "pa-error", role: "alert", children: error })
  ] });
}
function IdentitySection({ usePa, form }) {
  let identity = usePa((s) => s.identity), config = useForm(form), values = config.value ?? identity, [draft, setDraft] = (0, import_react26.useState)(), { busy, error, run } = useWrite(form), update = (field, value) => {
    setDraft({ fields: { ...draft?.fields, [field]: value }, revision: draft?.revision ?? config.revision });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)(Section, { title: identity.agentName, children: [
    /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(AvatarSettings, { identity }),
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("form", { className: settings_default.form, onSubmit: (event) => {
      event.preventDefault(), draft && run(Object.entries(draft.fields).map(([field, value]) => ({ op: "set", path: [field], value: value.trim() })), draft.revision).then((ok) => {
        (ok || form.getSnapshot().revision !== draft.revision) && setDraft(void 0);
      });
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("label", { className: settings_default.field, children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { children: "名字" }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "input",
          {
            className: "pa-field",
            required: !0,
            maxLength: 40,
            value: draft?.fields.agentName ?? values.agentName,
            disabled: busy || !config.writable,
            onChange: (event) => {
              update("agentName", event.target.value);
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("label", { className: settings_default.field, children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { children: "怎么叫你" }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "input",
          {
            className: "pa-field",
            maxLength: 40,
            value: draft?.fields.userTitle ?? values.userTitle,
            disabled: busy || !config.writable,
            onChange: (event) => {
              update("userTitle", event.target.value);
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("label", { className: settings_default.field, children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { children: "口吻" }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "textarea",
          {
            className: "pa-field",
            rows: 3,
            maxLength: 500,
            value: draft?.fields.persona ?? values.persona,
            disabled: busy || !config.writable,
            onChange: (event) => {
              update("persona", event.target.value);
            }
          }
        )
      ] }),
      error && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "pa-error", role: "alert", children: error }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "submit", className: "pa-btn", "data-primary": "", disabled: busy || !draft || !config.writable || !(draft.fields.agentName ?? values.agentName).trim(), children: "保存" })
    ] })
  ] });
}
function BoardSection({ controller, form, usePa, useWidgets, close }) {
  let { board, agentName } = usePa((s) => s.identity), config = useForm(form), phone = config.value?.board?.phone ?? board.phone, widgets = useWidgets().filter((widget) => widget.phone), uniquePins = [...new Set(phone.pins)], title = (id) => {
    let widget = widgets.find((row) => row.id === id);
    return widget?.phone?.title ?? (typeof widget?.title == "string" ? widget.title : id);
  }, { busy, error, run } = useWrite(form), write = (field, value) => {
    run([{ op: "set", path: ["board", "phone", field], value }], config.revision);
  }, move = (i, direction) => {
    let pins = [...uniquePins], next = i + direction, a = pins[i], b = pins[next];
    a !== void 0 && b !== void 0 && (pins[i] = b, pins[next] = a, write("pins", pins));
  }, disabled = busy || !config.writable || config.status !== "ready", extras = uniquePins.filter((id) => !PHONE_MAIN.has(id) && widgets.some((widget) => widget.id === id));
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)(Section, { title: "看板", children: [
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.field, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("strong", { children: "电脑布局" }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { className: "pa-btn", type: "button", onClick: () => {
        controller.openBoard(!0), close();
      }, children: "去编辑看板" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.field, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("strong", { children: "手机首页顺序" }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("fieldset", { className: "pa-segment", "aria-label": "手机首页顺序", children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("button", { type: "button", "aria-pressed": phone.order === "auto", disabled, onClick: () => {
          write("order", "auto");
        }, children: [
          agentName,
          "按急不急排"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", "aria-pressed": phone.order === "fixed", disabled, onClick: () => {
          write("order", "fixed");
        }, children: "我自己排" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.field, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("strong", { children: "置顶" }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.pins, children: [
        uniquePins.map((id, i) => /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.pin, children: [
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { children: title(id) }),
          phone.order === "fixed" && /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)(import_jsx_runtime29.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", "aria-label": `前移${title(id)}`, disabled: disabled || i === 0, onClick: () => {
              move(i, -1);
            }, children: "↑" }),
            /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", "aria-label": `后移${title(id)}`, disabled: disabled || i === uniquePins.length - 1, onClick: () => {
              move(i, 1);
            }, children: "↓" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", "aria-label": `取消置顶${title(id)}`, disabled, onClick: () => {
            write("pins", uniquePins.filter((pin) => pin !== id));
          }, children: "×" })
        ] }, id)),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)(
          "select",
          {
            className: "pa-field",
            "aria-label": "置顶组件",
            value: "",
            disabled,
            onChange: (event) => {
              event.target.value && write("pins", [...uniquePins, event.target.value]);
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("option", { value: "", children: "＋ 置顶" }),
              widgets.filter((widget) => !uniquePins.includes(widget.id)).map((widget) => /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("option", { value: widget.id, disabled: !PHONE_MAIN.has(widget.id) && extras.length >= PHONE_EXTRA, children: title(widget.id) }, widget.id))
            ]
          }
        )
      ] })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "pa-error", role: "alert", children: error })
  ] });
}
var COLORS = [["#4655D4", "靛蓝"], ["#1F7A6D", "青绿"], ["#C2571A", "橙"], ["#1C1D1F", "墨"]], LOOK_KEYS = ["accent", "assistant", "work"];
function AppearanceSection({ usePa, form }) {
  let identity = usePa((s) => s.identity), config = useForm(form), values = config.value ?? identity, [draft, setDraft] = (0, import_react26.useState)(), { busy, error, run } = useWrite(form), disabled = busy || !config.writable, accent = draft?.fields.accent ?? values.accent, update = (field, value) => {
    setDraft({ fields: { ...draft?.fields, [field]: value }, revision: draft?.revision ?? config.revision });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(Section, { title: "外观", children: /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("form", { className: settings_default.form, onSubmit: (event) => {
    if (event.preventDefault(), !draft) return;
    let ops = LOOK_KEYS.flatMap((field) => {
      let value = draft.fields[field]?.trim();
      return value === void 0 ? [] : [{ op: "set", path: field === "accent" ? ["accent"] : ["modeNames", field], value }];
    });
    run(ops, draft.revision).then((ok) => {
      (ok || form.getSnapshot().revision !== draft.revision) && setDraft(void 0);
    });
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.field, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("strong", { children: "主题色" }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.colors, children: [
        COLORS.map(([color, name2]) => /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "button",
          {
            type: "button",
            className: settings_default.swatch,
            style: { backgroundColor: color },
            "aria-label": name2,
            "aria-pressed": accent.toUpperCase() === color,
            disabled,
            onClick: () => {
              update("accent", color);
            }
          },
          color
        )),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "input",
          {
            type: "color",
            "aria-label": "自定主题色",
            value: ACCENT_PATTERN.test(accent) ? accent : values.accent,
            disabled,
            onChange: (event) => {
              update("accent", event.target.value);
            }
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.field, children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("strong", { children: "左上角两个界面的名字" }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: settings_default.modeFields, children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "input",
          {
            className: "pa-field",
            "aria-label": "助理界面的名字",
            required: !0,
            maxLength: 24,
            value: draft?.fields.assistant ?? values.modeNames.assistant,
            disabled,
            onChange: (event) => {
              update("assistant", event.target.value);
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(
          "input",
          {
            className: "pa-field",
            "aria-label": "编程界面的名字",
            required: !0,
            maxLength: 24,
            value: draft?.fields.work ?? values.modeNames.work,
            disabled,
            onChange: (event) => {
              update("work", event.target.value);
            }
          }
        )
      ] })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "pa-error", role: "alert", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "submit", className: "pa-btn", "data-primary": "", disabled: disabled || !draft || !(draft.fields.assistant ?? values.modeNames.assistant).trim() || !(draft.fields.work ?? values.modeNames.work).trim(), children: "保存" })
  ] }) });
}
function ChannelSection({ usePa }) {
  let timeZone = usePa((state) => state.timeZone), { data, now, loading, error } = useDay(void 0), time2 = (at) => whenText(new Date(at).toISOString(), data?.timeZone ?? timeZone, now), channels = data?.channels;
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)(Section, { title: "通道", children: [
    /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(PhonePairing, {}),
    error && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "pa-error", role: "alert", children: error }),
    !error && !channels?.length && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "pa-meta", children: loading ? "加载中" : channels ? "暂无通道" : "还没接上" }),
    channels && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("ul", { className: settings_default.channelRows, children: channels.map((channel) => {
      let state = channelState(channel), records = [
        channel.lastInboundAt !== void 0 && `收到 ${time2(channel.lastInboundAt)}`,
        channel.lastOutboundAt !== void 0 && `发出 ${time2(channel.lastOutboundAt)}`
      ].filter(Boolean);
      return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("li", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("strong", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("i", { "data-online": state.online || void 0 }),
          channelLabel(channel.id)
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { className: "pa-meta", children: [state.text, ...records, !records.length && channel.since !== void 0 && time2(channel.since)].filter(Boolean).join(" · ") }),
        channel.detail && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("small", { className: "pa-meta", children: channel.detail })
      ] }, channel.id);
    }) })
  ] });
}
function installSettings(ctx, controller, useWidgets, form) {
  let share = () => ({ hooks: { pa: controller.state }, controller, useWidgets, form }), sections = () => ctx.slots.inject("settings.section", () => {
    let register = (id, order, label, component) => ctx.slots.register({
      name: "settings.section",
      id,
      order,
      label,
      inject: share
    }, component), identitySection = () => register(IDENTITY_SECTION, 10, controller.state.getSnapshot().identity.agentName, IdentitySection), board = register(PA_SETTINGS_ID + ".board", 20, "看板", BoardSection), channels = register(PA_SETTINGS_ID + ".channels", 25, "通道", ChannelSection), voice = register(PA_SETTINGS_ID + ".voice", 26, "语音", VoiceSection), remote = register(PA_SETTINGS_ID + ".remote", 28, "远程接入", RemoteSection), look = register(PA_SETTINGS_ID + ".appearance", 30, "外观", AppearanceSection), removeIdentity = identitySection(), name2 = controller.state.getSnapshot().identity.agentName, unsubscribe = controller.state.subscribe(() => {
      let next = controller.state.getSnapshot().identity.agentName;
      name2 !== next && (name2 = next, removeIdentity(), removeIdentity = identitySection());
    });
    return () => {
      unsubscribe(), removeIdentity(), board(), channels(), voice(), remote(), look();
    };
  }), icons = () => ctx.slots.inject("settings.section.icon", () => {
    let off = [
      [IDENTITY_SECTION, PixelCatIcon],
      [PA_SETTINGS_ID + ".board", BoardIcon],
      [PA_SETTINGS_ID + ".channels", ChannelIcon],
      [PA_SETTINGS_ID + ".voice", VoiceIcon],
      [PA_SETTINGS_ID + ".remote", RemoteIcon],
      [PA_SETTINGS_ID + ".appearance", PaletteIcon]
    ].map(([id, Icon]) => ctx.slots.register({ name: "settings.section.icon", id }, Icon));
    return () => {
      for (let dispose of off) dispose();
    };
  });
  return ctx.effect(() => ctx.configForms.whileServed([PA_SETTINGS_ID], () => {
    let offSections = sections(), offIcons = icons();
    return () => {
      offIcons(), offSections();
    };
  }), "pa-ui: settings");
}

// src/client/steer.ts
var KEY2 = "settings.general.item";
function preferSteer(ctx) {
  let store, own = "queue", off, hold = () => {
    if (!store) return;
    let value = store.getSnapshot();
    value !== "steer" && (own = value, store.set("steer"));
  }, attach = () => {
    store !== void 0 || (store = ctx.slots.entries(KEY2).find((e) => e.options.id === "composer-enter")?.inject?.()?.hooks?.busyEnter, store === void 0) || (own = store.getSnapshot(), off = store.subscribe(hold), hold());
  }, unwatch = ctx.slots.subscribe(KEY2, attach);
  return attach(), () => {
    unwatch(), off?.(), store?.set(own);
  };
}

// src/client/sidebar/ModeRow.tsx
var import_dsh_client_ui_primitives9 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime30 = require("react/jsx-runtime");
function ModeRow({ wide, children, controller, usePa }) {
  let mode = usePa((s) => s.mode), { assistant, work } = usePa((s) => s.identity.modeNames), next = mode === "pa" ? "coding" : "pa", toggleLabel = `切到${next === "pa" ? assistant : work}`;
  return /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("div", { className: sidebar_default.top, "data-wide": wide || void 0, children: [
    wide ? /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(
      import_dsh_client_ui_primitives9.SegmentedControl,
      {
        id: "pa-mode",
        label: "界面",
        className: sidebar_default.mode,
        value: mode,
        options: [{ value: "pa", label: assistant }, { value: "coding", label: work }],
        onChange: (v) => {
          controller.setMode(v);
        }
      }
    ) : /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(import_dsh_client_ui_primitives9.Tooltip, { label: toggleLabel, delayMs: 300, children: /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("button", { type: "button", className: sidebar_default.railMode, "aria-label": toggleLabel, onClick: () => {
      controller.setMode(next);
    }, children: mode === "pa" ? assistant : work }) }),
    mode === "coding" && /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("div", { className: sidebar_default.below, children })
  ] });
}

// src/client/sidebar/PaNav.tsx
var import_dsh_client_ui_primitives10 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime31 = require("react/jsx-runtime"), EMPTY2 = [];
function PaNav({ wide, controller, usePa, useSessions, useSessionStatus, usePanelInfo }) {
  let mainId = usePa((s) => s.mainId), panel = usePanelInfo((info) => info.activePanelId), { agentName } = usePa((s) => s.identity), current = useSessions((s) => Object.values(s.byId).find((r) => (r.retainedBy.mainView ?? 0) > 0)?.id), catalog = useSessions((s) => mainId === void 0 ? EMPTY2 : s.projectionsBySession[mainId]?.values?.subagentCatalog ?? EMPTY2), activeIds = useSessionStatus((s) => catalog.filter((t) => s.get(t.id)?.running).map((t) => t.id).join(`
`)), active = activeIds ? catalog.filter((t) => activeIds.split(`
`).includes(t.id)).reverse() : EMPTY2, slot = useAvatarSlot(useSessionStatus, mainId);
  return /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)("nav", { className: sidebar_default.nav, "data-wide": wide || void 0, "aria-label": agentName, children: [
    /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(Item, { wide, label: "看板", current: panel === BOARD_PANEL, icon: /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(BoardIcon, { size: 18 }), onClick: () => {
      controller.openBoard();
    } }),
    /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(
      Item,
      {
        wide,
        label: agentName,
        current: panel === null && current === mainId,
        icon: /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(ChatIcon, { size: 18 }),
        badge: slot === "waiting" ? "等你" : void 0,
        running: slot === "busy",
        onClick: () => {
          controller.openChat();
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(Item, { wide, label: "事件", current: panel === EVENTS_PANEL, icon: /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(ThingsIcon, { size: 18 }), onClick: () => {
      controller.openEvents();
    } }),
    wide && /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)(import_jsx_runtime31.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("div", { className: sidebar_default.heading, children: "正在跑" }),
      active.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("span", { className: sidebar_default.noTasks, children: "暂无" }),
      mainId !== void 0 && active.map((t) => /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(
        Item,
        {
          wide: !0,
          label: t.label,
          current: panel === null && current === t.id,
          icon: /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(import_dsh_client_ui_primitives10.StateDot, { state: "ongoing" }),
          small: !0,
          onClick: () => {
            controller.openTask({ parentSessionId: mainId, childSessionId: t.id, mode: t.mode });
          }
        },
        t.id
      )),
      /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(SidebarChannels, {})
    ] })
  ] });
}
function SidebarChannels() {
  let { data } = useDay(void 0);
  return /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)("section", { className: sidebar_default.channelBox, "aria-label": "通道", children: [
    /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("h2", { children: "通道" }),
    /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(Channels, { channels: data?.channels })
  ] });
}
function Item({ wide, label, icon, current, badge, running = !1, small = !1, onClick }) {
  return /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(import_dsh_client_ui_primitives10.Tooltip, { label, delayMs: 500, disabled: wide, children: /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)(
    "button",
    {
      type: "button",
      className: sidebar_default.item,
      "data-small": small || void 0,
      "aria-label": wide ? void 0 : label,
      "aria-current": current ? "page" : void 0,
      onClick,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("span", { className: sidebar_default.glyph, "aria-hidden": "true", children: icon }),
        wide && /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("span", { className: sidebar_default.label, title: label, children: label }),
        wide && badge && /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("span", { className: sidebar_default.badge, children: badge }),
        wide && !badge && running && /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(import_dsh_client_ui_primitives10.StateDot, { state: "ongoing" })
      ]
    }
  ) });
}

// src/client/settings/OwnerSections.tsx
var import_react27 = require("react");
var import_jsx_runtime32 = require("react/jsx-runtime"), modelRowsSlot = "pa.settings.models", attentionRowsSlot = "pa.settings.attention", MODELS_SECTION = "pa.models", ATTENTION_SECTION = "pa.attention", MODELS_LABEL = "模型分工";
function useOwnerForm(form) {
  let snapshot = (0, import_react27.useSyncExternalStore)(
    (listener) => form.subscribe(listener),
    () => form.getSnapshot()
  ), [busy, setBusy] = (0, import_react27.useState)(!1), [error, setError] = (0, import_react27.useState)(""), write = async (path, value) => {
    setBusy(!0), setError("");
    try {
      await form.mutate([{ op: "set", path, value }], snapshot.revision) || setError("设置已刷新，请重新修改");
    } catch {
      setError("保存失败，请再试一次");
    } finally {
      setBusy(!1);
    }
  };
  return { value: snapshot.value, disabled: busy || !snapshot.writable || snapshot.status !== "ready", error, write };
}
function SettingRow({ title, detail, stacked, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("div", { className: settings_default.ownerRow, "data-stacked": stacked || void 0, children: [
    /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("strong", { children: title }),
      detail && /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("span", { className: "pa-meta", children: detail })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("div", { children })
  ] });
}
function ModelRow({ title, value = "", fallback = "使用默认模型", groups, disabled, onChange }) {
  let hasValue = groups.some((group) => group.models.some((model) => group.id + "/" + model.id === value));
  return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(SettingRow, { title, children: /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("select", { className: "pa-field", "aria-label": title + "用的模型", value, disabled, onChange: (event) => {
    onChange(event.target.value);
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("option", { value: "", children: fallback }),
    value && !hasValue && /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("option", { value, children: value }),
    groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("optgroup", { label: group.name, children: group.models.map((model) => /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("option", { value: group.id + "/" + model.id, children: [
      group.id,
      "/",
      model.id
    ] }, model.id)) }, group.id))
  ] }) });
}
function ownerRows(ctx, owner, slot, render, order = 0) {
  return ctx.configForms.whileServed([owner], () => ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: owner + "." + slot, order }, render)));
}
function installOwnerSections(ctx, owner, providersUrl) {
  let identity = ctx.configForms.get(PA_SETTINGS_ID);
  function Models({ renderSlot }) {
    let agentName = useForm(identity).value?.agentName?.trim() || DEFAULT_PREFERENCES.agentName, [catalog, setCatalog] = (0, import_react27.useState)(), [providers, setProviders] = (0, import_react27.useState)(), [loading, setLoading] = (0, import_react27.useState)(!0);
    (0, import_react27.useEffect)(() => {
      let abort = new AbortController();
      return Promise.resolve().then(() => ctx.remote.session.modelCatalog()).then((result) => {
        !abort.signal.aborted && result.ok && setCatalog(result.value);
      }).catch(() => {
      }).finally(() => {
        abort.signal.aborted || setLoading(!1);
      }), fetch(providersUrl, { signal: abort.signal }).then((response) => response.ok ? response.json() : void 0).then((rows) => {
        abort.signal.aborted || setProviders(rows ?? null);
      }).catch(() => {
        abort.signal.aborted || setProviders(null);
      }), () => {
        abort.abort();
      };
    }, []);
    let props = { groups: catalog?.groups ?? [], loading, agentName };
    return /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("section", { className: settings_default.section, "data-pa-settings": "", children: [
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("h2", { children: MODELS_LABEL }),
      renderSlot(modelRowsSlot, props),
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(SettingRow, { title: "已登录的服务商", detail: providers ? providers.length ? providers.length + " 个已连接" : "暂无登录" : providers === null ? "暂不可用" : "读取中", children: providers?.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("span", { className: settings_default.provider, children: [
        /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("i", {}),
        provider.label,
        /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("span", { className: "pa-meta", children: provider.kind })
      ] }, provider.id)) }),
      !loading && !catalog && /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("output", { className: "pa-error", children: "模型目录暂不可用" })
    ] });
  }
  function Attention({ renderSlot }) {
    return /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("section", { className: settings_default.section, "data-pa-settings": "", children: [
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("h2", { children: "打扰和审批" }),
      renderSlot(attentionRowsSlot, {})
    ] });
  }
  return ctx.configForms.whileServed([owner], () => {
    let sections = ctx.slots.inject("settings.section", () => {
      let offModels = ctx.slots.register({
        name: "settings.section",
        id: MODELS_SECTION,
        order: 26,
        label: MODELS_LABEL,
        children: { [modelRowsSlot]: { kind: "list", scope: "root" } }
      }, Models), offAttention = ctx.slots.register({
        name: "settings.section",
        id: ATTENTION_SECTION,
        order: 27,
        label: "打扰和审批",
        children: { [attentionRowsSlot]: { kind: "list", scope: "root" } }
      }, Attention);
      return () => {
        offAttention(), offModels();
      };
    }), icons = ctx.slots.inject("settings.section.icon", () => {
      let models = ctx.slots.register({ name: "settings.section.icon", id: MODELS_SECTION }, RolesIcon), attention = ctx.slots.register({ name: "settings.section.icon", id: ATTENTION_SECTION }, AttentionIcon);
      return () => {
        attention(), models();
      };
    });
    return () => {
      icons(), sections();
    };
  });
}

// src/client/index.ts
var name = "pa-ui", inject = ["slots", "sessions", "layout", "uiSession", "uiWorkspace", "uiConversation", "locale", "configForms"];
function apply(ctx) {
  let form = ctx.configForms.get(PA_SETTINGS_ID), useWidgets = widgetCatalog(ctx.slots), share = () => ({ hooks: { pa: controller.state }, controller, form, useWidgets }), install = () => {
    let disposers = [
      preferSteer(ctx),
      ...installChat(ctx, controller),
      ctx.slots.inject("main", () => ctx.slots.register({
        name: "main",
        key: BOARD_PANEL,
        inject: share,
        children: { "pa.board.widget": { kind: "list", scope: "root" } }
      }, BoardPage)),
      ctx.slots.inject("main", () => ctx.slots.register({
        name: "main",
        key: EVENTS_PANEL,
        inject: share
      }, EventsPage)),
      ctx.slots.inject("sidebar.workspaces", () => ctx.slots.register({
        name: "sidebar.workspaces",
        priority: -100,
        inject: () => ({ hooks: { pa: controller.state }, controller, sessions: ctx.sessions })
      }, PaNav)),
      ctx.slots.inject("settings.launcher", () => ctx.slots.register({ name: "settings.launcher", priority: -100 }, SettingsButton)),
      ctx.slots.inject("conversation.input.plan", () => ctx.slots.register({ name: "conversation.input.plan", priority: -100 }, Nothing)),
      ctx.slots.inject("conversation.input.permission", () => ctx.slots.register({ name: "conversation.input.permission", priority: -100 }, Nothing)),
      ctx.slots.inject("sidebar.brand.mark", () => ctx.slots.register({ name: "sidebar.brand.mark", priority: -100 }, Mark)),
      ctx.slots.inject("sidebar.brand.name", () => ctx.slots.register({
        name: "sidebar.brand.name",
        priority: -100,
        inject: share
      }, Brand))
    ];
    return () => {
      for (let dispose of disposers.reverse()) dispose();
    };
  }, controller = new PaController(ctx, install);
  BUILTINS.forEach((widget, order) => {
    registerWidget(ctx, widget, order);
  }), installSettings(ctx, controller, useWidgets, form), ctx.slots.inject("sidebar.session.action", () => ctx.slots.register({
    name: "sidebar.session.action",
    id: "pa-ui.mode",
    order: -100,
    inject: () => ({ hooks: { pa: controller.state }, controller })
  }, ModeRow)), ctx.effect(() => controller.start(), "pa-ui: mode");
}

return module.exports}});
