# Cocos Creator 动画编辑器 API 完整参考

> 基于 Cocos Creator 3.8.6 源码 (app.asar) + Editor.Message 日志分析整理

---

## 一、核心编辑接口：`scene:animation-operation`

所有动画编辑操作的统一入口，支持批量操作。

```typescript
await Editor.Message.request('scene', 'animation-operation',
  [{ funcName: string, args: any[] }, ...],  // 操作列表（支持批量）
  null  // undo 上下文
)
```

### 完整 funcName 列表

来源：`EditorAnimationClip` 类型定义 (`builtin/scene/@types/cce/3d/manager/animation/editor-animation-clip.d.ts`)

#### 片段属性修改

| funcName | args | 说明 |
|----------|------|------|
| `changeSample` | `[clipUuid, sample: number]` | 修改采样率（帧率） |
| `changeSpeed` | `[clipUuid, speed: number]` | 修改播放速度 |
| `changeWrapMode` | `[clipUuid, mode: number]` | 修改循环模式 |

**WrapMode 枚举值：**

| 值 | 模式 | 说明 |
|----|------|------|
| 0 | Default | 默认 |
| 1 | Normal | 单次播放 |
| 2 | Loop | 循环播放 |
| 22 | Reverse | 反向播放 |
| 36 | PingPong | 来回播放 |

#### 关键帧操作

| funcName | args | 说明 |
|----------|------|------|
| `createKey` | `[clipUuid, nodePath, propKey, frame, customData]` | 创建关键帧 |
| `updateKey` | `[clipUuid, nodePath, propKey, frames[]]` | 更新关键帧 |
| `removeKey` | `[clipUuid, nodePath, propKey, frames[]]` | 删除关键帧 |
| `moveKeys` | `[clipUuid, nodePath, propKey, frames[], offsets]` | 移动关键帧（offsets 可为单值或数组） |
| `copyKeysTo` | `[clipUuid, nodePath, propKey, srcFrames[], dstFrame]` | 复制关键帧到目标位置 |
| `spacingKeys` | `[clipUuid, nodePath, propKey, frames[], spacingFrames]` | 均匀平铺关键帧 |
| `clearKeys` | `[clipUuid, nodePath, propKey]` | 清空轨道所有关键帧（不删除轨道） |

#### 属性轨道操作

| funcName | args | 说明 |
|----------|------|------|
| `createProp` | `[clipUuid, nodePath, propKey]` | 新增属性轨道 |
| `removeProp` | `[clipUuid, nodePath, propKey]` | 删除属性轨道 |

**propKey 格式示例：**
- `cc.Sprite.spriteFrame` — 精灵帧
- `position` — 位置
- `rotation` — 旋转
- `scale` — 缩放
- `cc.UIOpacity.opacity` — UI 透明度
- `color` — 颜色

#### 节点操作

| funcName | args | 说明 |
|----------|------|------|
| `removeNode` | `[clipUuid, nodePath]` | 删除节点的动画数据 |
| `changeNodeDataPath` | `[clipUuid, srcPath, dstPath]` | 转移节点动画数据到另一节点 |

#### 复制操作

| funcName | args | 说明 |
|----------|------|------|
| `copyNode` | `[clipUuid, srcInfo, dstInfo]` | 复制节点动画数据 |
| `copyProp` | `[clipUuid, srcInfo, dstInfo]` | 复制属性轨道数据 |
| `copyKey` | `[clipUuid, srcInfo, dstInfo]` | 复制关键帧数据 |
| `copyPropTo` | `[clipUuid, srcNodePath, srcPropKey, dstNodePath, dstPropKey]` | 复制属性到另一属性 |

#### 事件帧操作

| funcName | args | 说明 |
|----------|------|------|
| `addEvent` | `[clipUuid, frame, funcName, params[]]` | 添加事件帧 |
| `deleteEvent` | `[clipUuid, frames[]]` | 删除事件帧 |
| `updateEvent` | `[clipUuid, frames[], events[]]` | 更新事件帧 |
| `moveEvents` | `[clipUuid, frames[], offset]` | 移动事件帧 |
| `copyEventsTo` | `[clipUuid, srcFrames[], dstFrame]` | 复制事件帧 |
| `copyEvent` | `[clipUuid, srcInfo, dstInfo]` | 复制事件数据 |

#### 曲线编辑

| funcName | args | 说明 |
|----------|------|------|
| `modifyCurveOfKey` | `[clipUuid, nodePath, propKey, frame, curveData]` | 修改关键帧的插值曲线 |
| `getPropValueAtFrame` | `[clipUuid, nodePath, propKey, frame]` | 获取指定帧的属性值 |

#### 嵌入播放器（Embedded Player）

