import { projects } from "../shell/directory";
import type { Locale } from "../shell/routes";
import type { Work } from "./types";
// Only resolve the selected media at build time. Originals must have standalone URLs.
import financeIcon from "../assets/finevent/icon.svg?url&no-inline";
import financeCover from "../assets/finevent/cover.webp";
import financeCoverMobile from "../assets/finevent/cover-mobile.webp";
import financeCalendar from "../assets/finevent/calendar.png";
import financeEventMobile from "../assets/finevent/event-mobile.png";
import financeNewsFeed from "../assets/finevent/news-feed.png?url&no-inline";
import financeAiAnalysis from "../assets/finevent/ai-analysis.png?url&no-inline";
import financeNewsDetail from "../assets/finevent/news-detail.png?url&no-inline";
import bubbleIcon from "../assets/bubble-star-game/icon.png?url&no-inline";
import bubbleCover from "../assets/bubble-star-game/cover.webp";
import bubbleCoverMobile from "../assets/bubble-star-game/cover-mobile.webp";
import bubbleGameplay from "../assets/bubble-star-game/gameplay.webp";
import bubbleWechatCode from "../assets/bubble-star-game/wechat-code.jpg?url&no-inline";
import bubbleTiltCombo from "../assets/bubble-star-game/tilt-combo.mp4?url&no-inline";
import cookingIcon from "../assets/smart-cooking/icon.png?url&no-inline";
import cookingCover from "../assets/smart-cooking/cover.webp";
import cookingCoverMobile from "../assets/smart-cooking/cover-mobile.webp";
import cookingSchedule from "../assets/smart-cooking/schedule.png";
import cookingScheduleMobile from "../assets/smart-cooking/schedule-mobile.png";
import cookingMenuMobile from "../assets/smart-cooking/menu-mobile.png?url&no-inline";
import cookingRecipes from "../assets/smart-cooking/recipes.png?url&no-inline";
import cookingStepsMobile from "../assets/smart-cooking/steps-mobile.png?url&no-inline";
import minesIcon from "../assets/mine-sweeper/icon.png?url&no-inline";
import minesCover from "../assets/mine-sweeper/cover.webp";
import minesCoverMobile from "../assets/mine-sweeper/cover-mobile.webp";
import minesNormal from "../assets/mine-sweeper/normal.png";
import minesFlagMobile from "../assets/mine-sweeper/flag-mobile.png";
import minesDifficultyMobile from "../assets/mine-sweeper/difficulty-mobile.png?url&no-inline";
import minesCustomBoard from "../assets/mine-sweeper/custom-board.png?url&no-inline";
import minesWinMobile from "../assets/mine-sweeper/win-mobile.png?url&no-inline";
import minesResultPoster from "../assets/mine-sweeper/result-poster.png?url&no-inline";
import stockPortfolioMark from "../assets/anastock/portfolio-mark.svg?url&no-inline";
import stockCustomDemo from "../assets/anastock/custom-demo.png";
import stockLiveDemo from "../assets/anastock/live-demo.png";
import stockDataFlow from "../assets/anastock/data-flow.svg?url&no-inline";
import stockScreenDemo from "../assets/anastock/screen-demo.png?url&no-inline";
import stockBacktestFlow from "../assets/anastock/backtest-flow.svg?url&no-inline";
import historyIcon from "../assets/chairman-mao-chatbot/icon.svg?url&no-inline";
import historyCover from "../assets/chairman-mao-chatbot/cover.webp";
import historyCoverMobile from "../assets/chairman-mao-chatbot/cover-mobile.webp";
import historyCitation from "../assets/chairman-mao-chatbot/citation.png?url&no-inline";
import historySourceComparison from "../assets/chairman-mao-chatbot/source-comparison.png?url&no-inline";
import historyFollowUp from "../assets/chairman-mao-chatbot/follow-up.png?url&no-inline";
import historyEvidenceGapMobile from "../assets/chairman-mao-chatbot/evidence-gap-mobile.png?url&no-inline";
// Astro supplies metadata in the static build. Vite supplies a URL in component tests.
function source(image: string | { src: string }) {
  return typeof image === "string" ? image : image.src;
}
export const heroScreens = [
  financeCalendar,
  financeEventMobile,
  cookingSchedule,
  cookingScheduleMobile,
  minesNormal,
  minesFlagMobile,
];
export const coverImages = [
  financeCover,
  financeCoverMobile,
  bubbleCover,
  bubbleCoverMobile,
  bubbleGameplay,
  cookingCover,
  cookingCoverMobile,
  minesCover,
  minesCoverMobile,
  stockCustomDemo,
  stockLiveDemo,
  historyCover,
  historyCoverMobile,
];
type Presentation = Pick<
  Work,
  | "icon"
  | "kind"
  | "tint"
  | "action"
  | "preview"
  | "cover"
  | "feature"
  | "slides"
  | "wechat"
  | "credit"
