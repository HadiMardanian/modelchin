# SubAI Provider Manager

The interface is a right-to-left Persian desktop utility. Its visual language is quiet and task-focused: pale blue-gray canvas, white cards, dark text, and indigo for selection and primary actions. Preserve native form controls and the existing OpenCode and Codex workflow.

Color roles are defined in `public/style.css` under `:root`: canvas, text, muted text, brand, primary action, accent surface and text, borders, input surface, and success, warning, and danger states. Use these roles for new UI rather than repeating color values. Keep body and helper text at WCAG AA contrast, and pair status colors with text.

Cards and controls have soft corners, light borders, and restrained shadows. Inputs and actions need visible keyboard focus; compact actions have a minimum 44-pixel target. At narrow window widths, provider controls and target choices stack vertically. Respect reduced-motion preferences.

The supported desktop window can shrink to 480 pixels. Keep long model names and paths wrappable, allow dialogs to scroll in short windows or at increased zoom, and keep model selection and actions usable with touch as well as a pointer.
