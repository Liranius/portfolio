import type { Locale } from "../shell/routes";

export function profile(lang: Locale) {
  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const story = [
    {
      id: "start",
      title: t("从游戏开始", "It started with a game"),
      text: [
        t(
          "最早让我对计算机产生兴趣的是 DOS 时代家父编写的赛车小游戏。",
          "The first thing that got me interested in computers was a little racing game my dad wrote for DOS.",
        ),
        t(
          "不过，我的第一份工作与软件开发相去甚远。在另一个工程领域从设计做到管理后，我决定把编程这项业余爱好变成自己的职业。",
          "My first job was a long way from software. I went from design to management in another branch of engineering before deciding to turn my programming hobby into a career.",
        ),
        t(
          "那时正赶上 Web 开发向 SPA 过渡。自学资料丰富，技术体系也在快速变化，许多经验丰富的开发者和我一样，正在学习新的东西。对于一个转行的人来说，这是个难得的机会。",
          "The web was moving toward single-page applications. There was plenty of material for a self-taught developer, and even experienced engineers were learning the ropes. It was a rare opening for someone switching careers.",
        ),
        t("我立刻就喜欢上了前端。", "I fell for frontend development right away."),
        t(
          "改几行代码，刷新页面，就能看到自己的想法变成现实。这种即时的正反馈很迷人。",
          "Change a few lines, refresh the page, and there’s your idea on the screen. I loved that instant feedback.",
        ),
        t(
          "还有一种更令人满足的正反馈。屏幕另一端的人，因为我写的代码，真的少了一件麻烦事。",
          "Even better was finding out that someone on the other side of the screen had one less thing to worry about thanks to something I’d written.",
        ),
      ],
    },
    {
      id: "code",
      title: t("写了 10 年代码之后", "After 10 years of writing code"),
      text: [
        t(
          "工作时，大家来找我帮忙，通常意味着两件事。",
          "At work, colleagues tend to come to me for two things.",
        ),
        t(
          "要么遇到了颇为棘手的 bug，要么需要帮忙拿个主意。",
          "They’ve hit a particularly stubborn bug, or they want a hand making a decision.",
        ),
        t(
          "我很享受抽丝剥茧地定位问题，也喜欢在一堆相互制约的条件中寻找合适的技术方案。",
          "I enjoy following clues back to the cause of a bug. I also like finding a design that works under competing constraints.",
        ),
        t(
          "后来，随着负责的事情越来越多，我开始把更多精力放在问题发生之前。",
          "As my responsibilities grew, I started spending more time looking for problems before they happened.",
        ),
        t(
          "哪些设计会在未来成为负担？哪些错误可以通过工程手段提前发现？哪些经验值得沉淀下来，让团队做下一个需求时少走一些弯路？",
          "Which design choices will cost us later? What mistakes could our tools catch earlier? What should we carry forward to make the next feature easier for the team?",
        ),
        t(
          "这个网站里的许多工程实践，都来自这些问题。",
          "Many of the engineering pieces here grew out of those questions.",
        ),
      ],
    },
    {
      id: "team",
      title: t("带团队也是一项系统工程", "A team is a system, too"),
      text: [
        t(
          "我习惯用工程思维理解团队管理。",
          "I tend to think about leading a team in engineering terms.",
        ),
        t(
          "如果把组织架构看作一棵树，每个团队负责人都是其中一个父节点。向上提供能力、封装细节，为决策提供依据。向下分解目标、调度资源，成为成员遇到困难时最先能够求助的人。",
          "In an org chart, every team lead is a parent node. Looking up the tree, I make the team’s expertise available, handle the details, and give others what they need to make decisions. Looking down, I break goals into tasks, coordinate resources, and try to be the first person my teammates can turn to for help.",
        ),
        t("我喜欢给团队成员留出探索的空间。", "I like giving people room to experiment."),
        t(
          "时间允许的时候，两个有分歧的技术方案，不妨各写一个 Demo，让结果说话。时间紧迫的时候，我来做决定，也由我承担相应的风险。",
          "When we disagree on two approaches and have time, we can prototype both and let the results settle it. When time is tight, I make the call and take responsibility for the risk.",
        ),
        t(
          "至于写代码，我一直都是团队里的开发者之一。",
          "And when it comes to writing code, I’ve always been one of the developers on the team.",
        ),
      ],
    },
    {
      id: "ai",
      title: t("又一次站在技术变革的路口", "Another turning point"),
      text: [
        t(
          "10 年前，一次技术变革给了我进入这个行业的机会。",
          "10 years ago, a shift in technology gave me a way into this field.",
        ),
        t(
          "今天，另一场变革正在改变我熟悉的几乎所有开发方式。",
          "Today, another one is changing almost everything about how I build software.",
        ),
        t(
          "随着 AI 承担越来越多的设计和编码工作，我开始重新审视过去积累的工程经验。",
          "As AI takes on more design and coding, I’ve been taking a fresh look at what I’ve learned as an engineer.",
        ),
        t(
          "哪些判断仍然需要人来做？哪些经验可以转化为 AI 能够执行的工程规范？当代码的生产成本越来越低，我们又该如何保证软件质量？",
          "Which decisions still need human judgment? What experience can we turn into rules an AI can follow? How do we maintain quality as the cost of producing code falls?",
        ),
        t("还有一个至今困扰着我的问题。", "One question in particular stays with me."),
        t(
          "我们这一代开发者通过亲手编写、调试和维护大量代码，逐渐培养出了常说的「码感」。当这些工作越来越多地交给 AI，下一代开发者又该如何获得这种能力？",
          "My generation developed a feel for code by writing, debugging, and maintaining a lot of it ourselves. As AI takes on more of that work, how will the next generation develop the same instinct?",
        ),
        t("我还在寻找答案。", "I’m still looking for an answer."),
        t(
          "这也是我整理这个网站的原因之一。给自己的职业生涯做一次阶段性的总结，也让接下来的路走得更稳、更远。",
          "That’s part of why I put this site together. It’s a chance to take stock of my career so far and find my footing for what comes next.",
        ),
      ],
    },
    {
      id: "life",
      title: t("工作之外", "After hours"),
      text: [
        t("我依然是个游戏爱好者。", "I still love games."),
        t(
          "可以花上整晚经营一座城市、发展一个文明，也可以为了喜欢的角色和故事，在另一个世界旅行几十个小时。",
          "I’ll happily spend an evening running a city or building a civilization, or dozens of hours in another world for the characters and stories I love.",
        ),
        t(
          "我喜欢做饭，喜欢骑行，也喜欢徒手健身。",
          "I also enjoy cooking, cycling, and bodyweight training.",
        ),
        t(
          "我的一些兴趣爱好还有一个共同的副作用。",
          "A few of my hobbies share a curious side effect.",
        ),
        t(
          "玩着玩着，就又多了一个 Git 仓库。",
          "I start tinkering, and somehow I have another Git repository.",
        ),
      ],
    },
  ] as const;

  const orders = {
    name: t("513 条测试为何漏掉了 40 美元？", "513 tests passed. Why was the bill $40 too high?"),
    desc: t(
      "一次故障注入实验，追查自动化验收漏掉的业务规则。",
      "I injected a billing error to find out which business rule our automated checks missed.",
    ),
    tag: t("质量工程", "Quality engineering"),
    sections: [
      [
        t("一个能正常打开的错误页面", "A working page with the wrong answer"),
        t(
          "在订单实验中，我把一笔 40 美元的归档订单故意映射成待支付。应付总额从 100 美元变成了 140 美元。原有的 513 条单元测试和首页冒烟测试全部通过。",
          "I deliberately mapped a $40 archived order to pending. The payable amount rose from $100 to $140. The existing 513 unit tests and home page smoke check all passed.",
        ),
      ],
      [
        t("把“正常”换成一个可以核对的数字", "Give the test an exact number"),
        t(
          "固定三条记录，一笔待支付、一笔归档、一笔取消。用明确的期望值检查总额。再打开浏览器核对用户看到的数字。两处都能复现错误，说明新的检查确实能识别这次回归。",
          "I fixed the fixture at three orders, one pending, one archived and one cancelled. I asserted the expected total directly, then checked the amount displayed in the browser. Both tests reproduced the failure.",
        ),
      ],
      [
        t("修复之后保留什么", "What stays after the fix"),
        t(
          "修正状态映射后，514 条单测和 3 个浏览器场景全部通过。最值得留下的是那条明确的规则：归档订单不计入应付总额。以后即使界面重做，仍然能按它验收。",
          "After correcting the status mapping, 514 unit tests and three browser scenarios passed. The useful result was a durable rule. Archived orders must never affect the payable total, even if the UI is rebuilt.",
        ),
      ],
    ],
  };

  return { story, orders };
}