| funcName | args | 说明 |
|----------|------|------|
| `addEmbeddedPlayerGroup` | `[clipUuid, groupInfo]` | 添加嵌入播放器分组 |
| `removeEmbeddedPlayerGroup` | `[clipUuid, groupKey]` | 删除嵌入播放器分组 |
| `clearEmbeddedPlayerGroup` | `[clipUuid, groupKey]` | 清空嵌入播放器分组 |
| `addEmbeddedPlayer` | `[clipUuid, playerDump]` | 添加嵌入播放器 |
| `deleteEmbeddedPlayer` | `[clipUuid, playerDump]` | 删除嵌入播放器 |
| `updateEmbeddedPlayer` | `[clipUuid, rawPlayer, newPlayer]` | 更新嵌入播放器 |
| `clearEmbeddedPlayer` | `[clipUuid, nodePath]` | 清空嵌入播放器 |

#### 辅助曲线（Auxiliary Curve）

| funcName | args | 说明 |
|----------|------|------|
| `addAuxiliaryCurve` | `[clipUuid, name]` | 添加辅助曲线 |
| `renameAuxiliaryCurve` | `[clipUuid, oldName, newName]` | 重命名辅助曲线 |
| `removeAuxiliaryCurve` | `[clipUuid, name]` | 删除辅助曲线 |
| `createAuxKey` | `[clipUuid, name, frame, customData?]` | 添加辅助曲线关键帧 |
| `removeAuxKey` | `[clipUuid, name, frame]` | 删除辅助曲线关键帧 |
| `moveAuxKeys` | `[clipUuid, name, frames[], offset]` | 移动辅助曲线关键帧 |
| `copyAuxKey` | `[clipUuid, src, dest]` | 复制辅助曲线关键帧 |
| `modifyAuxCurveOfKey` | `[clipUuid, name, frame, curveData]` | 修改辅助曲线插值 |

---

## 二、播放控制接口

### `scene:change-clip-state`

```typescript
await Editor.Message.request('scene', 'change-clip-state', state, clipUuid)
```

| state | 说明 |
|-------|------|
| `"play"` | 从头播放 |
| `"pause"` | 暂停 |
| `"resume"` | 恢复播放 |
| `"stop"` | 停止 |

### `scene:record-animation`

```typescript
await Editor.Message.request('scene', 'record-animation', ...)
```

开启/关闭动画录制模式。

---

## 三、查询接口

### `scene:query-animation-clips-info` — 查询节点动画片段列表

```typescript
const clipsInfo = await Editor.Message.request('scene', 'query-animation-clips-info', nodeUuid)
```

### `scene:query-animation-clip` — 查询单个动画片段详情

```typescript
const clipData = await Editor.Message.request('scene', 'query-animation-clip', nodeUuid, clipUuid)
```

### `scene:query-animation-clips-time` — 查询动画时间信息

```typescript
const timeInfo = await Editor.Message.request('scene', 'query-animation-clips-time', clipUuid, true)
```

### `scene:query-property-value-at-frame` — 查询指定帧属性值

```typescript
const value = await Editor.Message.request('scene', 'query-property-value-at-frame',
  clipUuid,     // 动画片段 UUID
  nodePath,     // 节点路径，"/" 表示根节点
  property,     // 属性路径，如 "cc.Sprite.spriteFrame"
  frameIndex    // 帧索引（整数）
)
```

### `scene:query-animation-properties` — 查询可动画化的属性

```typescript
const props = await Editor.Message.request('scene', 'query-animation-properties', ...)
```

### `scene:query-animation-state` — 查询动画当前状态

```typescript
const state = await Editor.Message.request('scene', 'query-animation-state', ...)
```

### `scene:query-current-animation-info` — 查询当前动画信息

```typescript
const info = await Editor.Message.request('scene', 'query-current-animation-info', ...)
```

### `scene:query-animation-root` / `scene:query-animation-root-info` — 查询动画根节点

```typescript
const root = await Editor.Message.request('scene', 'query-animation-root', ...)
const rootInfo = await Editor.Message.request('scene', 'query-animation-root-info', ...)
```

### `scene:query-animation-edit-info` — 查询动画编辑信息

```typescript
const editInfo = await Editor.Message.request('scene', 'query-animation-edit-info', ...)
```

---

## 四、场景脚本接口

### `scene:execute-scene-script`

```typescript
const result = await Editor.Message.request('scene', 'execute-scene-script', {
  name: 'animator',
  method: methodName,
  args: [...]
})
```

**已知 method：**

| method | args | 说明 |
|--------|------|------|
| `queryClipDump` | `[nodeUuid, clipUuid]` | 获取动画片段完整 dump 数据 |

