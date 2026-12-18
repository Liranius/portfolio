import toolDirectory from "./tools.json";
type Pair = { zh: string; en: string };
type Entry = { id: string; name: Pair; description: Pair };
export type Project = Entry & { github?: string; play?: string; article?: string };
const title = (zh: string, en: string = zh) => ({ zh, en });

// 栏目和搜索使用同一份公开摘要。专属图文和演示随各页迁移。
export const projects: Project[] = [
  {
    id: "finevent",
    name: title("财事", "FinEvent"),
    description: title(
      "全网定向采集财经报道和事件，发现关联、获取解读、设置提醒",
      "Collect financial news and events from across the web, connect related stories, get AI insights and set reminders.",
    ),
    github: "https://github.com/Liranius/finevent",
    article: "verify-checks",
  },
  {
    id: "bubble-star-game",
    name: title("气泡星星", "Bubble Star"),
    description: title(
      "气泡合成消除，利用磁铁道具和重力感应冲击更高分数吧！",
      "Merge and clear bubbles. Use magnets and tilt controls to beat your high score!",
    ),
    github: "https://github.com/Liranius/bubble-star-game",
    play: "https://www.liranius.com/bubble-star-game/",
  },
  {
    id: "smart-cooking",
    name: title("Smart Cooking"),
    description: title(
      "你决定今天做什么，AI 帮你准备菜谱，算法帮你安排下厨顺序",
      "You choose the dishes. AI writes the recipes, and a scheduling algorithm puts the steps in order.",
    ),
    github: "https://github.com/Liranius/smart-cooking",
  },
  {
    id: "mine-sweeper",
    name: title("扫雷", "Minesweeper"),
    description: title(
      "完美解决官版扫雷有广告、不支持移动端的痛点",
      "An ad-free take on classic Minesweeper, made for mobile and desktop.",
    ),
    github: "https://github.com/Liranius/mine-sweeper",
    play: "https://www.liranius.com/minesweeper/",
  },
  {
    id: "anastock",
    name: title("AnaStock"),
    description: title(
      "整合多源数据，按策略选股、回测，再用定制看板追踪实盘。",
      "Unify data, screen stocks, backtest strategies and track live positions with custom dashboards.",
    ),
  },
  {
    id: "chairman-mao-chatbot",
    name: title("与历史对话", "History in Dialogue"),
    description: title(
      "带着问题读史料，顺着回答核对出处，也看哪些问题还缺证据。",
      "Explore historical sources, check citations and see where the evidence ends.",
    ),
  },
];

export const tools: Entry[] = toolDirectory;
