---
name: ui-design
description: Apply these UI design guidelines whenever designing, implementing, modifying, or reviewing user interfaces. Skip backend-only work.
---

# UI Design Guidelines (Anti-AI Slop)

Design clean, functional interfaces around the task the user came to complete.

## Structure, layout and components

1. Avoid colored left borders on cards and list rows. Use type, spacing and thin neutral dividers for hierarchy.
2. Never nest modals. Use a page, drawer or steps within a single container for longer workflows.
3. Prevent layout shifts. Reserve space for dynamic content, set media dimensions and match loading placeholders to the final layout.
4. Make each actionable row clickable across its full area. Support keyboard activation, visible focus and independent secondary actions.
5. Keep one page structure across loading, empty, populated and error states.
6. Reuse components for equivalent actions and controls. Avoid arbitrary variants.
7. Keep scrolling predictable. Reserve scrollbar space where needed and preserve accessible native scrolling.

## Visual design, color and typography

8. Use solid colors and deliberate contrast. Avoid gradients, glows and neon shadows.
9. Use a consistent vector icon family with matching sizes and strokes. Never use emoji as controls or navigation icons.
10. Only show live indicators for genuine real-time activity.
11. Reserve badges for exceptions that need attention, such as failed or delayed items.
12. Limit font sizes. Establish a clear hierarchy with spacing and weight.
13. Omit redundant eyebrow labels above headings.

## Copy and content

14. Delete repeated descriptions and text that does not help complete a task.
15. Write direct, plain language. Skip marketing slogans and poetic filler.
16. Name the action on every button. Prefer “Send invite” or “Archive class” over “OK” or “Submit”.
17. Use familiar punctuation. Avoid decorative symbols and unusual characters in UI copy.
18. Never invent metrics, percentages or placeholder statistics. Show an honest empty state when data is unavailable.

## Process and review

19. Critique the result and remove more. Cut welcome banners, filler cards and decoration without a purpose.
20. Study established apps for comparable navigation, layout and interaction patterns. Choose familiar conventions for the user's task.

## Before marking the UI complete

- [ ] No gradients, glows, colored left stripes or emoji icons.
- [ ] No nested modals or loading jumps. Check narrow and wide screens.
- [ ] Buttons describe their actions.
- [ ] Badges flag exceptions only.
- [ ] Actionable rows work across their full area and with a keyboard.
- [ ] Copy is concise and all displayed data is genuine.
- [ ] Unnecessary decoration has been removed.
