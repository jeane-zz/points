# SDD Progress Ledger — 云端数据共享

Plan: docs/superpowers/plans/2026-07-01-cloud-data-sync.md
Git: DISABLED (no repo). No commits; reviewers read changed files directly.

## Manual steps deferred to user (WeChat DevTools, cannot run headless)
- Task 1: 云开发控制台建 5 个集合 + 权限 + 索引（见 docs/superpowers/plans/db-setup-notes.md）
- Task 3-5: 右键 `cloudfunctions/db` → 上传并部署（云端安装依赖），控制台按 db-setup-notes.md 逐个 action 测试
- Task 9/14/15: 真机 + 双微信号联调验证

## Task status — 代码部分全部完成，tsc --noEmit 0 error，invite 单测 2/2 通过
- Task 1 (DB 集合/权限/索引): 说明文档已写（docs/superpowers/plans/db-setup-notes.md），**待用户在控制台操作**
- Task 2 (邀请码生成器 + TDD): DONE — cloudfunctions/db/lib/invite.js + test 通过
- Task 3 (云函数 db 骨架 + 家庭 action): DONE — cloudfunctions/db/index.js + package.json，**待部署**
- Task 4 (config action getConfig/saveConfig + 字段守卫): DONE（并入 index.js）
- Task 5 (records/menus action): DONE（并入 index.js）
- Task 6 (utils/cloud.ts callDb): DONE
- Task 7 (data.ts 家庭状态 + config 内存缓存): DONE
- Task 8 (data.ts records/menus 异步化 + 统计纯函数): DONE
- Task 9 (家庭 Gate 页 + app.onLaunch 路由): DONE — pages/family/*, app.json, app.ts
  - bootstrap 用 app 级 `ready` Promise，页面 onShow `await getApp().ready` 后再拉数据
- Task 10 (index + tasks 异步): DONE
- Task 11 (statistics + history 异步): DONE
- Task 12 (recipe + logs 异步): DONE（logs 仅本地时间戳，无需改）
- Task 13 (users 页角色改成员身份，去手动切换): DONE — 增设置页只读身份徽章 + 邀请码展示/复制
- Task 14 (本地数据迁移 migrateLocalToCloud): DONE — 在 family.onCreate 创建成功后调用，**待真机验证**
- Task 15 (双微信号 + 跨设备联调): **待用户验证**，结果记 docs/superpowers/plans/verification-notes.md

## 实现补充（相对原 plan 的小改动）
- getMyFamily 额外返回 inviteCode（FamilyState.inviteCode），供设置页展示/复制邀请码。
- 新增 data.ts 导出：getInviteCode()、isConfigReady()。
- app 级 ready Promise + markReady()（typings/index.d.ts 已补 IAppOption 字段）。
- tsconfig 加 skipLibCheck（消除 vendored WeChat 类型库 GetApp/Instance<T> 的声明处报错）。

## 下一步（用户）
1. 云开发控制台建集合/权限/索引（db-setup-notes.md）
2. 上传部署 cloudfunctions/db，按 db-setup-notes.md 测各 action
3. 清缓存重编译 → 首次进入应跳家庭页 → 创建/加入 → 进首页
4. 双微信号 + 跨设备走 Task 15，问题记 verification-notes.md