>;
export function catalog(lang: Locale): Work[] {
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const media: Record<string, Presentation> = {
    finevent: {
      icon: financeIcon,
      kind: "tools",
      tint: "#e2edff",
      action: t("功能演示", "Feature demo"),
      preview: [0, 1, 2],
      cover: { wide: source(financeCover), narrow: source(financeCoverMobile) },
      feature: {
        wide: source(financeCalendar),
        narrow: source(financeEventMobile),
        copy: t(
          "读到财经报道，顺手把重要日期记进日历。等到事件临近，再沿着提醒回到那篇报道。",
          "Save a date from a financial story and follow the reminder back to the original report.",
        ),
        caption: t("财经日历", "Finance calendar"),
      },
      slides: [
        {
          src: financeNewsFeed,
          title: t("定向采集，自动分类", "Collect and classify reports"),
          copy: t(
            "从多个来源采集财经报道，自动标注类别和行业。可以按来源和主题筛选。演示中的报道与事件均为虚构示例。",
            "Gather coverage from multiple sources and automatically tag topics and industries. The stories and events in this demo are fictional.",
          ),
        },
        {
          src: source(financeCalendar),
          title: t("采集事件，排进月历", "Schedule events by date"),
          copy: t(
            "按日期汇总发布会、行业活动等财经事件，在月历里按类型筛选，提前了解本月安排。",
            "Collected announcements and industry events appear on a monthly calendar. Filter by category to see what’s coming up.",
          ),
        },
        {
          src: financeAiAnalysis,
          title: t("AI 解读，回看依据", "AI insights with references"),
          copy: t(
            "这段 AI 解读是预设样例。沿着引用回到报道，就能核对发布会的时间。",
            "This demo uses a preset AI response. Follow the citation to check the briefing time against the report.",
          ),
        },
        {
          src: financeNewsDetail,
          title: t("从报道发现关联事件", "Follow a related event"),
          copy: t(
            "冬季消费报告即将发布。报道下方的关联事件列出了发布会的日期和时间。",
            "A winter spending report is about to be released. The linked event below the story shows when the briefing takes place.",
          ),
        },
        {
          src: source(financeCalendar),
          title: t("在月历中定位发布会", "Find the briefing on the calendar"),
          copy: t(
            "选中 12 月 9 日，在日程里找到同一场发布会，打开事件详情。",
            "Select December 9 to find the same briefing in the day’s events and open its details.",
          ),
        },
        {
          src: source(financeEventMobile),
          title: t("设置提醒，保留报道线索", "Set a reminder on your phone"),
          copy: t(
            "在手机上设置会前提醒。之后打开这条事件，还可以回到最初的报道。",
            "Choose when to be reminded and return to the original coverage from the event.",
          ),
        },
      ],
    },
    "bubble-star-game": {
      icon: bubbleIcon,
      kind: "games",
      tint: "#ecebff",
      action: t("马上开玩", "Play now"),
      preview: [0],
      cover: { wide: source(bubbleCover), narrow: source(bubbleCoverMobile) },
      feature: {
        wide: source(bubbleCover),
        narrow: source(bubbleGameplay),
        copy: t(
          "倾斜手机改变气泡的落点，用磁铁拉近同类气泡，接出一串连击。",
          "Tilt your phone to guide the bubbles and use a magnet to start a chain reaction.",
        ),
        caption: "",
      },
      wechat: bubbleWechatCode,
      slides: [
        {
          src: bubbleTiltCombo,
          title: t("倾斜手机，让气泡滚起来", "Tilt your phone to roll the bubbles"),
          copy: t(
            "先看气泡随重力左右滚动，再慢放一组连续的合成、消除和再合成。最后用磁铁把相隔的两颗气泡拉到一起。演示使用模拟触控和重力输入。",
            "Watch bubbles roll with gravity, then see a merge, a clear and another merge in slow motion. A magnet brings two distant bubbles together. The demo uses simulated touch and tilt inputs.",
          ),
        },
      ],
    },
    "smart-cooking": {
      icon: cookingIcon,
      credit: { href: `/${lang}/credits/#lucide`, label: t("图标许可", "Icon licenses") },
      kind: "tools",
      tint: "#fff1cf",
      action: t("查看排程", "See schedule"),
      preview: [1, 2, 3],
      cover: { wide: source(cookingCover), narrow: source(cookingCoverMobile) },
      feature: {
        wide: source(cookingSchedule),
        narrow: source(cookingScheduleMobile),
        copy: t(
          "告诉 AI 今天想吃什么。AI 准备菜谱，排程算法安排备料和下锅的先后顺序。",
          "Tell AI what’s for dinner. It prepares the recipes, and a scheduling algorithm puts prep and cooking in order.",
        ),
        caption: t("烹饪排程", "Meal planner"),
      },
      slides: [
        {
          src: cookingMenuMobile,
          title: t("今天想吃什么？", "Choose your menu"),
          copy: t(
            "输入菜名，点「生成菜谱」就能请 AI 准备做法。这次演示选了三道菜，用预设菜谱展示后续步骤。",
            "Enter a menu and ask AI to prepare recipes. This walkthrough uses preset recipes for the three dishes shown.",
          ),
        },
        {
          src: cookingRecipes,
          title: t("核对菜谱与用量", "Check recipes and quantities"),
          copy: t(
            "演示用的是三份预设菜谱。核对食材用量、厨具和步骤后，再交给排程算法。",
            "This demo uses three preset recipes. Check ingredients, quantities, cookware and steps before scheduling.",
          ),
        },
        {
          src: source(cookingSchedule),
          title: t("把几道菜排在同一条时间线上", "Three dishes, one timeline"),
          copy: t(
            "这三道菜，算法排出了 42 分钟的时间表。趁番茄土豆汤小火炖煮的 22 分钟，切香菇、煸鸡块。",
            "The scheduler fits this menu into 42 minutes. While the soup simmers for 22 minutes, slice the mushrooms and brown the chicken.",
          ),
        },
        {
          src: source(cookingScheduleMobile),
          title: t("下厨时跟着时间走", "Keep time in the kitchen"),
          copy: t(
            "下厨时打开手机，随时查看每道菜的工序安排。",
            "Check the timing of each step on your phone as you cook.",
          ),
        },
        {
          src: cookingStepsMobile,
          title: t("专心看眼前这一步", "One step at a time"),
          copy: t(
            "在手机上展开具体步骤，做完再继续。",
            "Open the current step on your phone and continue when it is done.",
          ),
        },
      ],
    },
    "mine-sweeper": {
      icon: minesIcon,
      kind: "games",
      tint: "#e1efff",
      action: t("查看介绍", "Overview"),
      preview: [1, 0, 3],
      cover: { wide: source(minesCover), narrow: source(minesCoverMobile) },
      feature: {
        wide: source(minesNormal),
        narrow: source(minesFlagMobile),
        copy: t(
          "手机和电脑上都能玩，没有广告打断。自定义棋盘，通关后还能分享战绩海报。",
          "Play ad-free on mobile or desktop, build a custom board and share your result.",
        ),
        caption: "",
      },
      slides: [
        {
          src: minesDifficultyMobile,
          title: t("无广告，手机也能随手开一局", "Ad-free, mobile-friendly"),
          copy: t(
            "选好难度就能开始，竖屏也能轻松操作。像素雪山背景和地雷插画由 OpenAI ImageGen 为这款游戏生成。",
            "Pick a difficulty and play in portrait mode. The pixel mountain backdrop and mine illustration were generated for this game with OpenAI ImageGen.",
          ),
        },
        {
          src: minesCustomBoard,
          title: t("自定义棋盘", "Build a custom board"),
          copy: t(
            "自由设置行列数和雷数，按屏幕大小和挑战难度定制布局。",
            "Adjust rows, columns and mine count to suit your screen and preferred challenge.",
          ),
        },
        {
          src: minesWinMobile,
          title: t("离线也能玩到通关", "Play offline"),
          copy: t(
            "首次加载并完成资源缓存后，即使断网也能重新打开游戏，继续挑战。",
            "Once the game has fully cached its resources, you can reopen it without an internet connection.",
          ),
        },
        {
          src: minesResultPoster,
          title: t("把战绩做成海报", "Share a result"),
          copy: t(
            "通关后保存带有难度和用时的战绩海报，邀请朋友挑战。图中为演示成绩。",
            "Save a poster with your time and difficulty to challenge a friend. The score shown is a demo.",
          ),
        },
      ],
    },
    anastock: {
      icon: stockPortfolioMark,
      kind: "tools",
      tint: "#d9f2eb",
      action: t("查看流程", "View workflow"),
      preview: [1, 3, 4],
      cover: { dashboard: source(stockCustomDemo), tracking: source(stockLiveDemo) },
      slides: [
        {
          src: stockDataFlow,
          title: t("数据整合 · 把不同来源对齐", "Data integration · Align multiple sources"),
          copy: t(
            "将个股行情、ETF 数据和除权除息记录按证券和交易日关联，供策略与看板共用。图为流程示意，后续界面均使用模拟数据。",
            "Link quotes, ETF data and corporate actions by security and trading day. This is a workflow diagram. All interface screenshots use simulated data.",
          ),
        },
        {
          src: stockScreenDemo,
          title: t("策略选股 · 看懂入选理由", "Stock screening · Why did it qualify?"),
          copy: t(
            "选定交易日和策略，逐项核对候选股票的评分，以及促成入选的趋势、量能等信号。",
            "Choose a date and strategy to inspect each candidate’s score and the signals that explain it, including trend and volume.",
          ),
        },
        {
          src: stockBacktestFlow,
          title: t("回测 · 沿历史路径验证规则", "Backtesting · Replay the rules"),
          copy: t(
            "同一段历史既能模拟组合持仓，也能按规则逐笔复盘入场、持有和退出。图中展示回测引擎的两条执行路径。",
            "The engine can simulate portfolio holdings or replay entries, holding periods and exits for each signal. The diagram shows both paths.",
          ),
        },
        {
          src: source(stockCustomDemo),
          title: t("定制看板 · 对照份额与净值", "Custom dashboard · Shares and NAV"),
          copy: t(
            "一只 ETF 的规模变化来自份额还是净值？将两条曲线按日期对齐，切换时间区间，分别查看它们的变化。",
            "Did an ETF’s size change because of its share count or net asset value? Compare the two series on the same dates and adjust the time window.",
          ),
        },
        {
          src: source(stockLiveDemo),
          title: t("实盘追踪 · 从策略回到持仓", "Live tracking · From strategy to position"),
          copy: t(
            "按策略核对资金配置，查看每笔持仓的成本、市值和盈亏。策略名和证券均为虚构，持仓与金额为模拟数据。",
            "Check each strategy’s allocation, then compare cost, market value and profit or loss by position. Strategy names and securities are fictional. Holdings and balances are simulated.",
          ),
        },
      ],
    },
    "chairman-mao-chatbot": {
      icon: historyIcon,
      credit: {
        href: `/${lang}/credits/#history`,
        label: t("查阅史料来源", "View historical sources"),
      },
      kind: "tools",
      tint: "#ffebe4",
      action: t("查看对话", "View dialogue"),
      preview: [0, 1, 2],
      cover: { wide: source(historyCover), narrow: source(historyCoverMobile) },
      slides: [
        {
          src: historyCitation,
          title: t("这条回答的依据在哪里？", "What supports this answer?"),
          copy: t(
            "这段归档问答引用了陈安吉的版本研究。图中的行号指向资料整理稿，可循出处查阅研究文章。",
            "This archived exchange draws on Chen Anji’s research. Line numbers refer to the project’s notes. The source list links to the study.",
          ),
        },
        {
          src: historySourceComparison,
          title: t("把来源放在一起对照", "Compare sources"),
          copy: t(
            "文化书社的报告记作 8 月 1 日。按《大公报》的刊期推算，报道中的“昨日”是 8 月 2 日。相差一天，能断定开过两次会吗？",
            "The bookshop report gives August 1. In the newspaper, “yesterday” implies August 2. Is that enough to conclude there were two meetings?",
          ),
        },
        {
          src: historyFollowUp,
          title: t("沿着引用继续追问", "Ask a follow-up"),
          copy: t(
            "传记曾引录《沁园春·长沙》，后来《诗刊》又刊登了这首词。两份材料分别能证明什么？",
            "A biography quoted the poem “Changsha” before it appeared in Poetry Magazine. What can each source establish?",
          ),
        },
        {
          src: historyEvidenceGapMobile,
          title: t("材料不够时，答案停在哪里？", "When sources fall short"),
          copy: t(
            "现有来源无法支持结论时，回答会指出缺少哪些证据。",
            "The response identifies gaps when the evidence cannot support a conclusion.",
          ),
        },
      ],
    },
  };
  return projects.map(({ id, name, description, ...links }) => {
    const presentation = media[id];
    if (!presentation) throw new Error("缺少作品演示 " + id);
    return { id, name: name[lang], description: description[lang], ...links, ...presentation };
  });
}
