需要你在微信开发者工具里手动完成的（无法 headless）
1. 云开发控制台按 docs/superpowers/plans/db-setup-notes.md 建 5 个集合、设权限、建索引。
2. 右键 cloudfunctions/db → 上传并部署（云端安装依赖），按同文档逐个 action 测试。
3. 清缓存重编译，走「首次进入→家庭页→创建/加入→首页」流程；再用双微信号 + 跨设备做 Task 15 联调，结果记到 verification-notes.md。

# 云开发数据库设置说明（需在微信开发者工具「云开发控制台」手动操作）

云环境 ID：`cloud1-d1gqdf46jde894b38`

## 集合（新建 5 个）

| 集合 | 用途 | 文档主键 |
| --- | --- | --- |
| `families` | 家庭主档，含 `inviteCode`、`ownerOpenid`、`createdAt` | 自动 `_id`（= familyId） |
| `members` | openid → 成员身份，含 `familyId`、`role`、`joinedAt` | `_id` = openid |
| `familyConfig` | 每家庭的配置（users/customTasks/bonusTasks/disabledFixedTasks/holidayRules/reminder） | `_id` = familyId |
| `records` | 每日打卡记录 | `_id` = `${familyId}_${userId}_${date}` |
| `menus` | 每周食谱 | `_id` = `${familyId}_${userId}_${weekStart}` |

## 权限

每个集合 → 权限设置 → 选「仅管理端可读写」，自定义安全规则：

```json
{ "read": false, "write": false }
```

客户端不直连数据库，全部读写经云函数 `db`（admin 权限）按 openid 校验成员身份后操作。

## 索引

- `families`：字段 `inviteCode`，**唯一索引**（保证邀请码不重复）。
- `members`：`_id` 即 openid（默认主键），无需额外索引。
- `records`：组合索引 `familyId`(升序) + `userId`(升序) + `date`(升序)，支撑区间查询。

## 部署云函数

在开发者工具中右键 `cloudfunctions/db` → 「上传并部署：云端安装依赖」。
控制台测试：
- `{"action":"createFamily"}` → `{ ok:true, data:{ familyId, inviteCode, role:'admin' } }`
- `{"action":"joinFamily","inviteCode":"<码>"}`
- `{"action":"getMyFamily"}`
- `{"action":"getConfig"}` / `{"action":"saveConfig","patch":{"customTasks":{"admin":[]}}}`
- `{"action":"saveRecord","record":{"userId":"admin","date":"2026-07-01","completedTaskIds":["wake"],"mealStatus":{}}}`
- `{"action":"getRecords","userId":"admin","start":"2026-06-01","end":"2026-07-31"}`
