# SubAI Provider Manager

The interface is a right-to-left Persian desktop utility. Its visual language is quiet and task-focused: pale blue-gray canvas, white cards, dark text, and indigo for selection and primary actions. Preserve native form controls and the existing OpenCode and Codex workflow.

Color roles are defined in `public/style.css` under `:root`: canvas, text, muted text, brand, primary action, accent surface and text, borders, input surface, and success, warning, and danger states. Use these roles for new UI rather than repeating color values. Keep body and helper text at WCAG AA contrast, and pair status colors with text.

The dark theme uses navy surfaces and lighter semantic colors while retaining the same indigo action hierarchy. Follow the system theme until the user chooses a theme; persist their choice locally.

Cards and controls have soft corners, light borders, and restrained shadows. Inputs and actions need visible keyboard focus; compact actions have a minimum 44-pixel target. At narrow window widths, provider controls and target choices stack vertically. Respect reduced-motion preferences.

The desktop window has a fixed 860 × 900 size. Split the workflow into steps and paginate provider and model lists so the window stays free of scrollbars. Keep model selection and actions usable with a keyboard as well as a pointer.