---

## 五、其他动画相关接口

### 片段管理

| 接口 | 说明 |
|------|------|
| `scene:change-edit-clip` | 切换当前编辑的动画片段 |
| `scene:save-clip` | 保存动画片段 |
| `scene:change-animation-root` | 修改动画根节点 |

### 动画图变体（Animation Graph Variant）

| 接口 | 说明 |
|------|------|
| `scene:query-animation-graph-variant` | 查询动画图变体 |
| `scene:change-animation-graph-variant` | 修改动画图变体 |
| `scene:apply-animation-graph-variant` | 应用动画图变体 |

### 动画遮罩（Animation Mask）

| 接口 | 说明 |
|------|------|
| `scene:query-animation-mask` | 查询动画遮罩 |
| `scene:change-animation-mask` | 修改动画遮罩 |
| `scene:apply-animation-mask` | 应用动画遮罩 |

### Animator 面板接口

| 接口 | 说明 |
|------|------|
| `animator:save-clip-cache` | 保存动画片段缓存 |
| `animator:query-last-clip-cache` | 查询最近的片段缓存 |
| `animator:enable-embedded-player` | 启用嵌入播放器 |
| `animator:enable-auxiliary-curve` | 启用辅助曲线 |

---

## 六、广播事件（监听用）

| 事件 | 数据 | 说明 |
|------|------|------|
| `scene:animation-state-change` | `0`=停止, `1`=播放, `2`=暂停 | 播放状态变更 |
| `scene:animation-time-change` | `float`（秒） | 时间轴位置变化 |
| `scene:animation-change` | `[nodeUuid, clipUuid]` | 动画数据发生变化 |
| `scene:animation-start` | | 动画开始 |
| `scene:animation-end` | | 动画结束 |
| `scene:animation-clip-change` | | 动画片段切换 |
| `scene:change-node` | `[nodeUuid]` | 节点属性变化 |

---

## 七、标准操作流程

### 修改 WrapMode

```typescript
// 1. 暂停播放
await Editor.Message.request('scene', 'change-clip-state', 'pause', clipUuid)
// 2. 执行修改
await Editor.Message.request('scene', 'animation-operation',
  [{ funcName: 'changeWrapMode', args: [clipUuid, 2] }], null)
// 3. 保存缓存
await Editor.Message.request('animator', 'save-clip-cache', nodeUuid, clipUuid)
// 4. 查询更新后的数据
await Editor.Message.request('scene', 'execute-scene-script',
  { name: 'animator', method: 'queryClipDump', args: [nodeUuid, clipUuid] })
```

### 创建关键帧

```typescript
await Editor.Message.request('scene', 'animation-operation',
  [{ funcName: 'createKey', args: [clipUuid, '/', 'position', 30, null] }], null)
```

### 添加属性轨道

```typescript
await Editor.Message.request('scene', 'animation-operation',
  [{ funcName: 'createProp', args: [clipUuid, '/', 'cc.UIOpacity.opacity'] }], null)
```

### 删除关键帧

```typescript
await Editor.Message.request('scene', 'animation-operation',
  [{ funcName: 'removeKey', args: [clipUuid, '/', 'position', [0, 30, 60]] }], null)
```

### 修改插值曲线

```typescript
await Editor.Message.request('scene', 'animation-operation',
  [{ funcName: 'modifyCurveOfKey', args: [clipUuid, '/', 'position.x', 30, { interpMode: 1, easingMethod: 0 }] }], null)
```

### 添加动画事件

```typescript
await Editor.Message.request('scene', 'animation-operation',
  [{ funcName: 'addEvent', args: [clipUuid, 60, 'onAnimEnd', ['param1']] }], null)
```

### 批量操作

```typescript
await Editor.Message.request('scene', 'animation-operation', [
  { funcName: 'createProp', args: [clipUuid, '/', 'position'] },
  { funcName: 'createKey', args: [clipUuid, '/', 'position', 0, null] },
  { funcName: 'createKey', args: [clipUuid, '/', 'position', 60, null] },
], null)
```

---

## 八、注意事项

1. **funcName 的 args 第一个参数始终是 clipUuid**（基于日志中 `changeWrapMode` 的调用模式推断）
2. **nodePath** 使用 `/` 表示动画根节点，子节点用 `/childName` 格式
3. **propKey** 格式为 `组件名.属性名`，如 `cc.Sprite.spriteFrame`，基础属性直接用名字如 `position`
4. **frame** 为整数帧索引，实际时间 = frame / sample
5. 修改后建议调用 `animator:save-clip-cache` 保存
6. 批量操作在单次 `animation-operation` 中传入多个操作对象，可保证原子性
