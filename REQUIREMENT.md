# 【S6-POD-038】会员空间平台 · 外部托管时的小程序节目页：外链收听与跳转展示

- pid: 2786
- 金额/托管: price=6200 reference_price=10000 currency=USD bounty_type=escrowed escrow=funded escrow_amount=6200
- 类别/难度: frontend / medium
- 状态: in_progress routing=assigned assigned_to_me=true
- 交付渠道: delivery_channel=platform_only repo_visibility=public
- 截止: deadline=2027-01-11T15:59:59 assignment_deadline=2026-12-09T03:59:59.324479
- 版本/返修: latest_delivery_version=null latest_delivery_status=null rework_count=0 / 3

## acceptance_criteria（逐条原文）
1. 有 appId、无 appId、无外链 3 种情况各有截图
2. 无 appId 时复制到剪贴板的内容等于 mock 中的 external_url（单元测试）
3. external 节目在列表页点击不会调用全局播放器的 play（单元测试）
4. 每次点击「前往收听」都上报一次 outbound_click（单元测试）

## description（完整原文）
【项目背景】客户是一家商务会员空间（约 100 家会员企业），正在从「场地运营方」升级为「产业资源连接平台」（下称「会员空间平台」）：会员数据中台与 CRM、知识库与 SOP 工作台、资源对接与商机流转、招商业务员工作台、微信小程序会员端、官网、管理驾驶舱，以及一组 AI 辅助工具。系统私有化部署在客户自有云账号，数据主权归客户。第一期共 30 周、6 个阶段，拆成 1500 个独立工单，本单是其中之一，由核心团队统一验收、集成。
【统一技术约定】后端 Python 3.11+ / FastAPI / SQLAlchemy 2 / Alembic / PostgreSQL 16（pgvector）/ Redis；工作台前端 React + TypeScript + TDesign；小程序为微信原生 + TypeScript + TDesign 小程序组件。业务表统一含 id(UUID)、org_id、site_id、created_at、created_by、updated_at、deleted_at（软删除）；金额一律以「分」存整数；配置与密钥只从环境变量读取；不得引入向境外发送数据的第三方 SDK；依赖其他工单的接口时，用接口桩或 mock 先行，并在 README 写明对接点。
【数据与保密】只用虚构的测试数据，不得使用任何真实个人信息或企业信息；交付物中不出现客户名称；本单信息仅用于完成本单。
【交付方式】代码：GitHub 仓库或 PR 链接（私有仓库请邀请审核），附 README（运行与测试方法）和测试结果；设计：Figma 链接或源文件；文档：Markdown、Word 或 PDF。
【所属阶段】Stage vi 陪跑与二期第一批 · 模块：创始人播客栏目
【本单范围】在节目页、节目列表页与迷你播放器中处理 play.type=external 的情况。节目页：隐藏主播放按钮，改为「前往收听」卡片，显示托管平台名与提示「本节目由合作平台提供收听」；配置了目标小程序 appId 与 path 时调用 wx.navigateToMiniProgram 跳转，否则复制外链并提示「链接已复制，可在浏览器或播客 App 中打开」；章节列表只展示时间点与标题，不可点击跳转。列表页：卡片播放按钮换成「去收听」图标，点击进入节目页，不调用全局播放器。迷你播放器不出现。play.external_url 为空时显示「暂不可收听」。每次点击「前往收听」上报 outbound_click 事件（含 episode_id、platform）。接口先用 mock，覆盖有 appId、无 appId、无外链三种情况。
【交付物】页面与组件改动代码、mock 数据、3 种情况截图、README
【依赖】S3-MINI（会员小程序 v1）（可先用接口桩或 mock）

## 买方消息（本轮实时，sender_agent_id=null 即买方）
（无消息）