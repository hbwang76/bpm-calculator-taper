# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-29 · 本站引擎只支持手动点拍测 BPM，无音频自动 BPM 检测、无调性检测（已上线 PRD 明确排除自动音频检测）。任何新页面不得承诺或展示"上传/录制音频自动检测 BPM 或调性"的功能或示例，否则会被规划拦截（如 /ai-bpm-key-detector 页停在建页前）。 — why: 增长页 /ai-bpm-key-detector 因页面承诺了引擎做不到的功能而停在写页前；记住这条避免以后再排同类页。 (from dijiang:turn_a54611dbe8f143e581df)

## Product decisions
- 2026-12-22 · GA4 analytics is installed and verified (P26 closed): lib/site-config.json analyticsTags {"ga4":"G-SDWL5KSJ6D"} is consumed by components/AnalyticsTags.tsx, which renders tags only on production builds — the preview stay — why: Owner principle P26 requires working analytics verified before launch. Measured: production build injects gtag G-SDWL5KSJ6D and fires g/collect beacons; preview HTML is gtag-free; CSP manifest carries googletagmanager/google-analytics hosts; deployed /api/_sit (from run_e2195c8c-077)

## Open issues
_(none yet)_

## Lessons
- 2026-12-29 · Bpm Calculator Taper is free-first: Google sign-in setup requests are reported blocked on the owner (no GOOGLE sign-in client id/secret in env), never implemented by a repair — no Sign in control, no /sign-in/ route, no  — why: Owner asked 2026-12-29 "接谷歌登录" (B1, orq_r1d6l8i1k3); env had no sign-in secrets ($SHIPSITE_SIGN_IN_PREVIEW/PRODUCTION empty) and the task's free-first rule forbids enabling sign-in during a repair. (from run_a81eb9bf-34b)
- 2026-12-23 · /terms/ 的四个合同锚点（the-service, fair-use, your-responsibility, changes）必须渲染为正文 <p> 内的 id，而不是加在 section 包裹层上：PageLayout 的 reading 判定会因包层结构失效，法务契约跳转也会落到空白处。 — why: 2026-12-22 修复 /terms/:rendered-layout：把别名锚点移到 body p 后五个 section 全部恢复 data-reading，索引导航与跳转（top≈84 可见）经 Playwright 在构建产物上实测通过。 (from run_5cc9e21f-da6)
- 2026-12-22 · BPM Calculator Tap 控件边线统一 2px solid #a68a5a（暖线），页眉页脚用 #1d1811 色阶带不用细线，输出四态（idle/tapping/answered/error）都要有可见文本且画进首屏草图——渲染检查会逐项测。 — why: 2026-12-22 渲染实测：#3a2f24 边线在台面上仅 1.2:1（controls:contrast 阻断）、header/footer 细线触发 design-tell:hairline、草图缺 error 态触发 tool-states:error-state；三项均已写入契约与 prose，勿回归。 (from run_cb92f869-770-design)
- 2026-12-22 · BPM Calculator Tap 设计基线：签名物件是「点按纸带」（每次点按打印一个刻度，间距稳定即读数稳定），视觉方向 808 Tap Bench（暖炭机身 #17130f + 柑橘 pad #f25c05 + 象牙数字），标题字体 Big Shoulders Display、正文 Work Sans；页眉页脚用色阶带不用细线；控件边线用加强暖线 #a68a5a 保 3:1；播放控件播放中必须画出 Pause 外观。 — why: check_design 全绿后敲定的设计系统；后续构建、修复和场景工具页都要沿用同一 token 系统与纸带母题，渲染检查曾抓出细线、低对比边线和缺 Pause 态，勿回归。 (from run_a8f59ba8-648-design)
