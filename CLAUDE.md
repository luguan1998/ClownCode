# ClownCode 项目宪章与开发指南

本文件是这个仓库的最高开发纲领。内网的vllm+openai开源模型是唯一使用场景。其他场景优先级都要靠后。

## 项目定位

ClownCode（包名 `@gitlawb/openclaude`，二进制 `openclaude`）是内网专用的终端编码代理 CLI，fork 自 Claude Code（经 OpenClaude 中转）。它只做一件事：**把一个完整的 agentic 编码工作流（对话、工具、子代理、MCP、斜杠命令、文件编辑、记忆）跑在运维指定的内网 LLM 网关上，除此之外不出一根线到公网。**

技术形态：TypeScript + React/Ink，Bun 打包为单文件 `dist/cli.mjs`，运行于 node ≥ 20。

## 演进基调（三条，按优先级排序）

1. **提升性能的简化是最高准则。** 比如最新的claude code已经流式工具调用了就要跟上。
2. **渐进清除 Claude Code 遗留。门控条件太复杂，我只认shim路径第三方模型是主要场景** 按下方路线图分批删除，每批删除后必须验证核心功能零回归（见「功能保护清单」）。不做一次性大爆炸重构。
3. **单一端点、配置即真相。** 一切连接信息来自 settings.json 的 env 段，无登录、无厂商向导、无内置默认端点。未配置 base URL 时启动即报错退出，绝不回退到任何公网地址。


## 架构速览

```
bin/openclaude → src/entrypoints/cli.tsx → src/main.tsx (commander) → src/setup.ts → src/replLauncher.tsx → src/screens/REPL.tsx
```

**Provider 层（改端点/传输只动这几个文件）**

| 文件 | 职责 |
| --- | --- |
| `src/services/api/providerConfig.ts` | 端点/凭据/模型唯一解析处；`MISSING_BASE_URL_MESSAGE`；`model?reasoning=high` 语法；本地端点识别与重试 |
| `src/services/api/openaiShim.ts` | OpenAI 兼容 shim 本体：伪装 Anthropic SDK client，翻译 chat_completions / responses，流式转回 Anthropic SSE |
| `src/services/api/codexShim.ts` + `toolArgumentNormalization.ts` 等 | responses 格式转换、弱模型工具参数修正、`<think>` 剥离 |
| `src/services/api/client.ts` | 工厂；shim 默认，`CLAUDE_CODE_USE_OPENAI=0` 走原生 Anthropic SDK（静态凭据） |
| `src/utils/providerValidation.ts` | 启动硬校验：无 baseUrl → 报错退出（非 TTY/print 模式 exit 1） |
| `src/services/api/agentRouting.ts` | `agentModels`/`agentRouting` 设置 → 子代理按端点路由（schema 在 `src/utils/settings/types.ts`） |
| `src/services/api/claude.ts` | Anthropic 侧请求引擎（queryModel、缓存断点、usage、fallback、withRetry） |

**会话与注册点**

- 查询循环：`src/query.ts` 的 `query()`（模型 → tool_use → 执行 → tool_result 循环、auto-compact、stop hooks）；SDK/gRPC 侧封装在 `src/QueryEngine.ts`。
- 加/删工具：`src/tools/<Name>Tool/` 实现 `src/Tool.ts` 接口 → 注册进 `src/tools.ts:getAllBaseTools()`。
- 加/删斜杠命令：`src/commands/<name>/` 导出 Command → `src/commands.ts` 的 `COMMANDS()` 列表。
- 子代理：`src/tools/AgentTool/runAgent.ts`（含 agent 路由）；内置定义在 `AgentTool/built-in/`。
- MCP：`src/services/mcp/`（config 三级 scope：项目 `.mcp.json` / 项目 `.claude/settings.local.json` / 用户 settings）。
- gRPC 服务：`src/grpc/server.ts` + `src/proto/`（`bun run dev:grpc`，默认 localhost:50051）。
- 系统提示词：`src/constants/prompts.ts`（`--dump-system-prompt` 可调试）；输出风格 `src/constants/outputStyles.ts`。

**构建与防遥测机制（本项目的特色，勿破坏）**

- `scripts/build.ts`：Bun.build 单文件产物；先把 `feature('FLAG')` 替换为布尔字面量再构建（flag 表在脚本头部，动 flag 前先跑 `feature-flags-source-guard` 测试）；`MACRO.*` define 注入；`bun-bundle-shim` 为缺失模块注入 throw-stub。
- `scripts/no-telemetry-plugin.ts`：构建期把 analytics/growthbook/datadog/autoUpdater 等替换为 no-op；growthbook 桩改为读本地 `~/.claude/feature-flags.json`（运行时特性开关机制）。
- `scripts/verify-no-phone-home.ts`：对 `dist/cli.mjs` 做禁串扫描（`bun run verify:privacy`）。


## 常用命令

```bash
bun run build              # 构建 dist/cli.mjs
bun run dev                # build + 运行
bun run smoke              # build + --version 冒烟
bun run typecheck          # tsc --noEmit（源码用 src/* 路径别名）
bun test                   # 全量单测；聚焦：bun test path/to/file.test.ts
bun run test:provider      # provider 层聚焦测试
bun run verify:privacy     # 产物禁串扫描（零外发门禁）
bun run build:verified     # build + verify:privacy
bun run hardening:check    # smoke + doctor:runtime
bun run hardening:strict   # typecheck + hardening:check
bun run doctor:runtime     # 运行环境体检
bun run dev:grpc           # gRPC 服务模式（配合 dev:grpc:cli 测试客户端）
```

提交前最低标准：`bun run typecheck && bun run hardening:check`；触碰网络/构建/隐私面：加 `bun run build:verified`。

## 配置速查

`~/.openclaude/settings.json`（存在 `~/.claude` 时向后兼容，`CLAUDE_CONFIG_DIR` 可覆盖）：

```json
{
  "env": {
    "ANTHROPIC_BASE_URL": "http://gateway.internal/v1",
    "ANTHROPIC_AUTH_TOKEN": "your-token",
    "ANTHROPIC_MODEL": "internal-model"
  }
}
```

凭据解析序 `ANTHROPIC_AUTH_TOKEN` → `ANTHROPIC_API_KEY` → `OPENAI_API_KEY`；模型解析序 `OPENAI_MODEL` → `ANTHROPIC_MODEL`；请求格式 `OPENAI_API_FORMAT=chat_completions|responses`。子代理路由用顶层 `agentModels` + `agentRouting` 键。完整参考见 `.env.example`。
