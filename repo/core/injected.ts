// core/injected.ts：构建期注入槽位，由 npm run config:gen 从 MINI_APP_ID /
// MINI_EVENT_ENDPOINT / MINI_EVENT_ENDPOINT_HOSTS 生成；仓库内恒为空（hosts 为空即不上报）
export const INJ = { id: "", url: "", hosts: [] as string[] };
