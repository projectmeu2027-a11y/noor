<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Shared UI lives in `src/components/noor/` (AppShell, Mascot, button-styles, ui-bits); every page wraps its body in `AppShell`. Why: one header, footer and look across all pages.
- Sample content comes only from `src/lib/placeholder-data.ts`; pages never hard-code lesson, quiz or user data. Why: real textbook content replaces one file later.
- The mascot is rendered only through `Mascot`, which reads one asset pointer in `src/assets/`. Why: swapping in the official model is a one-file change.
- Colors, gradients and shadows are tokens and `@utility` classes in `src/styles.css`; components use no raw color classes. Why: keeps the purple/lavender/gold identity consistent.
- Use logical direction classes (`ms-`, `pe-`, `text-start`, `start-`) instead of left/right ones. Why: the whole app is RTL.
- Digits shown to users go through `toArabicDigits` in `src/lib/arabic.ts`. Why: identical output on server and browser.
- Route metadata uses `pageMeta` from `src/lib/seo.ts`. Why: consistent titles and share tags.
- Which lessons a student can open is decided only in `src/lib/lesson-access.ts`; loaders and pages call it instead of reading `status` directly. Why: one place owns the lock rule, so a locked lesson cannot leak through a link or a direct address.
- Page tests render through `src/test/render-at.tsx`, which drops the root head links. Why: jsdom never finishes loading the remote web-font stylesheet, so the router would hang before the page appears.
- Live quiz authorization and question loading live in `quiz.server.ts`; RPC declarations live in `quiz.functions.ts`, and grading/projection rules in `quiz-rules.ts`. Why: browser payloads never receive answer keys before completion.
- Quiz attempt completion uses the service-only `finish_quiz_attempt_once` RPC after server-side child/ownership validation. Why: duplicate concurrent submissions cannot overwrite a completed score or change rewards.
- Scope live quiz query keys by user ID. Why: switching accounts must not reuse another child's catalog/results.
- Signed-in lessons and journeys use `learning.functions.ts` and `LiveLearning`; sample pages remain only for signed-out previews. Why: actual locks and progress come from saved rows, while old sample content remains intact.
