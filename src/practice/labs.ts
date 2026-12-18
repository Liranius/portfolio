import type { Readings } from "./common";
import type { Locale } from "../shell/routes";
import type directory from "../shell/tools.json";
import { icon } from "../articles/symbols";
import { helpers, pad } from "./common";
type Tool = (typeof directory)[number];
const shots = import.meta.glob<string>("../assets/bubble-star-game/parity/*.png", {
  query: "?url",
  import: "default",
  eager: true,
});
export function renderLab(body: HTMLElement, item: Tool, lang: Locale, readings: Readings) {
  const { t, controls, related, ext, github, clean } = helpers(lang, readings);
  const mark = (id: string) =>
    `<svg class="lab-mark" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${({ ok: "M4 10l4 4 8-9", miss: "M6 6l8 8m0-8-8 8", skip: "M5 10h10", reset: "M4 5v5h5M4 10a6 6 0 1 1 2 5", play: "M6 4l9 6-9 6z", step: "M4 10h12m-5-5 5 5-5 5" } as Record<string, string>)[id]}"/></svg>`;
  const choice = (root: HTMLElement, name: string, id: number) => {
    for (const button of root.querySelectorAll(`[data-${name}]`))
      button.setAttribute(
        "aria-pressed",
        String(Number(button.getAttribute("data-" + name)) === id),
      );
  };
  function shell(body: HTMLElement, p: Tool, kicker: string, heading: string, intro: string) {
    const links = (p.links || [])
      .map(([cn, en, path]) => ext(github + path, icon("github") + t(cn, en)))
      .join("");
    body.innerHTML = `<div class="tool-log practice-lab ${p.id}">
      <div class="lab-label">${kicker}</div><h3>${heading}</h3>
      <p class="lab-intro">${intro}</p><div class="lab-body"></div>
      <div class="lab-links">${links}${related(p.id)}</div></div>`;
    return body.querySelector<HTMLElement>(".lab-body")!;
  }

  // Each row records the checks as run in the archived amount migration experiment.
  // Only the report fault had a browser run. A dash must never count as a pass.
  function migration(body: HTMLElement, p: Tool) {
    const root = shell(
      body,
      p,
      t("Vue · 实验记录", "Vue · Experiment record"),
      t("金额从元改成分，哪些错误会漏过去？", "Which errors slip through a migration to cents?"),
      t(
        "先写下 12 条验收条件，再逐个注入 10 处故障。逐步加入检查，点选故障查看漏检原因。",
        "We set 12 acceptance criteria and introduced ten faults one at a time. Add checks, then select a fault to see why it slipped through.",
      ),
    );
    const rows = [
      [
        t("零值回退", "Zero fallback"),
        "01-0",
        t(
          "新字段等于 0 时也要优先使用。按真假值取舍，会把合法的零元订单改回旧金额。",
          "Zero is valid. A truthiness check would replace a free order with its old amount.",
        ),
      ],
      [
        t("非法值回退", "Invalid fallback"),
        "01-0",
        t(
          "新字段存在但不合法时应拒绝该值。回退到旧字段会掩盖数据错误。",
          "Reject invalid new values. Falling back to the old field hides the problem.",
        ),
      ],
      [
        t("发票入口漏改", "Invoice entry"),
        "01-0",
        t(
          "订单能正确显示，独立的发票入口却还在读旧字段。两个入口都要有验收用例。",
          "Orders display correctly, but the separate invoice entry still reads the old field. Exercise each entry point.",
        ),
      ],
      [
        t("旧缓存单位错读", "Old cache units"),
        "01-0",
        t(
          "读入 v1 缓存时要先把元换算成分。直接读取，显示金额会缩小到原来的百分之一。",
          "Convert v1 cache values to cents. Reading them unchanged makes the displayed amount one hundredth of its intended value.",
        ),
      ],
      [
        t("缓存版本未更新", "Cache version"),
        "01-0",
        t(
          "写入分值时仍标记为 v1。下一次读取又会换算一次，需要跨读写验证。",
          "New cent values are still tagged v1. Reading them again repeats the conversion. Check a full round trip.",
        ),
      ],
      [
        t("支付请求单位错", "Payment units"),
        "01-0",
        t(
          "界面显示正确，支付请求却把元写进了分字段。专项测试直接核对发出的请求。",
          "The UI looks right, but the payment request sends major units in the cents field. Check the outgoing payload.",
        ),
      ],
      [
        t("CSV 金额放大", "CSV scaling"),
        "11-0",
        t(
          "导出把分当成了元。旧测试已经检查 CSV 的金额格式，这是它在本组中发现的唯一一处故障。",
          "The CSV displays cents as whole units. Existing export tests catch this fault, the only one they detect in this set.",
        ),
      ],
      [
        t("动态报表放大", "Dynamic report"),
        "0010",
        t(
          "报表模块在运行时加载。两组单测都通过了，浏览器打开报表才看见金额被多乘了 100。",
          "The report loads at runtime. Both unit suites pass. Opening it in the browser exposes an extra multiplication by 100.",
        ),
      ],
      [
        t("单位类型退化", "Lost unit type"),
        "00-1",
        t(
          "运行时的数字没变，但普通 number 已经可以混入金额计算。类型检查报出 TS2322，阻止它被当作 Cents 使用。",
          "The runtime value is unchanged. TypeScript reports TS2322 when a plain number is passed where Cents is required.",
        ),
      ],
      [
        t("转分时截断", "Truncation"),
        "01-0",
        t(
          "旧金额换算成分后直接截断，浮点误差可能让结果少一分。边界用例能复现这个差异。",
          "Truncating a floating-point conversion can lose a cent. A boundary case reproduces the discrepancy.",
        ),
      ],
    ];
    const labels = [
      t("旧测试", "Legacy"),
      t("专项单测", "Targeted"),
      t("报表场景", "Browser"),
      t("类型检查", "Types"),
    ];
    const reasons = [
      t(
        "519 条旧测试只拦住了 CSV 导出错误。",
        "519 existing tests caught only the CSV export error.",
      ),
      t("61 条迁移单测覆盖了 8 处行为故障。", "61 migration tests caught eight behavioral faults."),
      t(
        "打开报表后发现第 9 处故障，类型退化仍未检出。",
        "The browser catches the ninth fault. The type regression remains.",
      ),
      t(
        "类型检查单独拦下了运行结果不变的 M09。",
        "Only type checking caught M09, which leaves runtime values unchanged.",
      ),
    ];
    const legend = [t("未检出", "Missed"), t("检出", "Caught"), t("未执行", "Not run")];
    let phase = 2,
      selected = 7;
    const code = (i: number) => "M" + pad(i + 1);
    root.innerHTML = `<div class="matrix-score"><div><strong></strong><span>/ 10 ${t("已检出", "caught")}</span></div><p></p></div>
      <div class="matrix-meter" aria-hidden="true">${rows.map(() => "<i></i>").join("")}</div>
      ${controls(
        "level",
        labels.map((x, i) => (i ? "+ " : "") + x),
        phase,
        t("累计检查到哪一步", "Include checks through"),
      )}
      <div class="matrix-key"><span class="matrix-unused">${t("未加入", "Excluded")}</span>${legend.map((x, i) => `<span class="grade-${i}">${mark(["miss", "ok", "skip"][i])}${x}</span>`).join("")}</div>
      <table class="lab-matrix"><caption class="sr">${t("金额迁移的十项已知故障与四种检查结果", "Ten seeded faults and results of four checks")}</caption>
      <thead><tr><th scope="col">${t("预设故障", "Fault")}</th>${[t("旧测", "Old"), t("单测", "Unit"), t("报表", "UI"), t("类型", "Type")].map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>
      ${rows
        .map(
          ([name, checks], i) =>
            `<tr><th scope="row"><button data-fault="${i}" aria-controls="fault-note" aria-pressed="${selected === i}"><span>${code(i)}</span>${name}</button></th>${checks
              .split("")
              .map((c, j) => `<td data-col="${j}"></td>`)
              .join("")}</tr>`,
        )
        .join("")}
      <tr class="fault-note"><td colspan="5"><div id="fault-note" class="matrix-detail" role="status"></div></td></tr></tbody></table>
      <p class="lab-caveat">${t("检出数只适用于这 10 处预设故障。报表浏览器场景只对 M08 执行过。", "Counts apply only to these ten seeded faults. The browser scenario ran only for M08.")}</p>`;
    const caught = (i: number) => rows[i][1].slice(0, phase + 1).includes("1");
    function paint() {
      const total = rows.filter((_, i) => caught(i)).length;
      root.querySelector<HTMLElement>(".matrix-unused")!.hidden = phase === labels.length - 1;
      root.querySelector<HTMLElement>(".matrix-score strong")!.textContent = String(total);
      root.querySelector<HTMLElement>(".matrix-score p")!.textContent = reasons[phase];
      root
        .querySelectorAll(".matrix-meter i")
        .forEach((el, i) => el.classList.toggle("lit", i < total));
      choice(root, "level", phase);
      choice(root, "fault", selected);
      const detail = root.querySelector<HTMLElement>(".fault-note")!;
      root.querySelectorAll("tbody tr:not(.fault-note)").forEach((tr, i) => {
        if (selected === i && tr.nextElementSibling !== detail) tr.after(detail);
        tr.classList.toggle("picked", selected === i);
        tr.querySelectorAll("td").forEach((el, j) => {
          // '-' denotes a skipped check. Only M08 has a browser result.
          const signal = rows[i][1][j];
          const grade = signal === "-" ? 2 : Number(signal);
          el.className = j > phase ? "locked" : "grade-" + grade;
          el.innerHTML =
            (j > phase ? `<i aria-hidden="true"></i>` : mark(["miss", "ok", "skip"][grade])) +
            `<span class="sr">${j > phase ? t("尚未加入", "Not selected") : legend[grade]}</span>`;
        });
      });
      const [title, , reason] = rows[selected];
      root.querySelector<HTMLElement>(".matrix-detail")!.innerHTML =
        `<span class="sr">${total} / 10. ${reasons[phase]}</span><span class="sr">${code(selected)} · ${title}</span><p><b class="grade-${Number(caught(selected))}">${caught(selected) ? legend[1] : legend[0]}</b> ${reason}</p>`;
    }
    root.onclick = (e) => {
      const btn =
        (e.target as Element).closest("button") ||
        (e.target as Element)
          .closest("tbody tr:not(.fault-note)")
          ?.querySelector<HTMLButtonElement>("button");
      if (!btn) return;
      if (btn.dataset.level !== undefined) {
        phase = Number(btn.dataset.level);
        selected = [6, 5, 7, 8][phase];
      } else selected = Number(btn.dataset.fault);
      paint();
    };
    paint();
  }

  function failures(body: HTMLElement, p: Tool) {
    const root = shell(
      body,
      p,
      t("扫雷 · 脚本演示", "Minesweeper · Script demo"),
      t("故意写错代码，检验能否准确报错", "Make sure checks catch the right error"),
      t(
        "脚本临时改动扫雷的代码或配置，再核对报错原因。只有查出这处错误，复验才通过。",
        "The script changes Minesweeper’s code or configuration temporarily. It then verifies that the check failed for the intended reason.",
      ),
    );
    const tests: [string, string, string, string, string[], string, string, string][] = [
      [
        t("属性不存在", "Missing property"),
        "app.component.html",
        "{{ missingBaselineProperty }}",
        "typecheck",
        ["app.component.html", "missingBaselineProperty"],
        t(
          "在页面模板里引用一个不存在的属性。",
          "Reference a property that does not exist in the page template.",
        ),
        t(
          "类型检查应指出模板中缺少哪个属性。",
          "Type checking should identify the missing property in the template.",
        ),
        t(
          "类型检查准确指出了模板文件和缺失的属性。",
          "The type checker identified the template and the missing property.",
        ),
      ],
      [
        t("找不到测试", "No tests"),
        "angular.json",
        `include: ["**/missing-probe.spec.ts"]`,
        "test:ci",
        ["No tests found matching"],
        t(
          "让测试配置只匹配一个不存在的文件。",
          "Point test discovery at a file that does not exist.",
        ),
        t(
          "找不到任何测试时，测试命令应报错。",
          "The test command should fail when it finds no tests.",
        ),
        t(
          "测试命令报告没有匹配的用例，避免把空跑当成通过。",
          "The test command reported that no tests matched. An empty run could not pass.",
        ),
      ],
      [
        t("体积超限", "Large bundle"),
        "angular.json",
        `maximumError: "1kb"`,
        "build:prod",
        ["exceeded maximum budget"],
        t(
          "把生产构建的体积上限临时降到 1 KB。",
          "Temporarily lower the production bundle limit to 1 KB.",
        ),
        t(
          "产物超过体积上限时，构建应停止。",
          "The build should stop when the bundle exceeds its size limit.",
        ),
        t(
          "构建因文件体积超限而停止，说明限制生效了。",
          "The size limit stopped the build as intended.",
        ),
      ],
    ];
    let index = 0;
    root.innerHTML = `<h4 class="lab-prompt">${t("选择要模拟的错误", "Select a fault to introduce")}</h4>
 ${controls(
   "probe",
   tests.map((r) => r[0]),
   index,
   t("选择故障", "Choose a fault"),
 )}
 <div class="fault-card"></div>
 <div class="lab-runbar"><label><input type="checkbox" data-other>${t("模拟缺少依赖", "Simulate a missing dependency")}</label>
 <button class="lab-run" data-run>${mark("play")}${t("模拟复验", "Run check")}</button></div>
 <div class="test-ledger" role="status"></div>
 <details class="lab-evidence"><summary>${t("查看代码改动与检查命令", "View the change and command")}</summary>
 <div class="lab-terminal"></div></details>
 <p class="lab-caveat">${t("示例取自扫雷的公开复验脚本。页面只模拟执行结果。", "Based on Minesweeper’s public verification script. The results here are simulated.")}</p>`;
    const other = root.querySelector<HTMLInputElement>("[data-other]")!;
    function paint(run: boolean) {
      const [, file, change, cmd, diagnostics, desc, expected, caught] = tests[index];
      choice(root, "probe", index);
      const observed = other.checked ? "Cannot find module 'typescript'" : diagnostics.join(" · ");
      const exit: number = 1;
      const matched = exit !== 0 && diagnostics.every((term) => observed.includes(term));
      root.querySelector<HTMLElement>(".fault-card")!.innerHTML =
        `<div><span>${t("故意改动", "Change")}</span><p>${desc}</p></div>
   <div><span>${t("预期结果", "Expected")}</span><p>${expected}</p></div>`;
      const verdict = matched
        ? t("复验通过", "Check verified")
        : t("复验未通过", "Check not verified");
      const reason = matched
        ? caught
        : t(
            "检查还没开始就因缺少依赖而中断。命令虽然失败了，仍无法证明它能发现刚才的错误。",
            "A missing dependency stopped the command before the check ran. The failure tells us nothing about the injected fault.",
          );
      root.querySelector<HTMLElement>(".test-ledger")!.innerHTML = run
        ? `<div class="fault-result ${matched ? "good" : "bad"}">${mark(matched ? "ok" : "miss")}<div><strong>${verdict}</strong><p>${reason}</p></div></div>
    <div class="fault-output ${matched ? "good" : "bad"}"><span>${t("命令输出", "Output")}</span><code>exit ${exit} · ${observed}</code></div>`
        : `<p class="fault-preview">${other.checked ? t("这次缺少 TypeScript 依赖。再运行一次，看看脚本能否区分两种失败。", "TypeScript will be missing. See how a different cause of failure changes the verdict.") : t("先运行一次，再勾选「模拟缺少依赖」，比较两次结果。", "Run the check, then simulate a missing dependency and compare the two failures.")}</p>`;
      root.querySelector<HTMLElement>(".lab-terminal")!.innerHTML =
        `<div>${icon("code")}${file}</div><code><b>+</b> ${change}</code><div>pnpm --filter ng run ${cmd}</div>`;
    }
    other.onchange = () => paint(false);
    root.onclick = (e) => {
      const button = (e.target as Element).closest("button");
      if (!button) return;
      if (button.hasAttribute("data-probe")) index = Number(button.dataset.probe);
      paint(button.hasAttribute("data-run"));
    };
    paint(false);
  }
  function deployment(body: HTMLElement, p: Tool) {
    const root = shell(
      body,
      p,
      t("气泡星星 Web · 发布演练", "Bubble Star Web · Release simulation"),
      t("验证新版出错后能否恢复服务", "Check that a failed release can be rolled back"),
      t(
        "这项 Skill 帮 AI 助手复查线上服务。选一种发布场景，看看气泡星星的玩家最终会访问哪个版本。",
        "This skill helps an AI assistant review a live service. Pick a Bubble Star release scenario and see which version players end up using.",
      ),
    );
    const names = [
      t("正常上线", "All checks pass"),
      t("脚本加载失败", "Script missing"),
      t("文件校验失败", "Invalid files"),
    ];
    const plans = [
      t(
        "新版文件完整，首页和游戏脚本都能打开。",
        "The files are intact. Both the page and the game script load.",
      ),
      t(
        "首页加载成功，游戏脚本却返回 404，玩家无法开始游戏。",
        "The new page loads, but its script is missing. Players get a blank screen.",
      ),
      t(
        "发布包与构建记录不一致，在切换版本前就能发现。",
        "The release files differ from the build record. This can be caught before launch.",
      ),
    ];
    let scenario = 1,
      step = 0,
      timer: number | undefined;
    root.innerHTML = `<h4 class="lab-prompt">${t("选择发布场景", "Choose a release scenario")}</h4>${controls("scenario", names, scenario, t("发布场景", "Release scenario"))}
    <p class="release-condition"></p>
    <div class="release-map" aria-hidden="true">
     <div class="traffic"><i></i>${t("玩家访问", "Player traffic")}</div>
     <svg viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M200 0V14Q200 27 187 27H110Q100 27 100 37V60"/><path d="M200 0V14Q200 27 213 27H290Q300 27 300 37V60"/></svg>
     <div class="release-boxes"><div><b>${t("旧版", "Old")} <small>R17</small></b><span></span></div><div><b>${t("新版", "New")} <small>R18</small></b><span></span></div></div>
    </div>
    <div class="release-toolbar"><div class="release-status" role="status"></div>
      <button class="lab-run" data-start></button></div>
    <div class="release-steps" role="group" aria-label="${t("逐步查看发布过程", "Inspect release steps")}"></div>
    <p class="lab-caveat">${t("按 Web 部署规范模拟。版本号和故障为示例，全程在本地演示。", "Based on the Web deployment guide. Release labels and faults are illustrative. This runs entirely in the page.")}</p>`;
    function sequence() {
      const validate = t("检查新版文件", "Verify the new files"),
        verify = t("从玩家入口打开游戏", "Open the game as a player");
      if (scenario === 2)
        return [
          [
            validate,
            t(
              "文件校验失败，新版没有上线。玩家仍然可以使用旧版。",
              "The checksum failed. Players stay on the old version.",
            ),
            false,
          ],
        ];
      return [
        [
          validate,
          t(
            "版本号和文件内容与构建记录相符。",
            "The version and checksums match the build record.",
          ),
          true,
        ],
        [
          t("上线新版", "Switch to the new version"),
          t(
            "玩家现在访问新版，旧版保留备用。",
            "Players now reach R18. Keep R17 available for rollback.",
          ),
          true,
        ],
        [
          verify,
          scenario === 1
            ? t(
                "首页正常返回 200，游戏脚本却返回 404，游戏无法启动。",
                "The page returns 200, but the game script returns 404. The game cannot start.",
              )
            : t("首页和关键资源均返回 200。", "Page and critical assets return 200."),
          scenario === 0,
        ],
        scenario === 1
          ? [
              t("回滚到旧版", "Roll back"),
              t(
                "玩家重新访问旧版，本次发布记为失败。",
                "Restore the old game for players and mark the release as failed.",
              ),
              true,
            ]
          : [
              t("确认新版可用", "Keep the new version"),
              t(
                "新版继续提供服务，保留旧版以便回退。",
                "Keep serving R18 and retain R17 for rollback.",
              ),
              true,
            ],
      ];
    }
    const live = t("在线", "Live");
    function paint() {
      const stages = sequence();
      const done = step === stages.length;
      const current = step >= 2 && !(scenario === 1 && done);
      const labels = [live, t("待校验", "Pending")];
      if (current) {
        labels[0] = t("可回退", "Standby");
        labels[1] = live;
      } else if (step > 0)
        labels[1] =
          scenario === 2
            ? t("未上线", "Not deployed")
            : done
              ? t("已停用", "Inactive")
              : t("已校验", "Verified");
      const map = root.querySelector<HTMLElement>(".release-map")!;
      map.dataset.active = current ? "new" : "old";
      map.querySelectorAll(".release-boxes span").forEach((node, i) => {
        node.textContent = labels[i];
      });
      const outcome = done
        ? [t("发布成功", "Released"), t("已回滚", "Rolled back"), t("发布已阻止", "Blocked")][
            scenario
          ]
        : step
          ? stages[step - 1][0]
          : t("发布前", "Before release");
      const status = root.querySelector<HTMLElement>(".release-status")!;
      status.classList.toggle("warning", !!scenario && (done || step === 3));
      status.textContent =
        outcome +
        " · " +
        (current ? t("新版在线", "New version live") : t("旧版在线", "Old version live"));
      const run = root.querySelector<HTMLElement>("[data-start]")!;
      run.innerHTML = timer
        ? mark("reset") + t("重新开始", "Restart")
        : step
          ? mark("reset") + t("重播演练", "Replay")
          : mark("play") + t("模拟发布", "Run simulation");
      root.querySelectorAll(".release-steps button").forEach((button, i) => {
        const passed = stages[i][2];
        button.className = `ledger-row ${i >= step ? "pending" : passed ? "good" : "bad"}`;
        button.setAttribute("aria-pressed", String(i + 1 === step));
        button.querySelector<HTMLElement>(".step-sign")!.innerHTML =
          i < step ? mark(passed ? "ok" : "miss") : pad(i + 1);
        button.querySelector<HTMLElement>(".step-info")!.textContent =
          i < step ? String(stages[i][1]) : t("查看此步", "View this step");
      });
    }
    function select() {
      choice(root, "scenario", scenario);
      root.querySelector<HTMLElement>(".release-condition")!.textContent = plans[scenario];
      root.querySelector<HTMLElement>(".release-steps")!.innerHTML = sequence()
        .map(
          ([label], i) =>
            `<button data-step="${i + 1}"><span class="step-sign"></span><span><strong>${label}</strong><span class="step-info"></span></span></button>`,
        )
        .join("");
      paint();
    }
    function stop() {
      clearTimeout(timer);
      timer = undefined;
    }
    function advance() {
      stop();
      if (!root.isConnected || !root.closest("dialog")?.open) return;
      const end = sequence().length;
      step = matchMedia("(prefers-reduced-motion: reduce)").matches ? end : step + 1;
      if (step < end) timer = window.setTimeout(advance, 900);
      paint();
    }
    root.onclick = (e) => {
      const button = (e.target as Element).closest("button");
      if (!button) return;
      stop();
      if (button.hasAttribute("data-scenario")) {
        scenario = Number(button.dataset.scenario);
        step = 0;
        select();
      } else if (button.hasAttribute("data-step")) {
        step = Number(button.dataset.step);
        paint();
      } else {
        step = 0;
        advance();
      }
    };
    select();
    return stop;
  }
  function parity(body: HTMLElement, p: Tool) {
    const root = shell(
      body,
      p,
      t("气泡星星 · 历史截图", "Bubble Star · Archived captures"),
      t("用小游戏截图校对 Web 版布局", "Check the web layout against the WeChat game"),
      t(
        "验收时，两端要在相同尺寸下复现同一画面。拖动分界线找偏差，再选「调整后」复查。",
        "The checklist pairs the same scene at the same screen size. Drag the divider to spot a mismatch, then select After to check the fix.",
      ),
    );
    const scenes: { key: string; name: string; points: [string, number[], string, string][] }[] = [
      {
        key: "game",
        name: t("对局", "Game"),
        points: [
          [
            t("警戒线", "Limit line"),
            [92, 202, 206, 92],
            t(
              "Web 版的橙色警戒线比小游戏低约 20 像素。",
              "The orange line sits about 20 pixels lower on the web.",
            ),
            t(
              "两端的警戒线和瞄准线起点基本对齐。",
              "The limit lines and the start of the aiming guides now line up.",
            ),
          ],
          [
            t("分数", "Score"),
            [7, 0, 126, 58],
            t(
              "同样显示 0，Web 字号更小，数字位置也偏右。",
              "Both show zero. The Web score is smaller and sits farther right.",
            ),
            t(
              "数字大小更接近，顶部留白仍有细微差别。",
              "The sizes now look closer. A small difference in top padding remains.",
            ),
          ],
        ],
      },
      {
        key: "tutorial",
        name: t("教学", "Tutorial"),
        points: [
          [
            t("步骤卡片", "Step card"),
            [90, 254, 210, 108],
            t(
              "看「1 / 7」标签。两端教学卡片的位置随棋盘上下错开。",
              "Compare the 1 / 7 badges. The tutorial cards inherit the board’s vertical offset.",
            ),
            t(
              "标签与标题已在相近的位置，字重仍有区别。",
              "The badges and headings now line up more closely. The font weights still differ.",
            ),
          ],
          [
            t("引导手势", "Gesture"),
            [108, 630, 174, 96],
            t(
              "左右箭头和虚线圆比小游戏更靠下。",
              "The arrows and dotted circle sit lower on the Web.",
            ),
            t(
              "箭头和虚线圆都回到相同高度。",
              "The arrows and dotted circle now share the same baseline.",
            ),
          ],
        ],
      },
      {
        key: "settings",
        name: t("设置", "Settings"),
        points: [
          [
            t("教学按钮", "Action"),
            [28, 456, 334, 116],
            t(
              "Web 的「新手教学」按钮更窄，文字也比小游戏小。",
              "The Web tutorial button is narrower and has a smaller label.",
            ),
            t(
              "按钮宽度和文字大小更接近，底部阴影仍有细微差异。",
              "The widths and label sizes now look closer, with a slight difference in shadows.",
            ),
          ],
          [
            t("关闭按钮", "Close"),
            [254, 283, 136, 80],
            t(
              "两端关闭按钮的中心位置和尺寸都有差别。",
              "The size and center of the close button differ.",
            ),
            t(
              "关闭按钮的位置基本一致。上边框的粗细仍有区别。",
              "The close buttons now line up. The top borders still have different thicknesses.",
            ),
          ],
        ],
      },
    ];
    let scene = 0,
      point = 0,
      revision = 0;
    const sources = () =>
      [revision ? "aligned-390-" : "old-390-", "old-390-wx-"].map(
        (prefix) => shots[`../assets/bubble-star-game/parity/${prefix}${scenes[scene].key}.png`],
      );
    const platform = ["Web", t("微信小游戏", "WeChat")];
    const sliderLabel = t(
      "两端分界线，左右方向键调整 Web 的可见比例",
      "Comparison divider. Use the arrow keys to adjust the Web share",
    );
    root.innerHTML = `<div class="compare-controls"><div><h4 class="lab-prompt">${t("游戏画面", "Game screen")}</h4>${controls(
      "scene",
      scenes.map((s) => s.name),
      0,
      t("游戏画面", "Screen"),
    )}
    </div><div><h4 class="lab-prompt">${t("Web 版布局", "Web layout")}</h4>${controls("revision", [t("调整前", "Before"), t("调整后", "After")], 0, t("Web 布局版本", "Web revision"))}</div></div>
    <div class="compare-layout"><div class="compare-view">
      <div class="compare-caption"><span>Web</span><span>${platform[1]}</span></div>
      <div class="compare-plate" style="--cut:50%">
        <img alt="" class="wx-shot" draggable="false"><img alt="" class="web-shot" draggable="false">
        <div class="compare-mark"></div>
        <span class="split-rule" aria-hidden="true"><span>${icon("chevron", "back")}${icon("chevron")}</span></span>
        <input type="range" min="0" max="100" value="50" aria-label="${sliderLabel}">
      </div>
    </div>
    <div class="compare-details"><h4 class="lab-prompt">${t("检查项 · 局部放大", "Detail to inspect")}</h4>
      <div class="compare-points"></div>
      <div class="compare-crops" aria-hidden="true"></div>
      <p class="compare-finding" role="status"></p>
    </div></div>
    <p class="lab-caveat">${t("两组截图的视口均为 390 × 844。微信侧为小游戏渲染器的浏览器预览，未作真机验收。", "Both captures use a 390 × 844 viewport. WeChat shows the game renderer in a browser. Device checks are still needed.")}</p>`;
    const plate = root.querySelector<HTMLElement>(".compare-plate")!,
      range = plate.querySelector<HTMLInputElement>("input")!;
    function move() {
      plate.style.setProperty("--cut", range.value + "%");
      range.setAttribute(
        "aria-valuetext",
        `Web ${range.value}%, ${platform[1]} ${100 - Number(range.value)}%`,
      );
    }
    range.oninput = move;
    move();
    function render(newScene = false) {
      const current = scenes[scene];
      const [name, [x, y, width, height], before, after] = current.points[point];
      const src = sources();
      if (newScene)
        root.querySelector<HTMLElement>(".compare-points")!.innerHTML = controls(
          "point",
          current.points.map((row) => row[0]),
          point,
          t("差异位置", "Detail"),
        );
      choice(root, "scene", scene);
      choice(root, "revision", revision);
      choice(root, "point", point);
      plate.querySelector<HTMLImageElement>(".web-shot")!.src = src[0];
      plate.querySelector<HTMLImageElement>(".wx-shot")!.src = src[1];
      Object.assign(plate.querySelector<HTMLElement>(".compare-mark")!.style, {
        left: (x / 390) * 100 + "%",
        top: (y / 844) * 100 + "%",
        width: (width / 390) * 100 + "%",
        height: (height / 844) * 100 + "%",
      });
      root.querySelector<HTMLElement>(".compare-crops")!.innerHTML = src
        .map(
          (url, i) =>
            `<div><span>${platform[i]}</span><div style="aspect-ratio:${width}/${height}"><img alt="" src="${url}" style="width:${(390 / width) * 100}%;left:${(-x / width) * 100}%;top:${(-y / height) * 100}%"></div></div>`,
        )
        .join("");
      root.querySelector<HTMLElement>(".compare-finding")!.innerHTML =
        `<span class="sr">${current.name} · ${name}. </span><b>${revision ? t("复查结果", "Recheck") : t("发现差异", "Mismatch")}</b>${revision ? after : before}`;
    }
    root.onclick = (e) => {
      const button = (e.target as Element).closest("button");
      if (!button) return;
      const d = button.dataset;
      if (d.scene !== undefined) {
        scene = +d.scene;
        point = 0;
      }
      if (d.point !== undefined) point = +d.point;
      if (d.revision !== undefined) revision = +d.revision;
      if (d.revision === undefined) {
        const [x, , width] = scenes[scene].points[point][1];
        range.value = String(Math.round(((x + width / 2) / 390) * 100));
        move();
      }
      render(d.scene !== undefined);
    };
    render(true);
  }
  function outputDemo(body: HTMLElement, p: Tool) {
    const checks = [
      "profile",
      "preferences",
      "schedule",
      "billing",
      "calendar",
      "reminders",
      "export",
      "locale",
      "reports",
      "search",
      "reader",
    ];
    const lines = [
      "$ pnpm test",
      "RUN  tests/",
      ...checks.flatMap((spec, i) => [
        `  ${spec}.spec.ts`,
        `  ✓ ${spec} / initial state`,
        `  ✓ ${spec} / empty results`,
        `  ✓ ${spec} / input validation`,
        ...(i === 2
          ? ["  slots: 10:00–11:00, 11:00–12:00"]
          : i === 7
            ? ["  browser locale: fr-FR"]
            : []),
        ...(i === 2
          ? [
              "  FAIL schedule / adjacent slots",
              "  AssertionError: expected 201, got 409",
              "    at schedule.spec.ts:48:9",
            ]
          : i === 7
            ? [
                "  FAIL locale / fallback language",
                "  AssertionError: expected en, got zh",
                "    at locale.spec.ts:23:5",
              ]
            : []),
      ]),
      "Test files  2 failed | 9 passed",
      "Tests       2 failed | 33 passed",
    ];
    const hits = lines.flatMap((s, i) => (s.trimStart().startsWith("FAIL ") ? [i] : []));
    let raw = false,
      focus = hits[0];
    const modes = [t("关键片段", "Excerpts"), t("完整输出", "Full output")];
    body.innerHTML = `<div class="tool-log"><h3>${t("测试失败，先读哪几行？", "The tests failed. Where do you start?")}</h3>
    <p>${p.description[lang]}${t(" 点第一处失败，回到原文看看这两笔预约的时段。", " Jump to the first failure to see the two booking slots in the original log.")}</p>
    <div class="log-head"><span>${t("模拟日志", "Sample log")}</span>${controls("mode", modes, 0, t("输出范围", "Output view"))}</div>
    <div class="log-screen">
      <div class="log-title"><code>pnpm test</code><span>exit 1</span></div>
      <div class="log-lines" role="region" aria-label="${t("测试输出", "Test output")}" tabindex="0"></div>
      <div class="log-rail" aria-hidden="true">${hits.map((i: number) => `<span style="top:${(100 * i) / lines.length}%"></span>`).join("")}</div>
    </div>
    <div class="log-caption" role="status"></div>
    <div class="log-jumps">${hits.map((i: number) => `<button data-line="${i}"><span>L${i + 1}</span>${lines[i - 5].trim()}${icon("arrow")}</button>`).join("")}</div>
    <div class="log-foot"><h3>${t("保留原文，按需补读", "Keep the original within reach")}</h3><p>${t("Skill 保存完整输出，按关键词、诊断行和相邻内容取片段，无需额外调用模型。普通退出码原样保留。这里仅模拟一份测试日志，行数表示本次展示范围。", "The skill keeps the full output and selects keywords, diagnostics and nearby lines without another model call. Ordinary exit codes are preserved. Line counts describe only the visible selection in this simulated log.")}</p></div>
    ${related(p.id)}</div>`;
    const screen = body.querySelector<HTMLElement>(".log-lines")!;
    function display(jump = false) {
      const keep = new Set([
        ...hits.flatMap((i: number) => [i, i + 1, i + 2]),
        lines.length - 2,
        lines.length - 1,
      ]);
      let start = 0;
      screen.innerHTML = lines
        .map((line, i) => {
          if (!raw && !keep.has(i)) return "";
          const gap =
            i > start
              ? `<div class="log-gap">··· ${t(`省略 ${i - start} 行`, `${i - start} lines omitted`)}</div>`
              : "";
          start = i + 1;
          const marker = hits.includes(i);
          const content = `<i>${pad(i + 1)}</i><span>${clean(line.trim())}</span>`;
          return (
            gap +
            (marker && !raw
              ? `<button data-line="${i}" class="log-fail" aria-label="${t("跳到原文第", "Jump to line ")}${i + 1}${t(" 行", "")} ${clean(line)}">${content}${icon("external")}</button>`
              : `<div class="${marker ? "log-fail" : ""} ${raw && i === focus ? "log-focus" : ""}">${content}</div>`)
          );
        })
        .join("");
      body.querySelector<HTMLElement>(".log-caption")!.textContent = t(
        `显示 ${raw ? lines.length : keep.size} / ${lines.length} 行 · 保留原始行号`,
        `Showing ${raw ? lines.length : keep.size} of ${lines.length} lines · Original line numbers`,
      );
      for (const b of body.querySelectorAll<HTMLButtonElement>("[data-mode]"))
        b.setAttribute("aria-pressed", String(Boolean(Number(b.dataset.mode)) === raw));
      const mark = screen.querySelector<HTMLElement>(".log-focus");
      if (mark)
        body.querySelector<HTMLElement>(".log-caption")!.textContent += t(
          ` · 定位第 ${focus + 1} 行`,
          ` · At line ${focus + 1}`,
        );
      body.querySelector<HTMLElement>(".log-rail")!.hidden = !raw;
      screen.scrollTop = mark ? mark.offsetTop - Math.floor(screen.clientHeight * 0.36) : 0;
      if (jump) {
        screen.focus({ preventScroll: true });
        screen.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    }
    body.querySelector<HTMLElement>(".tool-log")!.onclick = (e) => {
      const button = (e.target as Element).closest("button");
      if (!button) return;
      if (button.hasAttribute("data-line")) {
        focus = Number(button.dataset.line);
        raw = true;
        display(true);
      } else {
        raw = !!Number(button.dataset.mode);
        display();
      }
    };
    return display;
  }
  switch (item.id) {
    case "migration-lab":
      migration(body, item);
      break;
    case "failure-tests":
      failures(body, item);
      break;
    case "deployment":
      return deployment(body, item);
    case "parity":
      parity(body, item);
      break;
    case "output":
      outputDemo(body, item)();
      break;
  }
  return () => body.replaceChildren();
}
