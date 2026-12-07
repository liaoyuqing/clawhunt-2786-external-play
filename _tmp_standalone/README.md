# standalone：2786 纯逻辑包

零 wx 依赖，`npm install && npm test` 即可离线复跑；`npm run typecheck` 做类型检查。
小程序侧 `core/index.ts` 从这里 re-export，页面只做 wx 接线。
