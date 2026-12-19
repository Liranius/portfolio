import type { Readings } from "./common";
import { data } from "./baseline-data";
import { icon } from "../articles/symbols";
import directory from "../shell/tools.json";
import type { Locale } from "../shell/routes";
import { helpers, pad } from "./common";

export function kit(lang: Locale, readings: Readings, hash = "") {
  const { t, ext, controls, related, clean, github } = helpers(lang, readings);
  const project = directory.find((p) => p.id === "plumbline")!;
  const modules = project.modules!;
  const baselinesProject = directory.find((p) => p.id === "baselines")!;
  const [key, slot] = hash.split("/");
  let moduleId: keyof typeof demos = key === "knowledge" || key === "standards" ? key : "inspector";
  let framework: keyof typeof data = key === "nx" || key === "nest" ? key : "vue";
  let fileIndex = Number.isInteger(+slot) && data[framework].files[+slot] ? +slot : 0;
  let example = 0,
    after = false;
  const demos = { inspector, knowledge, standards };
  // A suspended bob, registration marks and a projection onto the drafting plane.
  function plumb() {
    const ticks = Array.from(
      { length: 61 },
      (_, i) =>
        `<path transform="rotate(${(i - 30) * 1.5} 290 0)" d="M290 297v${i % 5 ? 6 : 14}"/>`,
    ).join("");
    return `<svg class="plumb" viewBox="0 0 580 350" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="pl-metal" x1="0" y1="0" x2="0.9" y2="0.4"><stop stop-color="#5cc6ac"/><stop offset=".4" stop-color="#dafff0"/><stop offset=".43" stop-color="#77d9b5"/><stop offset="1" stop-color="#14665e"/></linearGradient>
      <pattern id="pl-grid" width="70" height="32" patternUnits="userSpaceOnUse"><path d="m0 16 35-16 35 16-35 16z" stroke="#88dfc6" opacity=".28" stroke-width=".8"/></pattern>
      <radialGradient id="pl-glow"><stop stop-color="#86ffce" stop-opacity=".48"/><stop offset="1" stop-color="#58c6ae" stop-opacity="0"/></radialGradient>
    </defs>
    <g stroke="#96d5c7" opacity=".46" stroke-width=".9">
      <path d="M61 0v350M519 0v350M0 84h580m-580 98h580M290 0v350" stroke-dasharray="3 7"/>
      <path d="M53 84h16m-8-8v16m450-8h16m-8-8v16m-466 90h16m-8-8v16m450-8h16m-8-8v16M39 270h502"/>
      <circle cx="290" cy="152" r="113"/><circle cx="290" cy="152" r="123" stroke-dasharray="1 5"/>
      <path d="M112 152h356m-328-57L440 209M140 209 440 95" stroke-dasharray="5 5"/>
      <path d="M76 214A303 303 0 0 0 504 214" stroke="#b6ffe2"/>${ticks}
    </g>
    <path d="m78 270 212-97 212 97-212 97z" fill="url(#pl-grid)" stroke="#8ce0c3" stroke-opacity=".5"/>
    <path d="M160 270l130-60 130 60-130 60z" fill="#18443f" fill-opacity=".38" stroke="#8ce0c3" stroke-opacity=".55"/>
    <g stroke="#8ce0c3" opacity=".55"><ellipse cx="290" cy="270" rx="75" ry="32"/><ellipse cx="290" cy="270" rx="46" ry="18"/><path d="M150 270h280m-140-33v92"/></g>
    <ellipse cx="290" cy="270" rx="90" ry="37" fill="url(#pl-glow)"/>
    <g fill="#102f2f" opacity=".94">
      <rect x="277" y="316" width="22" height="17" rx="3"/>
      <rect x="91" y="236" width="36" height="17" rx="3"/>
      <rect x="454" y="236" width="36" height="17" rx="3"/>
    </g>
    <g fill="#acd9ce" font-size="12" font-family="monospace"><text x="80" y="72">Y</text><text x="501" y="260">X</text><text x="280" y="329">0°</text><text x="94" y="249">−35°</text><text x="457" y="249">+35°</text></g>
    <g class="pl-weight">
      <path stroke="#c2fae7" stroke-width="1.6" d="M290 0v99"/><circle cx="290" cy="102" r="7" stroke="#b6eedb" stroke-width="3"/>
      <path d="M277 110h26v18h-26z" fill="url(#pl-metal)" stroke="#a4f9d7"/><path stroke="#15504a" d="M278 116h24m-24 5h24"/>
      <path d="M277 126h26l39 32-52 104-52-104z" fill="url(#pl-metal)" stroke="#93ebd1" stroke-width="1.2"/>
      <path d="m238 158 33 7 19 97z" fill="#4ca78f"/><path d="M271 165h38l-19 97z" fill="#affbe2"/>
      <path d="m309 165 33-7-52 104z" fill="#177467"/><path d="M303 126l6 39-18-1-1-38z" fill="#55bba0"/><path d="M271 165l6-39h13l1 38z" fill="#dbfff4"/>
      <path d="m238 158 33 7h38l33-7M271 165l19 97 19-97" stroke="#cdffeb" opacity=".8"/>
      <path d="m282 246 8 16 8-16z" fill="#ffd085"/>
    </g>
    <circle cx="290" cy="270" r="4" fill="#ffcb79"/>
    </svg>`;
  }

  function plumbline() {
    const p = project;
    return `<section class="pl-hero" aria-labelledby="pl-title">
    <div class="pl-intro"><span class="kit-status">${p.tag[lang]}</span><h1 id="pl-title">Plumbline</h1>
    <p>${p.description[lang]}</p>
    <button data-explore>${t("看三个案例", "Explore three cases")}${icon("arrow")}</button></div>
    ${plumb()}</section>
    <div data-static>${modules.map((m) => `<section class="pl-summary" id="${m.id}"><h2>${m.name[lang]}</h2><p>${m.desc[lang]}</p>${related(m.id)}</section>`).join("")}</div>
    <section class="pl-lab" aria-label="${t("能力演示", "Capability demos")}" tabindex="-1">
    <div class="pl-choices" role="group" aria-label="${t("计划模块", "Planned modules")}">${modules.map((m, i) => `<button data-module="${m.id}" aria-pressed="${moduleId === m.id}"><small>${pad(i + 1)}</small><span><strong>${m.name[lang]}</strong><span>${m.desc[lang]}</span></span>${icon("chevron")}</button>`).join("")}</div>
    <div class="pl-demo">${showDemo()}</div></section>
    <div class="kit-tail"><div><h2>${t("从现有工程开始", "Starting with existing projects")}</h2><p>${t("我计划先让 Plumbline 诊断 Vue 3、Vite 和 TypeScript 项目。上面的案例展示了设计依据，工具还在筹备中。新项目可以先参考已公开的基线。", "I plan to start with diagnostics for existing Vue 3, Vite and TypeScript projects. These cases inform the design of Plumbline, which is still in planning. The public baselines are available for new projects.")}</p></div><a href="/${lang}/tools/baselines/">${baselinesProject.name[lang]}${icon("arrow")}</a></div>`;
  }
  function inspector() {
    const probes = [
      [
        "TypeScript",
        "TS2322",
        t(
          "把数字赋给字符串，类型检查却跳过了这份文件。",
          "Assigning a number to a string passed because the file was outside the type check.",
        ),
        t(
          "把测试文件纳入类型检查后，数字赋给字符串会触发 TS2322。",
          "Including the file in type checking catches the number assigned to a string.",
        ),
      ],
      [
        "ESLint",
        "playwright/no-focused-test",
        t(
          "单独检查这份文件，Playwright 规则仍没识别出 test.only。",
          "Even when linting this file directly, the Playwright rule missed test.only.",
        ),
        t(
          "让专用规则匹配这套测试，ESLint 就能标出 test.only。",
          "Once the Playwright rules match this suite, ESLint flags test.only.",
        ),
      ],
      [
        "Playwright",
        "forbidOnly",
        t(
          "在 CI 环境列举用例，独占标记没有让命令失败。",
          "Listing tests in CI succeeded despite a focused test.",
        ),
        t(
          "第二套配置也开启了独占限制，CI 列举用例时就能拦下 test.only。",
          "With forbidOnly in the second configuration, CI rejects test.only while listing tests.",
        ),
      ],
    ];
    return `<div class="pl-demo-top"><span>${t("财事 · 历史复验", "FinEvent · Recorded trial")}</span>${controls("phaseview", [t("接入前", "Before"), t("接入后", "After")], Number(after), t("规范接入", "Adoption"))}</div>
    <h2>${t("120 项测试通过，还有什么漏掉了？", "120 tests passed. What did we miss?")}</h2>
    <p>${t("在 Varlet 套件里分别加一处类型错误和一个 test.only，观察三道检查的退出状态。", "Introduce a type error and a test.only marker separately in the Varlet suite. Compare the exit status of three checks.")}</p>
    <div class="probe-grid" role="group" aria-label="${t("选择检查项", "Choose a check")}">${probes.map(([name], i) => `<button data-sample="${i}" aria-pressed="${i === example}"><span>${name}</span><strong class="${after ? "" : "miss"}">${after ? t("已拦截", "Caught") : t("漏检", "Missed")}</strong><small>exit ${Number(after)}</small></button>`).join("")}</div>
    <div class="probe-note"><code>${probes[example][1]}</code><p>${probes[example][after ? 3 : 2]}</p></div>`;
  }
  function knowledge() {
    const options = [
      [
        t("不重试", "No retry"),
        t("按次计费，服务端不能去重。", "Billed per call with no deduplication."),
        t(
          "沿用这条决策。超时后可能已经扣费，先查交易状态。",
          "Use this decision. The call may have been charged, so check its status first.",
        ),
      ],
      [
        t("重试 1 次", "Retry once"),
        t("相同幂等键保证只扣一次费。", "The same idempotency key guarantees a single charge."),
        t(
          "新接口没有去重保证。即使只重试一次，也可能重复扣费。",
          "The new endpoint lacks that guarantee. Even one retry could charge twice.",
        ),
      ],
      [
        t("重试 5 次", "Retry five times"),
        t(
          "旧实现只用于免费、只读的状态查询。",
          "The old policy applied only to free, read-only status checks.",
        ),
        t(
          "计费调用的风险不同，查询接口的次数上限不适用。",
          "A billable request has different risks. The query retry limit does not apply.",
        ),
      ],
    ];
    return `<div class="pl-demo-top">${t("请求超时 · 情境示例", "Request timeout · Illustration")}</div>
    <h2>${t("三种旧实现，AI 该参考哪一种？", "Which of three retry policies should AI reuse?")}</h2>
    <p>${t("新接口按次计费，不能保证去重。选一段旧实现，沿着提交记录回到最初的决策。", "The new endpoint bills per call without guaranteed deduplication. Pick an implementation and trace its commit back to the decision.")}</p>
    ${controls(
      "sample",
      options.map((x) => x[0]),
      example,
      t("选择旧实现", "Select a policy"),
    )}
    <div class="decision-chain"><div><b>Git</b><span>${t("找到引入这条策略的变更", "Locate the change that introduced this policy")}</span></div><div><b>Basic Memory</b><span>${options[example][1]}</span></div><div><b>${t("当前判断", "Decision")}</b><span>${options[example][2]}</span></div></div>
    ${ext(github + modules.find((m) => m.id === "knowledge")!.links![0][2], t("本站的知识维护约定", "This site’s knowledge guide"))}`;
  }
  function standards() {
    const cases = [
      [
        t("并发占用", "Overlap"),
        t(
          "两个客户端同时预订同一设备的重叠时段，分别写入两个实例。",
          "Two clients book overlapping slots for one device via different instances.",
        ),
        "201 + 409",
        t(
          "一笔成功，一笔冲突。查数据库，只有一笔有效预约。",
          "One succeeds and one conflicts. The database must contain just one active booking.",
        ),
      ],
      [
        t("丢失响应", "Lost response"),
        t(
          "创建成功后丢弃响应，用同一员工和幂等键向另一个实例重试。",
          "Drop the response after creation. Retry on another instance with the same employee and key.",
        ),
        "ID₁ = ID₂",
        t(
          "两次请求对应同一条预约。用相同键改约其他时段，应该返回 409。",
          "Both calls refer to one booking. Changing the slot with the same key must return 409.",
        ),
      ],
      [
        t("相邻时段", "Adjacent slots"),
        t(
          "同一台设备，第一笔预约结束时，第二笔恰好开始。",
          "The second booking starts exactly when the first one ends on the same device.",
        ),
        "[10, 11)  [11, 12)",
        t(
          "两笔都能预订。用这个边界条件排除把合法预约也拦下的实现。",
          "Both bookings must be accepted. This catches implementations that reject valid adjacent slots.",
        ),
      ],
    ];
    const c = cases[example];
    return `<div class="pl-demo-top">${t("Nest 基线 · 公开验收样例", "Nest baseline · Public acceptance example")}</div>
    <h2>${t("一句「不能重复预约」怎么验收？", "How do you verify “no double bookings”?")}</h2>
    <p>${t("给每条规则配一个可复现的场景，再说明应当看到什么结果。", "Pair each rule with a reproducible scenario and an observable outcome.")}</p>
    ${controls(
      "sample",
      cases.map((x) => x[0]),
      example,
      t("预约场景", "Booking scenario"),
    )}
    <div class="pl-contract"><p>${c[1]}</p><code>${c[2]}</code><p>${c[3]}</p></div>
    ${ext(github + data.nest.repo + "/blob/" + data.nest.sha + "/docs/booking-acceptance.md", t("查看预约验收记录", "Booking acceptance record"))}`;
  }
  function showDemo() {
    const m = modules.find((m) => m.id === moduleId)!;
    return `<div class="pl-content" data-case="${moduleId}">${demos[moduleId]()}</div>${related(m.id)}`;
  }
  function frameworkNames() {
    return {
      vue: ["Vue", t("前端应用", "Frontend")],
      nx: ["Vue + Nest", t("全栈工作区", "Full stack")],
      nest: ["Nest", t("后端服务", "Backend")],
    };
  }

  function blueprint(i: number) {
    const draw = [
      '<path d="M5 9h44v34H5zm0 9h44M10 13.5h2m4 0h2m-5 12h12v10H13zm18 0h10m-10 6h7"/>',
      '<path d="M4 6h20v15H4zm26 25h20v15H30zM14 21v17h16M40 31V14H24M9 11h10m16 25h10"/><circle cx="14" cy="38" r="3" fill="currentColor"/><circle cx="40" cy="14" r="3" fill="currentColor"/>',
      '<path d="M6 8h42v15H6zm0 22h42v15H6zm7-15h3m-3 22h3m10-22h15M26 37h15"/>',
    ];
    return `<svg aria-hidden="true" viewBox="0 0 54 52" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round">${draw[i]}</svg>`;
  }
  function baselines() {
    return `<div class="base-title"><h1>${baselinesProject.name[lang]}</h1><p>${t("我做了三套新项目模板，预先配好代码检查、测试和持续集成，团队可以直接开始开发。", "I built three starter projects so a team can start coding with code checks, tests and continuous integration already in place.")}</p></div>
      <h2 class="base-step" id="stack-label"><span>01</span>${t("选择项目模板", "Choose a starter project")}</h2>
      <div class="base-types" role="group" aria-labelledby="stack-label">${Object.entries(
        frameworkNames(),
      )
        .map(
          ([id, [name, sub]], i) =>
            `<button data-stack="${id}" aria-pressed="${id === framework}">${blueprint(i)}<span><strong>${name}</strong><small>${sub}</small></span></button>`,
        )
        .join("")}</div>
      <div class="base-explorer">${showExplorer()}</div>
      <div class="kit-tail"><div><h2>${t("已有项目如何接入？", "Working with an existing project?")}</h2><p>${t("先核对现有检查的覆盖范围。到 Plumbline 看一次真实的漏检复验。", "Check the reach of your current tooling first. Explore a missed check in the Plumbline case study.")}</p></div><a href="/${lang}/tools/plumbline/#inspector">Plumbline ${icon("arrow")}</a></div>`;
  }
  const fileIcon = `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-linejoin="round" aria-hidden="true"><path d="M4 2h8l4 4v12H4zM12 2v5h4M7 10h6m-6 3h5"/></svg>`;
  function fileNames() {
    const nx = framework === "nx";
    return [
      nx ? t("Web 构建", "Web build") : t("类型检查", "Types"),
      nx ? t("API 打包", "API packaging") : t("静态检查", "Linting"),
      t("端到端测试", "E2E tests"),
      t("提交检查", "Git hooks"),
      t("持续集成", "CI"),
      t("知识复核", "Knowledge"),
    ];
  }
  function paintCode(source: string) {
    const tokens = source.split(
      /("[^"\n]*"|'[^'\n]*'|\btrue\b|\bfalse\b|\bpnpm\b|\brun:|\bname:)/g,
    );
    return tokens
      .map((s, i) =>
        i % 2
          ? `<span class="${/^['"]/.test(s) ? "literal" : "keyword"}">${clean(s)}</span>`
          : clean(s),
      )
      .join("");
  }
  function showFile() {
    const { repo, sha, files } = data[framework];
    const { path, line, code, goal, zh, en } = files[fileIndex];
    const lines = code.split("\n");
    const indent = Math.min(
      ...lines.filter((x) => x.trim()).map((x) => x.match(/^\s*/)![0].length),
    );
    const range = `L${line}` + (lines.length > 1 ? `-L${line + lines.length - 1}` : "");
    return `<div class="base-caption"><strong>${t(goal[0], goal[1])}</strong>${ext(`${github}${repo}/blob/${sha}/${path}#${range}`, t("查看源码", "View source"))}</div>
      <p>${t(zh, en)}</p>
      <div class="code-window"><div>${icon("code")}<span>${path}</span></div>
      <pre tabindex="0" role="region" aria-label="${t("配置片段", "Configuration excerpt")} ${path}"><code>${lines.map((s, i) => `<span class="code-line"><i aria-hidden="true">${line + i}</i><span>${paintCode(s.slice(indent))}</span></span>`).join("")}</code></pre></div>`;
  }
  function showExplorer() {
    const { repo, sha, files } = data[framework];
    const branch = framework === "nx" ? t("公开分支", "Public branch") : "main";
    const names = fileNames();
    return `<div class="base-meta"><h2 class="base-step" id="config-label"><span>02</span>${t(`查看 ${frameworkNames()[framework][0]} 模板配置`, `Explore the ${frameworkNames()[framework][0]} setup`)}</h2>
      ${ext(`${github}${repo}/tree/${sha}`, icon("github") + t("完整模板", "Full template"))}</div>
      <div class="base-browser"><div class="base-files" role="group" aria-labelledby="config-label">
      ${files.map(({ path }, i) => `<button data-source-file="${i}" aria-pressed="${fileIndex === i}">${fileIcon}<span>${names[i]}<small>${path}</small></span></button>`).join("")}</div>
      <div class="base-source">${showFile()}</div></div>
      <div class="base-version">${t("配置摘自", "Source")} <code>${repo}</code> · ${branch} · ${sha.slice(0, 7)}</div>
      ${related(baselinesProject.id)}`;
  }
  function bind(surface: HTMLElement, plumbPage: boolean) {
    const find = (selector: string) => surface.querySelector<HTMLElement>(selector)!;
    const sync = (anchor: string) => history.replaceState(history.state, "", "#" + anchor);
    const announce = (message: string) => {
      find("[role=status]").textContent = message;
    };
    if (hash) {
      find(".kit-page").innerHTML = plumbPage ? plumbline() : baselines();
      if (plumbPage && hash === moduleId) find(".pl-lab").scrollIntoView({ block: "start" });
    }
    surface.addEventListener("click", (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>(".kit-page button");
      if (!button) return;
      const d = button.dataset;
      const toggle = (selector: string) =>
        surface
          .querySelectorAll(selector)
          .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      if ("explore" in d) {
        const lab = find(".pl-lab");
        lab.focus({ preventScroll: true });
        lab.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      } else if (d.stack === "nx" || d.stack === "vue" || d.stack === "nest") {
        framework = d.stack;
        toggle("[data-stack]");
        sync(framework + "/" + fileIndex);
        find(".base-explorer").innerHTML = showExplorer();
        announce(data[framework].repo + " · " + fileNames()[fileIndex]);
      } else if (d.sourceFile) {
        fileIndex = Number(d.sourceFile);
        toggle("[data-source-file]");
        sync(framework + "/" + fileIndex);
        find(".base-source").innerHTML = showFile();
        announce(find(".base-caption strong").innerText + ". " + find(".base-source p").innerText);
      } else if (d.module || d.phaseview || d.sample) {
        if (d.module === "inspector" || d.module === "knowledge" || d.module === "standards") {
          moduleId = d.module;
          example = 0;
          toggle("[data-module]");
          sync(moduleId);
        } else if (d.phaseview) after = d.phaseview === "1";
        else example = Number(d.sample);
        find(".pl-demo").innerHTML = showDemo();
        if (!d.module)
          find(
            d.phaseview
              ? '[data-phaseview="' + d.phaseview + '"]'
              : '[data-sample="' + example + '"]',
          ).focus({ preventScroll: true });
        announce(
          find(d.module ? ".pl-demo h2" : ".probe-note,.decision-chain,.pl-contract").innerText,
        );
      }
    });
  }
  return { plumbline, baselines, bind };
}
