import { z } from "zod";
import { taskPlanSchema } from "../boss/task-schema.js";
import type { RoleId } from "../config.js";

/** 一条可并行执行的工作流 */
export interface MultitaskStream {
  id: string;
  title: string;
  role: RoleId;
  prompt: string;
  dependsOn: string[];
}

export interface MultitaskPlan {
  goal: string;
  strategy: string;
  streams: MultitaskStream[];
}

const JSON_BLOCK_RE = /```(?:json)?\s*([\s\S]*?)```/;
export const COORDINATOR_PANEL_ID = "multitask-coordinator";
const streamSchema = taskPlanSchema.shape.tasks.element.omit({ dependsOn: true }).extend({
  id: z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
  title: z.string().trim().min(1).nullish(),
});
const planSchema = z.object({
  streams: z.array(streamSchema).min(1),
  goal: z.string().nullish(),
  strategy: z.string().nullish(),
});

export function parseMultitaskPlan(text: string): MultitaskPlan | null {
  const match = text.match(JSON_BLOCK_RE);
  const jsonStr = match?.[1]?.trim() ?? text.trim();

  try {
    const { streams, goal, strategy } = planSchema.parse(JSON.parse(jsonStr));
    const ids = new Set(streams.map((stream) => stream.id));
    if (ids.size !== streams.length || ids.has(COORDINATOR_PANEL_ID)) return null;
    return {
      goal: goal ?? "",
      strategy: strategy ?? "并行执行",
      streams: streams.map((stream) => ({
        ...stream, title: stream.title ?? stream.id, dependsOn: [],
      })),
    };
  } catch {
    return null;
  }
}

/** 根据 goal 生成默认并行计划（dry-run / 解析失败时使用） */
export function buildDefaultMultitaskPlan(
  goal: string,
  maxStreams = 4,
): MultitaskPlan {
  const isProjectAnalysis =
    /分析|读取|深度|扫描|explore|analyze/i.test(goal) &&
    /项目|代码库|目录|repo|project|板块|模块/i.test(goal);

  if (isProjectAnalysis) {
    const streams: MultitaskStream[] = [
      {
        id: "stream-structure",
        title: "架构与目录",
        role: "architect",
        prompt: `总目标：${goal}\n\n请独立深度读取项目，分析：目录结构、技术栈、模块划分、数据流。输出 markdown 报告。不要等其他 stream。`,
        dependsOn: [],
      },
      {
        id: "stream-backend",
        title: "后端/API",
        role: "developer",
        prompt: `总目标：${goal}\n\n请独立分析 backend、API、服务层、数据库相关代码。只读分析，输出发现与建议。`,
        dependsOn: [],
      },
      {
        id: "stream-frontend",
        title: "前端/UI",
        role: "ui-designer",
        prompt: `总目标：${goal}\n\n请独立分析前端页面、组件、样式与交互。若无前端则说明。`,
        dependsOn: [],
      },
      {
        id: "stream-tests",
        title: "测试覆盖",
        role: "qa",
        prompt: `总目标：${goal}\n\n请独立分析测试目录、覆盖率缺口、关键路径是否被测试。`,
        dependsOn: [],
      },
      {
        id: "stream-review",
        title: "安全审查",
        role: "reviewer",
        prompt: `总目标：${goal}\n\n请独立扫描安全、依赖、代码 smell，输出审查报告。`,
        dependsOn: [],
      },
    ];
    return {
      goal,
      strategy: "项目多路并行分析（架构/后端/前端/测试/审查）",
      streams: streams.slice(0, maxStreams),
    };
  }

  const needsUi = /页面|UI|前端|组件|界面|登录|dashboard/i.test(goal);
  const needsCode = /实现|开发|代码|功能|接口|API|refactor|重构/i.test(goal);
  const needsReview = /审查|安全|review|audit/i.test(goal);

  const streams: MultitaskStream[] = [
    {
      id: "stream-architect",
      title: "架构分析",
      role: "architect",
      prompt: `总目标：${goal}\n\n请独立分析需求，输出技术方案和模块划分（不需要等其他 stream）。`,
      dependsOn: [],
    },
  ];

  if (needsUi) {
    streams.push({
      id: "stream-ui",
      title: "UI 规范",
      role: "ui-designer",
      prompt: `总目标：${goal}\n\n请独立输出 UI 组件规范和视觉规范（不需要等其他 stream）。`,
      dependsOn: [],
    });
  }

  if (needsCode || streams.length < maxStreams) {
    streams.push({
      id: "stream-dev",
      title: "代码实现",
      role: "developer",
      prompt: `总目标：${goal}\n\n请独立探索代码库并实现/修改相关功能。明确你负责的文件范围，避免与其他 stream 冲突。`,
      dependsOn: [],
    });
  }

  streams.push({
    id: "stream-qa",
    title: "测试覆盖",
    role: "qa",
    prompt: `总目标：${goal}\n\n请独立分析现有测试并补充测试用例（只写测试，不改业务代码）。`,
    dependsOn: [],
  });

  if (needsReview) {
    streams.push({
      id: "stream-review",
      title: "安全审查",
      role: "reviewer",
      prompt: `总目标：${goal}\n\n请独立扫描代码库，输出安全和质量审查报告。`,
      dependsOn: [],
    });
  }

  return {
    goal,
    strategy: `默认 ${Math.min(streams.length, maxStreams)} 路并行`,
    streams: streams.slice(0, maxStreams),
  };
}

export interface StreamResult {
  streamId: string;
  title: string;
  role: RoleId;
  status: "finished" | "error";
  output: string;
}
