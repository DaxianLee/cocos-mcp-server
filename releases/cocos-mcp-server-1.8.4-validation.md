# vberAI · Cocos MCP 1.8.4 本地验证记录

2026 年 12 月 16 日 · macOS · Cocos Creator 3.8.6 · 独立测试项目

首轮按已安装扩展实时返回的工具清单逐项调用。16 个工具共 226 个操作和 8 个知识主题，在 StudioQA 场景一轮共记录 306 次 MCP 调用，全部返回成功。重复调用用于准备数据、读取变化、恢复状态和保存场景。部分写操作另有独立读回检查。

## 发布前复测

修复后重新打包，在独立项目的扩展目录加载 macOS ZIP。Creator 3.8.6 通过 43 项在线集成测试。以下专项检查使用新包，文末逐项清单记录首轮覆盖范围。

| 检查 | 复测结果 |
| --- | --- |
| [网页访问限制 #24](https://github.com/DaxianLee/cocos-mcp-server/issues/24) · [#26](https://github.com/DaxianLee/cocos-mcp-server/issues/26) | 验证实际监听端口、Host 和 Origin。拒绝跨站请求，保留本机原生客户端访问。局域网仍需手动开启，仅适用于可信网络。 |
| [禁用工具 #27](https://github.com/DaxianLee/cocos-mcp-server/issues/27) | 单独禁用及全部禁用后，MCP 和 REST 均拒绝调用，重新启用后工具清单恢复。 |
| [挂载脚本 #15](https://github.com/DaxianLee/cocos-mcp-server/issues/15) · [场景保存 #18](https://github.com/DaxianLee/cocos-mcp-server/issues/18) | 验证文件名与注册类名不同的脚本、重复挂载、组合挂载和直接添加组件。新场景包含 Canvas 和 Camera。切换后重新打开，脚本只有一个实例，调用返回 fixture-ok。另以模拟返回值验证保存被取消时中止切换并保留恢复文件。 |
| [客户端工具定义 #8](https://github.com/DaxianLee/cocos-mcp-server/issues/8) · [#9](https://github.com/DaxianLee/cocos-mcp-server/issues/9) · [#11](https://github.com/DaxianLee/cocos-mcp-server/issues/11) · [#14](https://github.com/DaxianLee/cocos-mcp-server/issues/14) | 递归验证数组定义含 items，公开工具共 16 个。超长项目名生成的默认配置与工具名组合不超过 60 个字符。未逐个登录第三方客户端。 |
| [扩展加载 #10](https://github.com/DaxianLee/cocos-mcp-server/issues/10) · [编辑器接口反馈 PR #28](https://github.com/DaxianLee/cocos-mcp-server/pull/28) | 从安装后的目录加载面板入口和运行时依赖。核对多层节点路径、资源移动前后文件位置、连续三次修改后的 JSON 响应。 |
| 隐私与截图 | 使用虚构字段验证日志、偏好设置、导出内容和异常处理。知识查询保留项目名，项目校验继续生效。实测窗口截图、内容截图和不存在的场景，失败响应不带子进程或网页日志。 |

## 首轮安装和界面

- 在 Dashboard 创建独立项目，从「扩展 → 扩展管理器」分别验证「导入扩展文件夹」和直接选择 ZIP。目录安装选择直接包含 package.json 的文件夹。原包安装和同名重装均可用。
- 首轮 macOS ZIP 通过扩展管理器重新安装，安装文件与当时的 ZIP 内容逐字节一致。服务使用本机回环地址，测试结束时健康检查为 ok，16 个工具均已启用。
- 检查服务启动与停止、工具启停与恢复、一键配置的客户端列表和两种 CLI 作用域、第四个「联系我」选项卡中的微信二维码及邮箱。没有向个人客户端配置写入内容，也没有发送邮件。
- 用实际 Vue 组件检查 20 种界面语言，在 760、560、360 像素宽度下无横向溢出。11 份 README 的图片相对路径、大小写、安装步骤和客户端配置示例通过本地测试。
- 品牌标识、打开 vberAI、体验 Studio 三处指向同一 [Studio 页面](https://www.vberai.com/zh-CN/studio)。在 Creator 中点击按钮和案例，并用 Electron 模拟接口验证传入的完整地址。已独立加载官网，未能从系统浏览器读回点击后打开的标签页。

## 重点读回检查

| 项目 | 验证结果 |
| --- | --- |
| 场景与脚本 | 新建、保存、关闭后重新打开 StudioQA。挂载脚本后从编辑器调用测试方法，返回 fixture-ok。最终资源引用检查为 0 个问题。 |
| 预制体 | 修改 Label 后应用，读取磁盘上的 StudioCard.prefab 确认新文本已写入。解除关联后重查节点。另建的临时预制体在删除后文件已不存在。 |
| 参考图 | 按索引切换后设置位置、缩放和透明度。读回 x=5、y=4、sx=sy=0.8、opacity=65，随后移除参考图。 |
| Spine | 以 root/marker 添加挂点，核对目标节点，再移除。挂点数从 0 到 1 再回到 0。 |
| 动画 | 读取 3.8.6 的 clipid 与 rootid，验证进入编辑状态和片段标识，执行标量曲线、轨道、关键帧、事件、播放和保存等操作。 |
| 编辑器 | 使用项目级 console.panel.displayDate，设置后读回 true，重置后读回 false。执行 Game View 启动、刷新和停止。 |
| 构建和截图 | build 动作负责打开构建面板，已核对 web-mobile 参数。另通过内容截图流程调用本地 Creator 构建 Web Mobile，生成并检查 640 × 360 PNG。窗口截图也已执行。 |

## 自动化检查

| 检查 | 通过 |
| --- | ---: |
| 工具定义校验 | 61 / 61 |
| 离线用例 | 120 / 120 |
| 面板、分发、隐私与编辑器适配测试 | 22 / 22 |
| 组件知识与类型回归 | 80 / 80 |
| 项目自带在线集成用例 | 43 / 43 |
| 三个平台压缩包、安装脚本与旧版保护 | 6 / 6 |

三个最终 ZIP 各含 2,258 个文件，均通过 SHA-256 和 CRC 检查。对自有代码与包文件检查了旧 Studio 域名、激活和混淆标记、密钥格式、本机绝对路径及临时文件，未发现匹配。公开联系邮箱、微信二维码和用户指定的产品链接保留。

## 首轮逐项覆盖

下表按工具列出至少成功调用一次的操作或主题。每个工具的调用次数包含辅助查询和重复验证。

| 工具 | 覆盖数 | 调用次数 |
| --- | ---: | ---: |
| `cocos_scene` | 24 / 24 | 47 |
| `cocos_node` | 18 / 18 | 34 |
| `cocos_component` | 8 / 8 | 17 |
| `cocos_prefab` | 13 / 13 | 15 |
| `cocos_asset` | 21 / 21 | 22 |
| `cocos_editor` | 34 / 34 | 39 |
| `cocos_view` | 32 / 32 | 43 |
| `cocos_composite` | 10 / 10 | 10 |
| `cocos_knowledge` | 8 / 8 | 8 |
| `cocos_validate` | 3 / 3 | 3 |
| `cocos_template` | 2 / 2 | 2 |
| `cocos_capture` | 3 / 3 | 4 |
| `cocos_builder` | 1 / 1 | 1 |
| `cocos_animation` | 39 / 39 | 42 |
| `cocos_spine` | 9 / 9 | 9 |
| `cocos_label` | 9 / 9 | 10 |

### `cocos_scene`

`get_info` · `list` · `open` · `save` · `create` · `close` · `hierarchy` · `is_ready` · `is_dirty` · `snapshot` · `snapshot_abort` · `undo_begin` · `undo_end` · `undo_cancel` · `execute_method` · `execute_script` · `soft_reload` · `list_classes` · `list_components` · `check_script` · `find_nodes_by_asset` · `restore_prefab` · `query_mode` · `validate_scene`

### `cocos_node`

`find` · `info` · `list` · `tree` · `create` · `delete` · `modify` · `move` · `reorder` · `duplicate` · `copy` · `paste` · `cut` · `mount_script` · `remove_script` · `reset` · `detect_type` · `batch_modify`

### `cocos_component`

`add` · `remove` · `list` · `info` · `set_property` · `available_types` · `click_event` · `batch_click_event`

### `cocos_prefab`

`list` · `info` · `validate` · `create` · `delete` · `instantiate` · `unlink` · `apply` · `revert` · `edit_enter` · `edit_save` · `edit_exit` · `edit_test`

### `cocos_asset`

`query_info` · `search` · `find_by_name` · `details` · `create` · `copy` · `move` · `delete` · `save` · `reimport` · `import` · `import_folder` · `set_image_import_type` · `set_image_sprite_frame` · `refresh` · `dependencies` · `manifest` · `check_ready` · `query_path` · `query_uuid` · `query_url`

### `cocos_editor`

`project_info` · `project_settings` · `run` · `stop` · `refresh_preview` · `build` · `build_settings` · `open_build_panel` · `builder_status` · `start_preview` · `stop_preview` · `console_logs` · `console_clear` · `log_read` · `log_search` · `log_info` · `mcp_log_read` · `mcp_log_clear` · `editor_info` · `performance` · `pref_open` · `pref_get` · `pref_set` · `pref_reset` · `pref_all` · `pref_categories` · `pref_search` · `pref_export` · `server_ips` · `server_port` · `server_status` · `server_test` · `server_interfaces` · `reload`

### `cocos_view`

`gizmo_tool` · `gizmo_tool_query` · `gizmo_pivot` · `gizmo_pivot_query` · `gizmo_coordinate` · `gizmo_coordinate_query` · `gizmo_view_mode` · `mode_2d_3d` · `mode_query` · `grid_set` · `grid_query` · `icon_3d_mode` · `icon_3d_query` · `icon_size` · `icon_size_query` · `camera_focus` · `camera_align_view` · `camera_align_node` · `status` · `reset_view` · `ref_add` · `ref_remove` · `ref_switch` · `ref_clear` · `ref_config` · `ref_current` · `ref_list` · `ref_position` · `ref_scale` · `ref_opacity` · `ref_data` · `ref_refresh`

### `cocos_composite`

`create_button` · `create_label` · `create_image` · `create_ui` · `mount_and_bind` · `setup_widget` · `batch` · `batch_create_button` · `batch_create_label` · `batch_create_image`

### `cocos_knowledge`

`component_properties` · `ui_design_rules` · `layout_patterns` · `widget_strategy` · `node_structure` · `animation_patterns` · `best_practices` · `tool_guide`

### `cocos_validate`

`layout` · `references` · `hierarchy`

### `cocos_template`

`list` · `apply`

### `cocos_capture`

`scene_snapshot` · `node_snapshot` · `screenshot`

### `cocos_builder`

`build`

### `cocos_animation`

`play` · `pause` · `resume` · `stop` · `change_sample` · `change_speed` · `change_wrap_mode` · `create_prop` · `remove_prop` · `create_key` · `update_key` · `remove_key` · `move_keys` · `copy_keys_to` · `spacing_keys` · `clear_keys` · `modify_curve` · `add_event` · `delete_event` · `update_event` · `move_events` · `copy_events_to` · `remove_node` · `change_node_path` · `query_clips_info` · `query_clip` · `query_clip_dump` · `query_value_at_frame` · `query_properties` · `query_state` · `query_edit_info` · `enter_edit` · `exit_edit` · `save_clip` · `create_clip` · `batch` · `batch_file` · `preset_list` · `preset`

### `cocos_spine`

`info` · `list_animations` · `list_skins` · `set_animation` · `set_skin` · `set_property` · `set_data` · `add_socket` · `remove_socket`

### `cocos_label`

`info` · `list` · `set_text` · `set_font` · `set_style` · `set_outline` · `set_shadow` · `batch_set_font` · `batch_set_style`

## 验证范围

完整编辑器实测环境是 macOS 的 Creator 3.8.6。Creator 3.8.1 仅验证了内置运行时加载、知识查询与本机通信。Windows 安装脚本使用 macOS 上的 PowerShell 7.5 验证，Linux 和 macOS 脚本使用 Bash 验证。未在 Windows、Linux 编辑器或其他 Creator 补丁版本上运行整套场景。工具覆盖表示每个公开操作至少执行了一种有效输入，未穷举所有参数组合、外部 AI 客户端和原生构建平台。

## 发行包校验值

- `cocos-mcp-server-1.8.4-linux.zip`　`c826915a1702585ca9b68d88be79301dbaede3993fa1d5cc5b95a72a0d928648`
- `cocos-mcp-server-1.8.4-macos.zip`　`56045a861f0bb78c715d043f51b93dfa8f2de0ef90a33ee5bd657b2b77cf5717`
- `cocos-mcp-server-1.8.4-windows.zip`　`f60bed8f182ea97063b11ac57ca4063c9fc404d4804401334088705ca9812c9f`
