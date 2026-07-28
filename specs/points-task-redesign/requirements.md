# 需求：家庭积分任务模型重设计（spec: `points-task-redesign`）

> 状态：已定稿（用户确认 "定稿" + 4 项范围答复 + UI 标题形态要求）
> 关联：排除「家长专属打卡」(personal-checkin) 模块；仅针对家庭积分任务模型（fixed / bonus / penalty / custom + 计分 + 历史）。

## 1. 问题背景

当前家庭积分任务（`familyConfig` 中的四类任务）存在以下核心问题：

- **分值硬编码**：所有加减分由 `penalty_` 前缀推断为 ±1（`data.ts:932-934` 与云函数 `db/index.js:910-912` 各镜像一份），无法差异化激励，且双份逻辑易漂移。
- **历史只存 id**：`records.completedTaskIds` 仅有 id 字符串，任务改名 / 删建后旧记录名称不可恢复。
- **架构债**：`familyConfig` 单文档 + `pushConfig` 异步覆盖导致并发互覆盖；云函数旧 `checkinCategories`/`checkinProjects`/`checkinRecords` 个人打卡 schema 残留（与家庭体系并存）；死代码 `migrateLocalToCloud`（`data.ts:1304-1327`）；云/端时区口径不一致；`saveConfig` 对 `ADMIN_ONLY_FIELDS` 静默丢弃（`db/index.js:798`）。

## 2. 范围

### 在范围内
- 为**全部四类任务**（fixed / bonus / penalty / custom）引入显式 `points` 字段：正向类型默认 `1`、区间 `[1,5]`；减分类型默认 `-1`、区间 `[-5,-1]`。
- 计分统一以 `points` 字段为准，移除 `penalty_` 前缀推断，前端与云函数共用单一来源。
- 打卡记录**冗余存储任务快照** `{id, name, icon, points, type}`，根治历史断链；保留对仅含 `completedTaskIds` 旧记录的兼容解析。
- 处理架构债：配置并发合并 + 实时同步、旧集合清理/迁移、死代码移除、时区统一、权限字段显式报错。
- 设置页三类模块（积分项目 / 加分项 / 减分项）采用「主标题 + 说明」形态。

### 不在范围内（非目标）
- **排除「家长专属打卡」(personal-checkin) 模块**——它无积分、已独立，本次只清理与之无关、确属死代码的旧集合 action。
- 不新增任务类型，不改动积分显示 / 钱包 / 兑换的既有业务逻辑（除改用新 `points` 字段外）。

## 3. 用户故事

- 作为管理员，我想为任意积分项目配置分值（正向 1~5，减分 -1~-5），以便差异化激励。
- 作为家长，我想在历史记录中始终看到当时打卡的项目名称与分值，即使该项目后来被改名或删除。
- 作为系统，我想计分逻辑单一可信，前端与云函数不再各算一份。
- 作为多成员家庭，我想多人编辑同一小朋友配置时合并而非覆盖，且改动能实时同步给其他成员。
- 作为维护者，我想代码库没有遗留旧集合与死代码，时区口径统一。

## 4. 验收标准（EARS）

- **R1 分值字段**：When 管理员编辑积分项目，the system shall 按类型提供 `points` 输入——正向（fixed/bonus/custom）范围 `[1,5]`、默认 `1`；减分（penalty）范围 `[-5,-1]`、默认 `-1`——并持久化到 `familyConfig`。
- **R2 固定项可配**：When 管理员为某个固定项设置分值，the system shall 以家庭级覆盖（默认 1）生效，不修改全局 `FIXED_TASKS` 常量。
- **R3 计分统一**：When 系统计算任意记录的得分，the system shall 读取任务的 `points` 字段作为唯一来源，移除 `penalty_` 前缀推断与双份逻辑。
- **R4 快照写入**：When 系统保存一条打卡记录，the system shall 在记录中冗余存储每个完成任务的 `{id, name, icon, points, type}` 快照。
- **R5 旧数据兼容**：When 系统读取一条仅含 `completedTaskIds` 的旧记录，the system shall 仍能通过 `resolveTaskById` 解析名称、按 penalty 前缀回退计分（迁移前数据可用）。
- **R6 并发合并**：When 多名家庭成员并发编辑同一小朋友的积分项目配置，the system shall 合并各方改动（而非末位写入者整体覆盖），确保任一方改动不丢失。
- **R6b 实时同步**：When 任一成员保存配置，the system shall 通过 CloudBase 实时监听（watch）将更新近实时推送到同家庭其他成员客户端。
- **R7 旧集合清理**：When 重设计上线，the system shall 移除云函数中确认无用的 `checkinCategories`/`checkinProjects`/`checkinRecords` action（先核实 personal-checkin 是否仍依赖；有存量活动数据则提供一次性迁移并入 `records`/`familyConfig`）。
- **R8 死代码移除**：When 重设计上线，the system shall 删除 `migrateLocalToCloud` 等确认无用的本地存储迁移代码及其调用点。
- **R9 时区统一**：When 系统进行日期分桶（打卡归日 / 月 Key），the system shall 云端与前端统一使用东八区口径。
- **R10 权限显式报错**：When 非管理员在 `saveConfig` 中提交 `ADMIN_ONLY_FIELDS`，the system shall 返回明确的校验错误（列出被忽略的字段），而非静默丢弃。
- **R11 模块标题形态**：When 用户进入积分项目设置页，the system shall 将任务管理区划分为三个带「主标题 + 说明」复合形态的模块：积分项目（固定+自定义）、加分项、减分项。

## 5. 业务规则与约束

- 新任务默认值随类型而定：正向类型 `1`，减分类型 `-1`。
- 所有写入点（UI + 云函数）按**类型对应区间**强制整数边界，越界拒绝（penalty 不允许 `0` 或正数；fixed/bonus/custom 不允许负数 / 0）。
- 固定项分值以**家庭级覆盖映射**存储，未覆盖回退默认 `1`。
- 软删除（`deleted=true`）机制保留；快照使历史在删建后仍然可读。
- 配置写入需并发安全，且任一字段改动不得整体丢失其他字段。

## 6. 风险与开放点

- **R7 旧集合是否真死**：需先核实 `checkinCategories/Projects/Records` 集合在当前版本是否仍被 personal-checkin 读写。清理前必须验证，避免误伤正在使用的功能。
- **R6 机制选型**：采用 version 字段乐观锁 + 字段级合并，设计阶段已定。
- **快照体积**：`completedTaskIds` + 快照并存会增大记录文档，单日任务数有限，可接受。
